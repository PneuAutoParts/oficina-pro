-- 027_inventario — FEAT-EST-004
-- Inventário: gestor cria (congela o saldo do sistema = snapshot) → contagem (celular, opcionalmente cega)
-- → revisão das divergências → gestor aprova → ajustes aplicados pelo kardex (tipo 'inventario',
-- referência = inventário) numa única transação → finalizado (imutável).
-- Itens não contados NÃO são zerados. Movimentos posteriores ao snapshot são mostrados e o gestor
-- decide, item a item, como ajustar (não ajusta às cegas).

create table if not exists public.inventarios (
  id              uuid primary key default gen_random_uuid(),
  filial_id       uuid references public.filiais(id),
  nome            text not null,
  escopo          text not null check (escopo in ('todas','categoria','localizacao','lista')),
  escopo_valor    text,
  contagem_cega   boolean not null default false,
  status          text not null default 'aberto' check (status in ('aberto','contando','em_revisao','finalizado','cancelado')),
  observacoes     text,
  criado_por      uuid default auth.uid(),
  created_at      timestamptz not null default now(),   -- = momento do snapshot
  revisao_em      timestamptz,
  finalizado_em   timestamptz,
  finalizado_por  uuid,
  cancelado_em    timestamptz
);

create table if not exists public.inventario_itens (
  id                     uuid primary key default gen_random_uuid(),
  inventario_id          uuid not null references public.inventarios(id),
  filial_id              uuid references public.filiais(id),
  peca_id                uuid not null references public.pecas(id),
  saldo_sistema_snapshot numeric(12,3),          -- null = estoque "não informado" no snapshot
  valor_custo_snapshot   numeric(12,2),
  quantidade_contada     numeric(12,3) check (quantidade_contada is null or quantidade_contada >= 0),
  contado_por            uuid,
  contado_em             timestamptz,
  divergencia            numeric(12,3) generated always as (quantidade_contada - coalesce(saldo_sistema_snapshot, 0)) stored,
  motivo_divergencia     text,
  aprovado               boolean not null default false,
  modo_ajuste            text check (modo_ajuste is null or modo_ajuste in ('diferenca','contado')),
  recontagens            int not null default 0,
  estoque_mov_id         uuid references public.estoque_movimentacoes(id),
  unique (inventario_id, peca_id)
);
create index if not exists idx_inv_itens_inv on public.inventario_itens (inventario_id);

comment on column public.inventario_itens.modo_ajuste is
  'diferenca = aplica (contado − snapshot) sobre o saldo atual (mantém vendas/entradas posteriores ao snapshot); contado = saldo passa a ser exatamente o contado.';

-- filial automática (mesmo trigger das outras tabelas)
drop trigger if exists trg_set_filial_id on public.inventarios;
create trigger trg_set_filial_id before insert on public.inventarios for each row execute function set_filial_id_padrao();

-- ---------------------------------------------------------------- RLS
alter table public.inventarios enable row level security;
alter table public.inventario_itens enable row level security;

drop policy if exists inv_select on public.inventarios;
create policy inv_select on public.inventarios for select to authenticated
  using (filial_id = any (get_filiais_permitidas()) and get_user_role() in ('super_admin','gerencial','gestor','atendente'));
drop policy if exists inv_insert on public.inventarios;
create policy inv_insert on public.inventarios for insert to authenticated
  with check (get_user_role() in ('super_admin','gerencial','gestor'));
drop policy if exists inv_update on public.inventarios;
create policy inv_update on public.inventarios for update to authenticated
  using (filial_id = any (get_filiais_permitidas()) and get_user_role() in ('super_admin','gerencial','gestor'));

drop policy if exists inv_itens_select on public.inventario_itens;
create policy inv_itens_select on public.inventario_itens for select to authenticated
  using (filial_id = any (get_filiais_permitidas()) and get_user_role() in ('super_admin','gerencial','gestor','atendente'));
drop policy if exists inv_itens_insert on public.inventario_itens;
create policy inv_itens_insert on public.inventario_itens for insert to authenticated
  with check (filial_id = any (get_filiais_permitidas()) and get_user_role() in ('super_admin','gerencial','gestor'));
