-- 025_estoque_kardex — FEAT-EST-003
-- Base de movimentação de estoque (kardex) + ajuste de estoque + datas de última venda/compra.
--
-- Regras:
--  * Todo saldo de pecas.quantidade_estoque muda SOMENTE por funções que gravam o kardex
--    (ajuste, inventário, saída/estorno de OS, entrada de nota). O bloqueio do UPDATE direto do app
--    fica na 026_estoque_guarda_saldo (aplicada junto com o deploy do front que usa as RPCs).
--  * Kardex só recebe INSERT (via funções); sem UPDATE/DELETE para usuários.
--  * Ajuste/carga inicial/inventário: só super_admin, gerencial e gestor.
--  * Saída/estorno de OS: perfis que já podiam alterar peças (super_admin, gerencial, gestor, atendente).
--  * Aditiva: colunas novas são nullable; nenhuma coluna existente muda.

-- ---------------------------------------------------------------- datas
alter table public.pecas
  add column if not exists data_ultima_venda date,
  add column if not exists data_ultima_compra date;
comment on column public.pecas.data_ultima_venda  is 'FEAT-EST-003: última venda (planilha col. T no backfill; depois atualizada pela saída em OS).';
comment on column public.pecas.data_ultima_compra is 'FEAT-EST-003: última compra (planilha col. U no backfill; depois atualizada pela entrada de nota).';

-- ---------------------------------------------------------------- kardex
create table if not exists public.estoque_movimentacoes (
  id                   uuid primary key default gen_random_uuid(),
  filial_id            uuid not null references public.filiais(id),
  peca_id              uuid not null references public.pecas(id),
  tipo                 text not null check (tipo in ('entrada_nf','saida_os','ajuste','inventario','estorno','carga_inicial')),
  quantidade_antes     numeric(12,3),            -- null = estoque "não informado" antes do movimento
  quantidade_delta     numeric(12,3) not null,
  quantidade_depois    numeric(12,3) not null check (quantidade_depois >= 0),
  valor_custo_unitario numeric(12,2),
  motivo               text,
  referencia_tipo      text check (referencia_tipo is null or referencia_tipo in ('os','entrada_nota','inventario','abertura')),
  referencia_id        uuid,
  usuario_id           uuid default auth.uid(),
  created_at           timestamptz not null default now(),
  constraint estoque_mov_motivo_obrig check (tipo not in ('ajuste','inventario') or nullif(trim(motivo), '') is not null)
);
create index if not exists idx_estoque_mov_peca on public.estoque_movimentacoes (peca_id, created_at desc);
create index if not exists idx_estoque_mov_ref  on public.estoque_movimentacoes (referencia_tipo, referencia_id);
create index if not exists idx_estoque_mov_filial on public.estoque_movimentacoes (filial_id, created_at desc);

alter table public.estoque_movimentacoes enable row level security;
drop policy if exists estoque_mov_select on public.estoque_movimentacoes;
create policy estoque_mov_select on public.estoque_movimentacoes for select to authenticated
  using (filial_id = any (get_filiais_permitidas()));
-- INSERT só de dentro das funções de estoque (flag de transação ligada por elas).
drop policy if exists estoque_mov_insert on public.estoque_movimentacoes;
create policy estoque_mov_insert on public.estoque_movimentacoes for insert to authenticated
  with check (filial_id = any (get_filiais_permitidas())
              and coalesce(current_setting('app.estoque_mov', true), '') = '1');
-- sem políticas de UPDATE/DELETE: negados para authenticated/anon.
revoke update, delete, truncate on public.estoque_movimentacoes from anon, authenticated;

