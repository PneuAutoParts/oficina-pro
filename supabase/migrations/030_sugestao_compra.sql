-- 030_sugestao_compra — FEAT-EST-006
-- Sugestão de compra v1 (só com dados existentes, sem inventar consumo):
--   candidatas = ruptura com demanda (estoque_classificacao) + peças com saldo ≤ quantidade_minima (mínimo > 0)
--   quantidade sugerida = mínimo − saldo quando há mínimo; senão EM BRANCO (o gestor preenche)
-- Gestor edita/aprova; a entrada de nota (entrada_nota_estoque) marca os itens aprovados como comprados.
-- consumo_mensal_peca: gancho da v2 (média mensal a partir de os_pecas de OS faturadas; NULL com < 3 meses).

create table if not exists public.sugestoes_compra (
  id          uuid primary key default gen_random_uuid(),
  filial_id   uuid references public.filiais(id),
  titulo      text not null,
  status      text not null default 'aberta' check (status in ('aberta','encerrada')),
  observacoes text,
  criado_por  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  encerrada_em timestamptz
);

create table if not exists public.sugestoes_compra_itens (
  id                   uuid primary key default gen_random_uuid(),
  sugestao_id          uuid not null references public.sugestoes_compra(id),
  filial_id            uuid references public.filiais(id),
  peca_id              uuid not null references public.pecas(id),
  motivo               text not null check (motivo in ('ruptura_demanda','abaixo_minimo','manual')),
  saldo_na_geracao     int,
  minimo_na_geracao    int,
  quantidade_sugerida  numeric(12,3) check (quantidade_sugerida is null or quantidade_sugerida > 0),
  quantidade_aprovada  numeric(12,3) check (quantidade_aprovada is null or quantidade_aprovada > 0),
  fornecedor_sugerido  text,
  custo_unitario       numeric(12,2),
  total_estimado       numeric(14,2) generated always as (coalesce(quantidade_aprovada, quantidade_sugerida, 0) * coalesce(custo_unitario, 0)) stored,
  status               text not null default 'sugerida' check (status in ('sugerida','aprovada','comprada','descartada')),
  entrada_nota_id      uuid references public.entrada_notas(id),
  quantidade_comprada  numeric(12,3),
  comprado_em          timestamptz,
  created_at           timestamptz not null default now(),
  unique (sugestao_id, peca_id),
  constraint sug_aprovada_qtd check (status not in ('aprovada','comprada') or quantidade_aprovada is not null)
);
create index if not exists idx_sug_itens_sug on public.sugestoes_compra_itens (sugestao_id);
create index if not exists idx_sug_itens_peca on public.sugestoes_compra_itens (peca_id, status);

drop trigger if exists trg_set_filial_id on public.sugestoes_compra;
create trigger trg_set_filial_id before insert on public.sugestoes_compra for each row execute function set_filial_id_padrao();

alter table public.sugestoes_compra enable row level security;
alter table public.sugestoes_compra_itens enable row level security;
-- só gestão (super_admin, gerencial, gestor) vê e edita
drop policy if exists sug_all on public.sugestoes_compra;
create policy sug_all on public.sugestoes_compra for all to authenticated
  using (filial_id = any (get_filiais_permitidas()) and get_user_role() in ('super_admin','gerencial','gestor'))
  with check (get_user_role() in ('super_admin','gerencial','gestor'));
drop policy if exists sug_itens_all on public.sugestoes_compra_itens;
create policy sug_itens_all on public.sugestoes_compra_itens for all to authenticated
  using (filial_id = any (get_filiais_permitidas()) and get_user_role() in ('super_admin','gerencial','gestor'))
  with check (filial_id = any (get_filiais_permitidas()) and get_user_role() in ('super_admin','gerencial','gestor'));
revoke delete, truncate on public.sugestoes_compra, public.sugestoes_compra_itens from anon, authenticated;

-- ---------------------------------------------------------------- consumo (gancho v2)
-- Média mensal de saída da peça nas OS faturadas (inclui o histórico importado, origem='historico'),
-- nos últimos 12 meses. NULL quando há menos de 3 meses de dados.
create or replace function public.consumo_mensal_peca(p_peca_id uuid, p_data_ref date default null)
returns numeric
language sql stable security invoker set search_path = public as $$
  with ref as (select coalesce(p_data_ref, current_date) as hoje),
  vendas as (
    select coalesce(os.data_faturamento, os.data_abertura)::date as dia, op.quantidade
      from os_pecas op
      join ordens_servico os on os.id = op.os_id
     where op.peca_id = p_peca_id and not coalesce(op.avulso, false) and os.status = 'faturada'
  ),
  janela as (
    select min(dia) as primeiro, sum(quantidade) filter (where dia > (select hoje from ref) - interval '12 months') as qtd12
      from vendas
  )
  select case
           when primeiro is null then null
           when ((select hoje from ref) - primeiro) < 90 then null   -- menos de 3 meses de dados
           else round(coalesce(qtd12, 0) / least(12.0, ((select hoje from ref) - primeiro) / 30.4375), 2)
         end
    from janela;
$$;

