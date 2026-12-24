-- FEAT-COM-001 — comissionamento (pedido do dono 2026-12-24).
-- Responsáveis por item da OS: mecânicos em cada serviço (com rateio, ex.: 70/30), quem vendeu cada peça e o(s)
-- consultor(es) da OS. Regras por empresa (% padrão por papel, base das peças: venda ou margem; base do consultor:
-- total, mão de obra ou peças; desconto rateado) e % próprio por colaborador. A comissão é LANÇADA QUANDO A OS É
-- FATURADA (decisão do dono) e ESTORNADA se a OS sair de "faturada" (reaberta ou cancelada). OS do histórico
-- importado não geram. Remuneração é dado sensível: a gestão vê tudo; cada colaborador vê só a própria comissão.
-- Aditiva: tabelas novas, funções e um gatilho novo em ordens_servico.

-- 1) colaboradores (inclusive quem não usa o sistema; user_id liga ao login quando houver)
create table if not exists public.colaboradores (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  nome text not null check (length(btrim(nome)) between 2 and 80),
  funcao text not null default 'mecanico' check (funcao in ('mecanico', 'consultor', 'vendedor', 'gerente', 'outro')),
  user_id uuid references auth.users(id),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists colaboradores_user_uk on public.colaboradores (filial_id, user_id) where user_id is not null and deleted_at is null;

-- 2) regras da empresa e % próprio do colaborador (só a gestão vê e mexe)
create table if not exists public.comissao_regras (
  filial_id uuid primary key references public.filiais(id),
  pct_mao_obra numeric(5,2) not null default 0 check (pct_mao_obra between 0 and 100),
  pct_pecas numeric(5,2) not null default 0 check (pct_pecas between 0 and 100),
  pct_consultor numeric(5,2) not null default 0 check (pct_consultor between 0 and 100),
  base_pecas text not null default 'venda' check (base_pecas in ('venda', 'margem')),
  base_consultor text not null default 'total' check (base_consultor in ('total', 'mao_obra', 'pecas')),
  desconto_rateado boolean not null default true,
  usar_timer boolean not null default true,      -- serviço sem mecânico escolhido: comissão para quem marcou o tempo
  updated_at timestamptz not null default now()
);
create table if not exists public.colaborador_comissao (
  colaborador_id uuid primary key references public.colaboradores(id),
  filial_id uuid not null references public.filiais(id),
  pct_mao_obra numeric(5,2) check (pct_mao_obra between 0 and 100),
  pct_pecas numeric(5,2) check (pct_pecas between 0 and 100),
  pct_consultor numeric(5,2) check (pct_consultor between 0 and 100),
  updated_at timestamptz not null default now()
);

-- 3) responsáveis da OS (item_tipo 'os' = consultor da OS inteira; 'servico'/'peca' = item)
create table if not exists public.os_responsaveis (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  os_id uuid not null references public.ordens_servico(id),
  item_tipo text not null check (item_tipo in ('os', 'servico', 'peca')),
  item_id uuid,
  papel text not null check (papel in ('consultor', 'mecanico', 'vendedor')),
  colaborador_id uuid not null references public.colaboradores(id),
  rateio numeric(5,2) not null default 100 check (rateio > 0 and rateio <= 100),
  created_at timestamptz not null default now(),
  check ((item_tipo = 'os') = (item_id is null))
);
create unique index if not exists os_responsaveis_uk on public.os_responsaveis (os_id, item_tipo, coalesce(item_id, '00000000-0000-0000-0000-000000000000'::uuid), papel, colaborador_id);
create index if not exists os_responsaveis_os_idx on public.os_responsaveis (os_id);

-- 4) lançamentos de comissão
create table if not exists public.comissoes (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  os_id uuid not null references public.ordens_servico(id),
  colaborador_id uuid not null references public.colaboradores(id),
  papel text not null,
  item_tipo text not null,
  item_id uuid,
  descricao text not null,
  base numeric(12,2) not null,
  percentual numeric(5,2) not null,
  rateio numeric(5,2) not null,
  valor numeric(12,2) not null,
  competencia date not null,
  status text not null default 'pendente' check (status in ('pendente', 'paga', 'estornada')),
  paga_em timestamptz,
  paga_por uuid,
  estorno_de uuid references public.comissoes(id),
  created_at timestamptz not null default now()
);
create index if not exists comissoes_comp_idx on public.comissoes (filial_id, competencia, colaborador_id);
create index if not exists comissoes_os_idx on public.comissoes (os_id);