-- peça cadastrada já com saldo → kardex 'carga_inicial'
create or replace function public.pecas_kardex_cadastro()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.quantidade_estoque is not null then
    insert into estoque_movimentacoes (filial_id, peca_id, tipo, quantidade_antes, quantidade_delta, quantidade_depois,
                                       valor_custo_unitario, motivo, referencia_tipo, usuario_id)
    values (new.filial_id, new.id, 'carga_inicial', null, new.quantidade_estoque, new.quantidade_estoque,
            new.valor_custo, 'Saldo informado no cadastro da peça', null, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists trg_pecas_kardex_cadastro on public.pecas;
create trigger trg_pecas_kardex_cadastro after insert on public.pecas
  for each row execute function public.pecas_kardex_cadastro();

-- ---------------------------------------------------------------- núcleo (schema não exposto pela API)
create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.estoque_aplicar(
  p_peca_id   uuid,
  p_delta     numeric,
  p_tipo      text,
  p_motivo    text default null,
  p_ref_tipo  text default null,
  p_ref_id    uuid default null,
  p_nova      numeric default null,   -- se informado, delta = nova - saldo atual
  p_data_ref  date default null       -- data da compra (entrada_nf)
) returns public.estoque_movimentacoes
language plpgsql security invoker set search_path = public as $$
declare
  v_role  text := get_user_role();
  v_peca  record;
  v_antes numeric;
  v_delta numeric;
  v_dep   numeric;
  v_tipo  text := p_tipo;
  v_mov   public.estoque_movimentacoes;
begin
  if v_role is null then
    raise exception 'Usuário sem perfil ativo.' using errcode = '42501';
  end if;
  if v_tipo in ('ajuste','inventario','carga_inicial') and v_role not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor ou administrador pode ajustar o estoque.' using errcode = '42501';
  end if;
  if v_role not in ('super_admin','gerencial','gestor','atendente') then
    raise exception 'Seu perfil (%) não movimenta estoque.', v_role using errcode = '42501';
  end if;

  select id, filial_id, quantidade_estoque, valor_custo, ativo, nome
    into v_peca from pecas where id = p_peca_id for update;
  if not found then
    raise exception 'Peça não encontrada (ou sem permissão).' using errcode = '42501';
  end if;
  if not (v_peca.filial_id = any (get_filiais_permitidas())) then
    raise exception 'Peça de outra filial.' using errcode = '42501';
  end if;

  v_antes := v_peca.quantidade_estoque;
  v_delta := case when p_nova is not null then p_nova - coalesce(v_antes, 0) else p_delta end;
  if v_delta is null then raise exception 'Informe a nova quantidade ou a variação.'; end if;
  if v_delta <> trunc(v_delta) then
    raise exception 'O estoque de "%" é controlado em unidades inteiras.', v_peca.nome;
  end if;
  v_dep := coalesce(v_antes, 0) + v_delta;
  if v_dep < 0 then
    raise exception 'Estoque insuficiente para "%". Disponível: %.', v_peca.nome, coalesce(v_antes, 0)
      using errcode = 'P0001';
  end if;
  if v_tipo = 'saida_os' and not v_peca.ativo then
    raise exception 'Peça "%" está inativa.', v_peca.nome;
  end if;
  if v_tipo = 'ajuste' and v_antes is null then v_tipo := 'carga_inicial'; end if;
  if v_tipo in ('ajuste','inventario') and nullif(trim(coalesce(p_motivo, '')), '') is null then
    raise exception 'Informe o motivo do ajuste.';
  end if;
  if v_delta = 0 and v_antes is not null and v_tipo <> 'inventario' then
    raise exception 'A quantidade nova é igual ao saldo atual.';
  end if;

  perform set_config('app.estoque_mov', '1', true);
  update pecas
     set quantidade_estoque = v_dep::int,
         data_ultima_venda  = case when v_tipo = 'saida_os' then current_date else data_ultima_venda end,
         data_ultima_compra = case when v_tipo = 'entrada_nf' then greatest(coalesce(data_ultima_compra, '1900-01-01'), coalesce(p_data_ref, current_date)) else data_ultima_compra end,
         updated_at = now()
   where id = p_peca_id;
  insert into estoque_movimentacoes (filial_id, peca_id, tipo, quantidade_antes, quantidade_delta, quantidade_depois,
                                     valor_custo_unitario, motivo, referencia_tipo, referencia_id, usuario_id)
  values (v_peca.filial_id, p_peca_id, v_tipo, v_antes, v_delta, v_dep, v_peca.valor_custo,
          nullif(trim(coalesce(p_motivo, '')), ''), p_ref_tipo, p_ref_id, auth.uid())
  returning * into v_mov;
  perform set_config('app.estoque_mov', '0', true);
  return v_mov;
end $$;
revoke all on function private.estoque_aplicar(uuid, numeric, text, text, text, uuid, numeric, date) from public;
grant execute on function private.estoque_aplicar(uuid, numeric, text, text, text, uuid, numeric, date) to authenticated;

-- ---------------------------------------------------------------- RPC pública: ajuste
create or replace function public.ajustar_estoque(
  p_peca_id         uuid,
  p_nova_quantidade numeric default null,
  p_delta           numeric default null,
  p_motivo          text default null,
  p_tipo            text default 'ajuste',
  p_ref_tipo        text default null,
  p_ref_id          uuid default null
) returns public.estoque_movimentacoes
language plpgsql security invoker set search_path = public as $$
begin
  if coalesce(p_tipo, 'ajuste') not in ('ajuste', 'carga_inicial') then
    raise exception 'Tipo "%" não é ajuste manual (OS, nota e inventário têm fluxo próprio).', p_tipo;
  end if;
  if (p_nova_quantidade is null) = (p_delta is null) then
    raise exception 'Informe a nova quantidade OU a variação (uma das duas).';
  end if;
  if p_nova_quantidade is not null and p_nova_quantidade < 0 then
    raise exception 'A quantidade não pode ser negativa.';
  end if;
  return private.estoque_aplicar(p_peca_id, p_delta, coalesce(p_tipo, 'ajuste'), p_motivo, p_ref_tipo, p_ref_id, p_nova_quantidade);
end $$;

-- ---------------------------------------------------------------- RPCs da OS
create or replace function public.os_adicionar_peca(
  p_os_id uuid, p_peca_id uuid, p_nome_peca text, p_quantidade numeric,
  p_valor_unitario numeric, p_avulso boolean default false
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_os    record;
  v_mov   public.estoque_movimentacoes;
  v_custo numeric := null;
  v_sub   numeric := round(coalesce(p_valor_unitario, 0) * coalesce(p_quantidade, 0), 2);
  v_id    uuid;
begin
  if coalesce(p_quantidade, 0) <= 0 then raise exception 'Quantidade deve ser maior que zero.'; end if;
  select id, total_mao_obra, total_pecas, desconto into v_os from ordens_servico where id = p_os_id for update;
  if not found then raise exception 'OS não encontrada.'; end if;

  if p_peca_id is not null and not coalesce(p_avulso, false) then
    v_mov := private.estoque_aplicar(p_peca_id, -p_quantidade, 'saida_os', null, 'os', p_os_id);
    v_custo := v_mov.valor_custo_unitario;
  end if;

  insert into os_pecas (os_id, peca_id, nome_peca, quantidade, valor_unitario, valor_custo, subtotal, avulso)
  values (p_os_id, p_peca_id, p_nome_peca, p_quantidade, p_valor_unitario, v_custo, v_sub, coalesce(p_avulso, false))
  returning id into v_id;

  update ordens_servico
     set total_pecas = coalesce(total_pecas, 0) + v_sub,
         total_geral = coalesce(total_mao_obra, 0) + coalesce(total_pecas, 0) + v_sub - coalesce(desconto, 0)
   where id = p_os_id;
  return v_id;
end $$;

create or replace function public.os_remover_peca(p_os_peca_id uuid)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_item record;
  v_os   record;
begin
  select * into v_item from os_pecas where id = p_os_peca_id;
  if not found then raise exception 'Peça da OS não encontrada.'; end if;
  select id, origem into v_os from ordens_servico where id = v_item.os_id for update;

  -- OS do histórico importado nunca baixaram estoque → não estornar.
  if v_item.peca_id is not null and not coalesce(v_item.avulso, false) and v_os.origem is null then
    perform private.estoque_aplicar(v_item.peca_id, v_item.quantidade, 'estorno',
                                    'Peça removida da OS', 'os', v_item.os_id);
  end if;

  delete from os_pecas where id = p_os_peca_id;
  if not found then raise exception 'Sem permissão para remover a peça.' using errcode = '42501'; end if;

  update ordens_servico
     set total_pecas = greatest(0, coalesce(total_pecas, 0) - coalesce(v_item.subtotal, 0)),
         total_geral = coalesce(total_mao_obra, 0) + greatest(0, coalesce(total_pecas, 0) - coalesce(v_item.subtotal, 0)) - coalesce(desconto, 0)
   where id = v_item.os_id;
end $$;

-- ---------------------------------------------------------------- RPC entrada de nota
-- itens da nota (jsonb) podem ter peca_id: entrada no estoque; p_estornar = cancelamento.
create or replace function public.entrada_nota_estoque(p_nota_id uuid, p_estornar boolean default false)
returns integer
language plpgsql security invoker set search_path = public as $$
declare
  v_nota record;
  v_item jsonb;
  v_n    int := 0;
  v_qtd  numeric;
begin
  select * into v_nota from entrada_notas where id = p_nota_id for update;
  if not found then raise exception 'Nota não encontrada.'; end if;

  if not p_estornar then
    if exists (select 1 from estoque_movimentacoes where referencia_tipo = 'entrada_nota' and referencia_id = p_nota_id and tipo = 'entrada_nf') then
      return 0; -- idempotente
    end if;
  else
    if not exists (select 1 from estoque_movimentacoes where referencia_tipo = 'entrada_nota' and referencia_id = p_nota_id and tipo = 'entrada_nf')
       or exists (select 1 from estoque_movimentacoes where referencia_tipo = 'entrada_nota' and referencia_id = p_nota_id and tipo = 'estorno') then
      return 0;
    end if;
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(v_nota.itens, '[]'::jsonb)) loop
    if nullif(v_item ->> 'peca_id', '') is null then continue; end if;
    v_qtd := (v_item ->> 'quantidade')::numeric;
    if coalesce(v_qtd, 0) <= 0 then continue; end if;
    perform private.estoque_aplicar(
      (v_item ->> 'peca_id')::uuid,
      case when p_estornar then -v_qtd else v_qtd end,
      case when p_estornar then 'estorno' else 'entrada_nf' end,
      case when p_estornar then 'Cancelamento da NF ' || v_nota.numero_nf else 'NF ' || v_nota.numero_nf || ' — ' || v_nota.fornecedor end,
      'entrada_nota', p_nota_id, null, v_nota.data_emissao);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- ---------------------------------------------------------------- conversão orçamento → OS com kardex
create or replace function public.converter_orcamento_em_os(p_orcamento_id uuid, p_numero text, p_iniciar boolean DEFAULT false, p_pecas jsonb DEFAULT '{}'::jsonb)
 returns uuid
 language plpgsql
 set search_path to 'public'
as $function$
declare
  v_orc      record;
  v_item     record;
  v_os_id    uuid;
  v_agora    timestamptz := now();
  v_ordem    int := 0;
  v_dec      jsonb;
  v_acao     text;
  v_peca_id  uuid;
  v_mov      public.estoque_movimentacoes;
  v_codigo   text;
begin
  select * into v_orc from orcamentos where id = p_orcamento_id for update;
  if not found then raise exception 'Orçamento não encontrado.'; end if;
  if v_orc.status in ('aprovado', 'convertido') then
    raise exception 'Este orçamento já foi convertido em OS.';
  end if;

  insert into ordens_servico (numero, orcamento_id, cliente_id, veiculo_id, status,
                              total_mao_obra, total_pecas, desconto, total_geral,
                              tempo_total_estimado, observacoes, data_prevista)
  values (p_numero, v_orc.id, v_orc.cliente_id, v_orc.veiculo_id,
          case when p_iniciar then 'em_execucao' else 'aberta' end,
          v_orc.total_mao_obra, v_orc.total_pecas, v_orc.desconto, v_orc.total_geral,
          v_orc.tempo_total_estimado, v_orc.observacoes,
          v_agora + make_interval(days => ceil(coalesce(v_orc.tempo_total_estimado, 0) / 8.0 * 1.4)::int))
  returning id into v_os_id;

  for v_item in
    select * from orcamento_itens
    where orcamento_id = p_orcamento_id and coalesce(tipo, 'servico') <> 'peca'
    order by ordem nulls last, created_at
  loop
    insert into os_servicos (os_id, servico_id, nome_servico, tempo_estimado, valor_unitario, quantidade,
                             subtotal, status, timer_iniciado_em, fator_complexidade, tempo_acumulado_segundos, ordem)
    values (v_os_id, v_item.servico_id, v_item.nome_servico, v_item.tempo_estimado, v_item.valor_unitario,
            v_item.quantidade, v_item.subtotal,
            case when p_iniciar and v_ordem = 0 then 'em_execucao' else 'pendente' end,
            case when p_iniciar and v_ordem = 0 then v_agora else null end,
            v_item.fator_aplicado, 0, v_ordem);
    v_ordem := v_ordem + 1;
  end loop;

  for v_item in
    select * from orcamento_itens
    where orcamento_id = p_orcamento_id and tipo = 'peca'
    order by ordem nulls last, created_at
  loop
    v_dec    := coalesce(p_pecas -> v_item.id::text, '{}'::jsonb);
    v_acao   := coalesce(v_dec ->> 'acao', 'avulsa');
    v_peca_id := nullif(v_dec ->> 'peca_id', '')::uuid;

    if v_acao = 'cadastrar' then
      v_codigo := nullif(trim(coalesce(v_dec ->> 'codigo', v_item.codigo_peca, '')), '');
      if v_codigo is null then
        raise exception 'Informe o código para cadastrar "%".', v_item.nome_servico;
      end if;
      -- o trigger de cadastro grava 'carga_inicial' no kardex
      insert into pecas (codigo, nome, valor_venda, valor_custo, quantidade_estoque, quantidade_minima, ativo)
      values (v_codigo, v_item.nome_servico, v_item.valor_unitario,
              coalesce((v_dec ->> 'valor_custo')::numeric, 0), coalesce(v_item.quantidade, 1), 0, true)
      returning id into v_peca_id;
      v_acao := 'estoque';
    end if;

    if v_acao = 'estoque' then
      if v_peca_id is null then
        raise exception 'Peça "%" sem vínculo com o estoque.', v_item.nome_servico;
      end if;
      v_mov := private.estoque_aplicar(v_peca_id, -coalesce(v_item.quantidade, 1), 'saida_os', null, 'os', v_os_id);
      insert into os_pecas (os_id, peca_id, nome_peca, quantidade, valor_unitario, valor_custo, subtotal, avulso)
      values (v_os_id, v_peca_id, v_item.nome_servico, coalesce(v_item.quantidade, 1), v_item.valor_unitario,
              coalesce(v_mov.valor_custo_unitario, 0), v_item.subtotal, false);
      update orcamento_itens set peca_id = v_peca_id where id = v_item.id and peca_id is distinct from v_peca_id;
    else
      insert into os_pecas (os_id, peca_id, nome_peca, quantidade, valor_unitario, subtotal, avulso)
      values (v_os_id, null, v_item.nome_servico, coalesce(v_item.quantidade, 1), v_item.valor_unitario,
              v_item.subtotal, true);
    end if;
  end loop;

  update orcamentos set status = 'aprovado', convertido_em = v_agora where id = p_orcamento_id;
  return v_os_id;
end $function$;

-- ---------------------------------------------------------------- saldo de abertura do kardex
-- Cada peça com saldo informado recebe um movimento 'carga_inicial' (referencia 'abertura'),
-- para que o kardex fique completo: último quantidade_depois = pecas.quantidade_estoque.
insert into public.estoque_movimentacoes (filial_id, peca_id, tipo, quantidade_antes, quantidade_delta, quantidade_depois,
                                          valor_custo_unitario, motivo, referencia_tipo, usuario_id, created_at)
select p.filial_id, p.id, 'carga_inicial', null, p.quantidade_estoque, p.quantidade_estoque, p.valor_custo,
       'Saldo de abertura do kardex (FEAT-EST-003)', 'abertura', null, now()
  from public.pecas p
 where p.quantidade_estoque is not null
   and not exists (select 1 from public.estoque_movimentacoes m where m.peca_id = p.id);