-- contagem: gestão e atendente; o trigger abaixo limita o que o atendente pode mudar
drop policy if exists inv_itens_update on public.inventario_itens;
create policy inv_itens_update on public.inventario_itens for update to authenticated
  using (filial_id = any (get_filiais_permitidas()) and get_user_role() in ('super_admin','gerencial','gestor','atendente'));
revoke delete, truncate on public.inventarios, public.inventario_itens from anon, authenticated;

-- ---------------------------------------------------------------- integridade
create or replace function public.inventario_itens_guarda()
returns trigger language plpgsql set search_path = public as $$
declare v_status text;
begin
  select status into v_status from inventarios where id = new.inventario_id;
  if current_user not in ('authenticated','anon') then return new; end if;
  if v_status in ('finalizado','cancelado') then
    raise exception 'Inventário % — não pode mais ser alterado.', v_status using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then return new; end if;
  -- campos que nunca mudam pelo app
  if new.peca_id <> old.peca_id or new.inventario_id <> old.inventario_id
     or new.saldo_sistema_snapshot is distinct from old.saldo_sistema_snapshot
     or new.valor_custo_snapshot is distinct from old.valor_custo_snapshot
     or (new.estoque_mov_id is distinct from old.estoque_mov_id and coalesce(current_setting('app.inventario_fin', true), '') <> '1') then
    raise exception 'Campo do inventário não editável.' using errcode = '42501';
  end if;
  -- contador (atendente) só registra a contagem
  if get_user_role() not in ('super_admin','gerencial','gestor')
     and (new.aprovado is distinct from old.aprovado or new.modo_ajuste is distinct from old.modo_ajuste
          or new.motivo_divergencia is distinct from old.motivo_divergencia or new.recontagens is distinct from old.recontagens) then
    raise exception 'Somente gestor revisa/aprova o inventário.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_inventario_itens_guarda on public.inventario_itens;
create trigger trg_inventario_itens_guarda before insert or update on public.inventario_itens
  for each row execute function public.inventario_itens_guarda();

create or replace function public.inventarios_guarda()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('authenticated','anon') then return new; end if;
  if old.status in ('finalizado','cancelado') then
    raise exception 'Inventário % — não pode mais ser alterado.', old.status using errcode = '42501';
  end if;
  if new.status = 'finalizado' and coalesce(current_setting('app.inventario_fin', true), '') <> '1' then
    raise exception 'Use "Aprovar e finalizar" para finalizar o inventário.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_inventarios_guarda on public.inventarios;
create trigger trg_inventarios_guarda before update on public.inventarios
  for each row execute function public.inventarios_guarda();