-- 5) RLS
alter table public.colaboradores enable row level security;
alter table public.comissao_regras enable row level security;
alter table public.colaborador_comissao enable row level security;
alter table public.os_responsaveis enable row level security;
alter table public.comissoes enable row level security;
revoke all on public.colaboradores, public.comissao_regras, public.colaborador_comissao, public.os_responsaveis, public.comissoes from anon;
revoke all on public.colaboradores, public.comissao_regras, public.colaborador_comissao, public.os_responsaveis, public.comissoes from authenticated;

-- colaboradores: a equipe vê a lista (para escolher na OS); a gestão cadastra e edita (sem DELETE: desativa)
drop policy if exists colab_select on public.colaboradores;
create policy colab_select on public.colaboradores for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() is not null);
drop policy if exists colab_insert on public.colaboradores;
create policy colab_insert on public.colaboradores for insert to authenticated
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor']));
drop policy if exists colab_update on public.colaboradores;
create policy colab_update on public.colaboradores for update to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor']));
grant select on public.colaboradores to authenticated;
grant insert (filial_id, nome, funcao, user_id, ativo) on public.colaboradores to authenticated;
grant update (nome, funcao, user_id, ativo, deleted_at) on public.colaboradores to authenticated;

-- regras e % individuais: só a gestão
do $$ declare t text; begin
  foreach t in array array['comissao_regras', 'colaborador_comissao'] loop
    execute format('drop policy if exists %1$s_gestao on public.%1$s', t);
    execute format($p$create policy %1$s_gestao on public.%1$s for all to authenticated
      using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']))
      with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor'])) $p$, t);
    execute format('grant select, insert, update on public.%1$s to authenticated', t);
  end loop;
end $$;

-- responsáveis: quem atende a OS (gestão + atendente) escolhe; mecânico e financeiro veem
drop policy if exists osresp_select on public.os_responsaveis;
create policy osresp_select on public.os_responsaveis for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() is not null);
drop policy if exists osresp_write on public.os_responsaveis;
create policy osresp_write on public.os_responsaveis for all to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente'])
         and exists (select 1 from public.ordens_servico o where o.id = os_id and o.status not in ('faturada', 'cancelada')))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente'])
         and exists (select 1 from public.ordens_servico o where o.id = os_id and o.status not in ('faturada', 'cancelada')));
grant select, delete on public.os_responsaveis to authenticated;
grant insert (filial_id, os_id, item_tipo, item_id, papel, colaborador_id, rateio) on public.os_responsaveis to authenticated;
grant update (rateio) on public.os_responsaveis to authenticated;

-- comissões: a gestão vê todas; cada um vê só as próprias; gravação só pelas funções
drop policy if exists comissoes_select on public.comissoes;
create policy comissoes_select on public.comissoes for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas())
         and (public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor'])
              or exists (select 1 from public.colaboradores c where c.id = colaborador_id and c.user_id = auth.uid())));
grant select on public.comissoes to authenticated;