-- ---------------------------------------------------------------- gerar sugestão v1
create or replace function public.sugestao_compra_gerar(p_titulo text default null)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_id uuid; v_filial uuid;
begin
  if get_user_role() not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor gera sugestão de compra.' using errcode = '42501';
  end if;
  insert into sugestoes_compra (titulo)
  values (coalesce(nullif(trim(p_titulo), ''), 'Sugestão de compra ' || to_char(current_date, 'DD/MM/YYYY')))
  returning id, filial_id into v_id, v_filial;

  insert into sugestoes_compra_itens (sugestao_id, filial_id, peca_id, motivo, saldo_na_geracao, minimo_na_geracao,
                                      quantidade_sugerida, fornecedor_sugerido, custo_unitario)
  select v_id, v_filial, c.id,
         case when coalesce(c.quantidade_minima, 0) > 0 and coalesce(c.quantidade_estoque, 0) <= c.quantidade_minima
              then 'abaixo_minimo' else 'ruptura_demanda' end,
         c.quantidade_estoque, c.quantidade_minima,
         case when coalesce(c.quantidade_minima, 0) > 0 and c.quantidade_minima - coalesce(c.quantidade_estoque, 0) > 0
              then c.quantidade_minima - coalesce(c.quantidade_estoque, 0) end,   -- sem mínimo: em branco
         c.fornecedor, c.valor_custo
    from estoque_classificacao() c
   where (c.bucket = 'ruptura_demanda'
          or (coalesce(c.quantidade_minima, 0) > 0 and c.quantidade_estoque is not null and c.quantidade_estoque <= c.quantidade_minima))
     -- não repete peça que já está numa sugestão em aberto (sugerida/aprovada)
     and not exists (select 1 from sugestoes_compra_itens i join sugestoes_compra s on s.id = i.sugestao_id
                      where i.peca_id = c.id and i.status in ('sugerida','aprovada') and s.status = 'aberta' and s.id <> v_id);
  return v_id;
end $$;

-- incluir peça manualmente (ex.: da tela de ruptura/parado) na sugestão aberta mais recente (ou numa nova)
create or replace function public.sugestao_compra_adicionar(p_peca_id uuid, p_quantidade numeric default null, p_sugestao_id uuid default null)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_sug uuid; v_filial uuid; v_p record; v_item uuid;
begin
  if get_user_role() not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor inclui na sugestão de compra.' using errcode = '42501';
  end if;
  select id, filial_id, quantidade_estoque, quantidade_minima, fornecedor, valor_custo into v_p from pecas where id = p_peca_id;
  if not found then raise exception 'Peça não encontrada.'; end if;
  v_sug := p_sugestao_id;
  if v_sug is null then
    select id into v_sug from sugestoes_compra where status = 'aberta' order by created_at desc limit 1;
  end if;
  if v_sug is null then
    insert into sugestoes_compra (titulo) values ('Sugestão de compra ' || to_char(current_date, 'DD/MM/YYYY')) returning id into v_sug;
  end if;
  select filial_id into v_filial from sugestoes_compra where id = v_sug;
  insert into sugestoes_compra_itens (sugestao_id, filial_id, peca_id, motivo, saldo_na_geracao, minimo_na_geracao,
                                      quantidade_sugerida, fornecedor_sugerido, custo_unitario)
  values (v_sug, v_filial, p_peca_id, 'manual', v_p.quantidade_estoque, v_p.quantidade_minima,
          p_quantidade, v_p.fornecedor, v_p.valor_custo)
  on conflict (sugestao_id, peca_id) do update set status = 'sugerida'
    where sugestoes_compra_itens.status = 'descartada'
  returning id into v_item;
  if v_item is null then raise exception 'A peça já está nesta sugestão.'; end if;
  return v_sug;
end $$;

-- definir mínimo em massa / por item (grava pecas.quantidade_minima)
create or replace function public.definir_minimo_pecas(p_pecas uuid[], p_minimo int)
returns int
language plpgsql security invoker set search_path = public as $$
declare v_n int;
begin
  if get_user_role() not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor define estoque mínimo.' using errcode = '42501';
  end if;
  if p_minimo is null or p_minimo < 0 then raise exception 'Mínimo inválido.'; end if;
  update pecas set quantidade_minima = p_minimo, updated_at = now() where id = any (p_pecas);
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ---------------------------------------------------------------- entrada de nota dá baixa na sugestão
create or replace function public.entrada_nota_estoque(p_nota_id uuid, p_estornar boolean default false)
returns integer
language plpgsql security invoker set search_path = public as $$
declare
  v_nota record;
  v_item jsonb;
  v_n    int := 0;
  v_qtd  numeric;
  v_pid  uuid;
begin
  select * into v_nota from entrada_notas where id = p_nota_id for update;
  if not found then raise exception 'Nota não encontrada.'; end if;

  if not p_estornar then
    if exists (select 1 from estoque_movimentacoes where referencia_tipo = 'entrada_nota' and referencia_id = p_nota_id and tipo = 'entrada_nf') then
      return 0;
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
    v_pid := (v_item ->> 'peca_id')::uuid;
    perform private.estoque_aplicar(
      v_pid,
      case when p_estornar then -v_qtd else v_qtd end,
      case when p_estornar then 'estorno' else 'entrada_nf' end,
      case when p_estornar then 'Cancelamento da NF ' || v_nota.numero_nf else 'NF ' || v_nota.numero_nf || ' — ' || v_nota.fornecedor end,
      'entrada_nota', p_nota_id, null, v_nota.data_emissao);

    -- FEAT-EST-006: vincula/desvincula a sugestão de compra aprovada da peça (gestão; outros perfis não veem a sugestão)
    if get_user_role() in ('super_admin','gerencial','gestor') then
      if not p_estornar then
        update sugestoes_compra_itens i
           set status = 'comprada', entrada_nota_id = p_nota_id, quantidade_comprada = v_qtd, comprado_em = now()
         where i.id = (select i2.id from sugestoes_compra_itens i2 join sugestoes_compra s on s.id = i2.sugestao_id
                        where i2.peca_id = v_pid and i2.status = 'aprovada' and s.status = 'aberta'
                        order by i2.created_at limit 1);
      else
        update sugestoes_compra_itens
           set status = 'aprovada', entrada_nota_id = null, quantidade_comprada = null, comprado_em = null
         where entrada_nota_id = p_nota_id and peca_id = v_pid;
      end if;
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