-- ---------------------------------------------------------------- RPCs
create or replace function public.inventario_criar(
  p_nome text, p_escopo text, p_escopo_valor text default null,
  p_contagem_cega boolean default false, p_pecas uuid[] default null
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_id uuid; v_filial uuid; v_n int;
begin
  if get_user_role() not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor cria inventário.' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_nome,'')),'') is null then raise exception 'Informe o nome do inventário.'; end if;
  if p_escopo in ('categoria','localizacao') and nullif(trim(coalesce(p_escopo_valor,'')),'') is null then
    raise exception 'Informe a % do inventário.', p_escopo;
  end if;
  if p_escopo = 'lista' and coalesce(array_length(p_pecas, 1), 0) = 0 then
    raise exception 'Selecione as peças do inventário.';
  end if;

  insert into inventarios (nome, escopo, escopo_valor, contagem_cega)
  values (trim(p_nome), p_escopo, nullif(trim(coalesce(p_escopo_valor,'')),''), coalesce(p_contagem_cega,false))
  returning id, filial_id into v_id, v_filial;

  -- snapshot do saldo do sistema (congelado aqui)
  insert into inventario_itens (inventario_id, filial_id, peca_id, saldo_sistema_snapshot, valor_custo_snapshot)
  select v_id, p.filial_id, p.id, p.quantidade_estoque, p.valor_custo
    from pecas p
   where p.ativo
     and p.filial_id = v_filial
     and case p_escopo
           when 'todas' then true
           when 'categoria' then p.categoria = trim(p_escopo_valor)
           when 'localizacao' then p.localizacao ilike trim(p_escopo_valor) || '%'
           when 'lista' then p.id = any (p_pecas)
         end;
  get diagnostics v_n = row_count;
  if v_n = 0 then raise exception 'Nenhuma peça ativa no escopo escolhido.'; end if;
  return v_id;
end $$;

create or replace function public.inventario_contar(p_item_id uuid, p_quantidade numeric)
returns public.inventario_itens
language plpgsql security invoker set search_path = public as $$
declare v_item public.inventario_itens; v_inv record;
begin
  if get_user_role() not in ('super_admin','gerencial','gestor','atendente') then
    raise exception 'Seu perfil não registra contagem.' using errcode = '42501';
  end if;
  if p_quantidade is not null and (p_quantidade < 0 or p_quantidade <> trunc(p_quantidade)) then
    raise exception 'Quantidade contada deve ser inteira e não negativa.';
  end if;
  select i.* into v_inv from inventarios i join inventario_itens t on t.inventario_id = i.id where t.id = p_item_id;
  if not found then raise exception 'Item não encontrado.'; end if;
  if v_inv.status not in ('aberto','contando','em_revisao') then
    raise exception 'Inventário % — contagem encerrada.', v_inv.status;
  end if;
  update inventario_itens
     set quantidade_contada = p_quantidade,
         contado_por = case when p_quantidade is null then null else auth.uid() end,
         contado_em  = case when p_quantidade is null then null else now() end
   where id = p_item_id
  returning * into v_item;
  if not found then raise exception 'Sem permissão para contar este item.' using errcode = '42501'; end if;
  if v_inv.status = 'aberto' then
    -- atendente não atualiza inventarios (RLS): status muda por função de definidor mínima
    perform private.inventario_marcar_contando(v_inv.id);
  end if;
  return v_item;
end $$;

create or replace function private.inventario_marcar_contando(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update inventarios set status = 'contando'
   where id = p_id and status = 'aberto' and filial_id = any (get_filiais_permitidas());
$$;
revoke all on function private.inventario_marcar_contando(uuid) from public;
grant execute on function private.inventario_marcar_contando(uuid) to authenticated;

create or replace function public.inventario_status(p_id uuid, p_status text)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if get_user_role() not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor altera o status do inventário.' using errcode = '42501';
  end if;
  if p_status not in ('contando','em_revisao','cancelado') then
    raise exception 'Status inválido (para finalizar use inventario_finalizar).';
  end if;
  update inventarios
     set status = p_status,
         revisao_em = case when p_status = 'em_revisao' then now() else revisao_em end,
         cancelado_em = case when p_status = 'cancelado' then now() else cancelado_em end
   where id = p_id;
  if not found then raise exception 'Inventário não encontrado.'; end if;
end $$;

-- recontagem: limpa a contagem do item (volta para "não contado") e soma 1 em recontagens
create or replace function public.inventario_recontar(p_item_id uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if get_user_role() not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor pede recontagem.' using errcode = '42501';
  end if;
  update inventario_itens
     set quantidade_contada = null, contado_por = null, contado_em = null,
         aprovado = false, recontagens = recontagens + 1
   where id = p_item_id;
  if not found then raise exception 'Item não encontrado.'; end if;
end $$;

-- movimentos de kardex posteriores ao snapshot, por item (para o gestor decidir o ajuste)
create or replace function public.inventario_movimentos_posteriores(p_id uuid)
returns table (item_id uuid, peca_id uuid, qtd_movimentos bigint, soma_delta numeric, saldo_atual integer)
language sql stable security invoker set search_path = public as $$
  select t.id, t.peca_id,
         count(m.id),
         coalesce(sum(m.quantidade_delta), 0),
         p.quantidade_estoque
    from inventario_itens t
    join inventarios i on i.id = t.inventario_id
    join pecas p on p.id = t.peca_id
    left join estoque_movimentacoes m
           on m.peca_id = t.peca_id and m.created_at > i.created_at
          and m.referencia_id is distinct from i.id
   where t.inventario_id = p_id
   group by t.id, t.peca_id, p.quantidade_estoque;
$$;

-- aprova e finaliza: aplica os ajustes aprovados numa única transação
-- p_itens: [{ "item_id": uuid, "aprovado": bool, "motivo": text, "modo": "diferenca"|"contado" }]
create or replace function public.inventario_finalizar(p_id uuid, p_itens jsonb default '[]'::jsonb)
returns table (ajustados int, sem_divergencia int, nao_contados int, nao_aprovados int)
language plpgsql security invoker set search_path = public as $$
declare
  v_inv   record;
  v_it    record;
  v_dec   jsonb;
  v_mov   public.estoque_movimentacoes;
  v_post  bigint;
  v_modo  text;
  v_aj int := 0; v_ok int := 0; v_nc int := 0; v_na int := 0;
begin
  if get_user_role() not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor aprova e finaliza o inventário.' using errcode = '42501';
  end if;
  select * into v_inv from inventarios where id = p_id for update;
  if not found then raise exception 'Inventário não encontrado.'; end if;
  if v_inv.status not in ('contando','em_revisao','aberto') then
    raise exception 'Inventário % — não pode ser finalizado.', v_inv.status;
  end if;

  perform set_config('app.inventario_fin', '1', true);
  -- grava as decisões do gestor
  for v_dec in select * from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) loop
    update inventario_itens
       set aprovado = coalesce((v_dec ->> 'aprovado')::boolean, false),
           motivo_divergencia = coalesce(nullif(trim(v_dec ->> 'motivo'), ''), motivo_divergencia),
           modo_ajuste = coalesce(nullif(v_dec ->> 'modo', ''), modo_ajuste)
     where id = (v_dec ->> 'item_id')::uuid and inventario_id = p_id;
  end loop;

  for v_it in select * from inventario_itens where inventario_id = p_id order by id loop
    if v_it.quantidade_contada is null then v_nc := v_nc + 1; continue; end if;

    select count(*) into v_post from estoque_movimentacoes m
     where m.peca_id = v_it.peca_id and m.created_at > v_inv.created_at
       and m.referencia_id is distinct from p_id;

    -- sem divergência e sem movimento posterior: nada a ajustar
    if v_it.divergencia = 0 and v_it.saldo_sistema_snapshot is not null and v_post = 0 then
      v_ok := v_ok + 1; continue;
    end if;
    if not v_it.aprovado then v_na := v_na + 1; continue; end if;

    v_modo := v_it.modo_ajuste;
    if v_post > 0 and v_modo is null then
      raise exception 'A peça do item % teve movimentos depois do início do inventário: escolha como ajustar (diferença ou contado).', v_it.id;
    end if;
    v_modo := coalesce(v_modo, 'contado');   -- sem movimentos posteriores os dois modos dão o mesmo resultado

    if v_modo = 'diferenca' then
      if v_it.divergencia = 0 then v_ok := v_ok + 1; continue; end if;
      v_mov := private.estoque_aplicar(v_it.peca_id, v_it.divergencia, 'inventario',
                 coalesce(v_it.motivo_divergencia, 'Inventário: ' || v_inv.nome), 'inventario', p_id);
    else
      if (select quantidade_estoque from pecas where id = v_it.peca_id) is not distinct from v_it.quantidade_contada::int then
        v_ok := v_ok + 1; continue;
      end if;
      v_mov := private.estoque_aplicar(v_it.peca_id, null, 'inventario',
                 coalesce(v_it.motivo_divergencia, 'Inventário: ' || v_inv.nome), 'inventario', p_id, v_it.quantidade_contada);
    end if;
    update inventario_itens set estoque_mov_id = v_mov.id, modo_ajuste = v_modo where id = v_it.id;
    v_aj := v_aj + 1;
  end loop;

  update inventarios set status = 'finalizado', finalizado_em = now(), finalizado_por = auth.uid() where id = p_id;
  perform set_config('app.inventario_fin', '0', true);
  return query select v_aj, v_ok, v_nc, v_na;
end $$;