-- 6) gerar as comissões de uma OS faturada (idempotente: não gera duas vezes)
create or replace function public.comissao_gerar(p_os uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  o public.ordens_servico%rowtype; rg public.comissao_regras%rowtype; v_fator numeric := 1; v_comp date; v_n int := 0;
  v_bruto numeric; it record; rp record; v_pct numeric; v_base numeric; v_resp int;
begin
  select * into o from public.ordens_servico where id = p_os;
  if not found or o.status <> 'faturada' or coalesce(o.origem, '') = 'historico' then return 0; end if;
  -- já gerada e ainda válida (pendente, ou paga sem estorno): não gera de novo
  if exists (select 1 from public.comissoes c where c.os_id = p_os and c.estorno_de is null
               and (c.status = 'pendente' or (c.status = 'paga' and not exists (select 1 from public.comissoes e where e.estorno_de = c.id)))) then return 0; end if;
  select * into rg from public.comissao_regras where filial_id = o.filial_id;
  if not found then return 0; end if;  -- empresa sem regra de comissão configurada
  v_comp := date_trunc('month', (coalesce(o.data_faturamento, now()) at time zone public.fuso_da_filial(o.filial_id)))::date;
  v_bruto := coalesce(o.total_mao_obra, 0) + coalesce(o.total_pecas, 0);
  if rg.desconto_rateado and v_bruto > 0 then v_fator := greatest(0, v_bruto - coalesce(o.desconto, 0)) / v_bruto; end if;

  -- serviços → mecânicos (rateio); sem responsável escolhido: quem marcou o tempo (se a regra permitir)
  for it in select s.id, s.nome_servico, s.subtotal, s.mecanico_timer_id from public.os_servicos s
             where s.os_id = p_os and coalesce(s.status, '') <> 'cancelado' and coalesce(s.subtotal, 0) > 0 loop
    v_base := round(it.subtotal * v_fator, 2);
    select count(*) into v_resp from public.os_responsaveis r where r.os_id = p_os and r.item_tipo = 'servico' and r.item_id = it.id and r.papel = 'mecanico';
    for rp in
      select r.colaborador_id, r.rateio from public.os_responsaveis r where r.os_id = p_os and r.item_tipo = 'servico' and r.item_id = it.id and r.papel = 'mecanico'
      union all
      select c.id, 100::numeric from public.colaboradores c
       where v_resp = 0 and rg.usar_timer and it.mecanico_timer_id is not null and c.user_id = it.mecanico_timer_id and c.filial_id = o.filial_id and c.ativo and c.deleted_at is null
    loop
      select coalesce(cc.pct_mao_obra, rg.pct_mao_obra) into v_pct from (select 1) x left join public.colaborador_comissao cc on cc.colaborador_id = rp.colaborador_id;
      if v_pct > 0 then
        insert into public.comissoes (filial_id, os_id, colaborador_id, papel, item_tipo, item_id, descricao, base, percentual, rateio, valor, competencia)
        values (o.filial_id, p_os, rp.colaborador_id, 'mecanico', 'servico', it.id, left(it.nome_servico, 200), v_base, v_pct, rp.rateio,
                round(v_base * v_pct / 100 * rp.rateio / 100, 2), v_comp);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;

  -- peças → quem vendeu (base: venda ou margem; peça sem custo não entra na base "margem")
  for it in select p.id, p.nome_peca, p.subtotal, p.valor_custo, p.quantidade from public.os_pecas p where p.os_id = p_os and coalesce(p.subtotal, 0) > 0 loop
    v_base := case when rg.base_pecas = 'margem'
                   then case when it.valor_custo is null then null else round(it.subtotal * v_fator - it.valor_custo * it.quantidade, 2) end
                   else round(it.subtotal * v_fator, 2) end;
    continue when v_base is null or v_base <= 0;
    for rp in select r.colaborador_id, r.rateio from public.os_responsaveis r where r.os_id = p_os and r.item_tipo = 'peca' and r.item_id = it.id and r.papel = 'vendedor' loop
      select coalesce(cc.pct_pecas, rg.pct_pecas) into v_pct from (select 1) x left join public.colaborador_comissao cc on cc.colaborador_id = rp.colaborador_id;
      if v_pct > 0 then
        insert into public.comissoes (filial_id, os_id, colaborador_id, papel, item_tipo, item_id, descricao, base, percentual, rateio, valor, competencia)
        values (o.filial_id, p_os, rp.colaborador_id, 'vendedor', 'peca', it.id, left(it.nome_peca, 200), v_base, v_pct, rp.rateio,
                round(v_base * v_pct / 100 * rp.rateio / 100, 2), v_comp);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;

  -- consultor(es) da OS
  v_base := round(case rg.base_consultor when 'mao_obra' then coalesce(o.total_mao_obra, 0) * v_fator
                                         when 'pecas' then coalesce(o.total_pecas, 0) * v_fator
                                         else v_bruto * v_fator end, 2);
  if v_base > 0 then
    for rp in select r.colaborador_id, r.rateio from public.os_responsaveis r where r.os_id = p_os and r.item_tipo = 'os' and r.papel = 'consultor' loop
      select coalesce(cc.pct_consultor, rg.pct_consultor) into v_pct from (select 1) x left join public.colaborador_comissao cc on cc.colaborador_id = rp.colaborador_id;
      if v_pct > 0 then
        insert into public.comissoes (filial_id, os_id, colaborador_id, papel, item_tipo, item_id, descricao, base, percentual, rateio, valor, competencia)
        values (o.filial_id, p_os, rp.colaborador_id, 'consultor', 'os', null,
                'Consultor · ' || case rg.base_consultor when 'mao_obra' then 'mão de obra' when 'pecas' then 'peças' else 'total' end || ' da ' || o.numero,
                v_base, v_pct, rp.rateio, round(v_base * v_pct / 100 * rp.rateio / 100, 2), v_comp);
        v_n := v_n + 1;
      end if;
    end loop;
  end if;
  return v_n;
end $$;
revoke all on function public.comissao_gerar(uuid) from public, anon, authenticated;

-- 7) estornar quando a OS sai de "faturada": pendentes viram "estornada"; pagas ganham um lançamento negativo
create or replace function public.comissao_estornar(p_os uuid) returns int
language plpgsql security definer set search_path = public as $$
declare v_n int := 0; c record;
begin
  update public.comissoes set status = 'estornada' where os_id = p_os and status = 'pendente' and estorno_de is null;
  get diagnostics v_n = row_count;
  for c in select * from public.comissoes x where x.os_id = p_os and x.status = 'paga' and x.estorno_de is null
             and not exists (select 1 from public.comissoes e where e.estorno_de = x.id) loop
    insert into public.comissoes (filial_id, os_id, colaborador_id, papel, item_tipo, item_id, descricao, base, percentual, rateio, valor, competencia, estorno_de)
    values (c.filial_id, c.os_id, c.colaborador_id, c.papel, c.item_tipo, c.item_id, 'Estorno · ' || c.descricao, -c.base, c.percentual, c.rateio, -c.valor,
            date_trunc('month', now() at time zone public.fuso_da_filial(c.filial_id))::date, c.id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.comissao_estornar(uuid) from public, anon, authenticated;

create or replace function public.comissao_ao_mudar_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'faturada' and coalesce(old.status, '') <> 'faturada' then
    -- refaturada depois de reaberta: os estornados não contam, gera de novo
    perform public.comissao_gerar(new.id);
  elsif old.status = 'faturada' and new.status <> 'faturada' then
    perform public.comissao_estornar(new.id);
  end if;
  return new;
end $$;
revoke all on function public.comissao_ao_mudar_status() from public, anon, authenticated;
drop trigger if exists trg_comissao_status on public.ordens_servico;
-- "after update" com condição (e não "update of status"): a etapa configurável muda o status por outro gatilho
create trigger trg_comissao_status after update on public.ordens_servico
  for each row when (old.status is distinct from new.status) execute function public.comissao_ao_mudar_status();

-- 8) gestão marca como pagas (lista de lançamentos)
create or replace function public.comissao_marcar_pagas(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  if public.get_user_role() is null or public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor']) then raise exception 'Só a gestão marca comissões como pagas.'; end if;
  update public.comissoes set status = 'paga', paga_em = now(), paga_por = auth.uid()
   where id = any (p_ids) and status = 'pendente' and filial_id = any (public.get_filiais_permitidas());
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function public.comissao_marcar_pagas(uuid[]) from public, anon;
grant execute on function public.comissao_marcar_pagas(uuid[]) to authenticated;

-- 9) usuários do sistema para ligar ao colaborador (só e-mail e papel; gestão)
create or replace function public.comissao_usuarios() returns table (user_id uuid, email text, role text)
language sql stable security definer set search_path = public as $$
  select p.user_id, u.email::text, p.role from public.usuario_perfis p join auth.users u on u.id = p.user_id
   where p.ativo and p.empresa_id = public.get_user_empresa() and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor'])
   order by u.email
$$;
revoke all on function public.comissao_usuarios() from public, anon;
grant execute on function public.comissao_usuarios() to authenticated;

-- 10) filial preenchida sozinha (mesmo padrão das outras tabelas); responsável herda a filial da OS
do $$ declare t text; begin
  foreach t in array array['colaboradores', 'comissao_regras', 'colaborador_comissao'] loop
    execute format('drop trigger if exists trg_set_filial_id on public.%1$s', t);
    execute format('create trigger trg_set_filial_id before insert on public.%1$s for each row execute function public.set_filial_id_padrao()', t);
  end loop;
end $$;
create or replace function public.os_responsaveis_filial() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select o.filial_id into new.filial_id from public.ordens_servico o where o.id = new.os_id;
  if not exists (select 1 from public.colaboradores c where c.id = new.colaborador_id and c.filial_id = new.filial_id) then
    raise exception 'Colaborador de outra filial.';
  end if;
  return new;
end $$;
revoke all on function public.os_responsaveis_filial() from public, anon, authenticated;
drop trigger if exists trg_os_resp_filial on public.os_responsaveis;
create trigger trg_os_resp_filial before insert on public.os_responsaveis for each row execute function public.os_responsaveis_filial();
