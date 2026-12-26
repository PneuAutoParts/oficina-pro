-- MKT-INT-002 (2026-12-26) — Marketplace: pesquisa conforme o pedido de cada cliente + períodos pré-programados.
-- Pedido do dono: "manter do jeito que está"; toda configuração nova é OPCIONAL (período selecionável).
-- Chamar marketplace_pecas() ou marketplace_pecas(p_dias_parado => N) dá exatamente o mesmo resultado da 101.
-- Datas de última venda/compra NÃO são alteradas. Schema "marketplace" não é tocado.

set lock_timeout = '5s';

-- a assinatura muda (novos parâmetros opcionais): troca a função inteira, sem deixar duas versões
drop function if exists public.marketplace_pecas(integer);

create function public.marketplace_pecas(
  p_dias_parado integer default 365,          -- período: parada há mais de N dias (ver marketplace_periodos)
  p_busca text default null,                  -- palavras: código, nome, marca, referência, aplicação... (igual à busca de peças)
  p_categoria text default null,              -- grupo exato (sem diferenciar maiúsculas)
  p_marca text default null,                  -- marca exata (sem diferenciar maiúsculas)
  p_area text default null,                   -- nome da área exato (sem diferenciar maiúsculas)
  p_filial uuid default null,                 -- só uma filial (entre as permitidas)
  p_sem_registro boolean default null         -- null = todas; true = só sem data; false = só com data
)
returns table (
  id uuid, filial_id uuid, codigo text, nome text, marca text, referencia_fabricante text, aplicacoes text,
  categoria text, area_nome text, codigo_barras text, quantidade_estoque integer, valor_custo numeric, valor_venda numeric,
  data_ultima_venda date, data_ultima_compra date, ultimo_movimento date, dias_parado integer, capital_parado numeric,
  sem_registro boolean)
language sql stable security invoker set search_path = public as $$
  with acesso as materialized (select coalesce((select m.liberado from public.marketplace_acesso() m), false) as ok),
  -- mesma regra da busca de peças (buscar_pecas): até 5 palavras, todas precisam aparecer; aceita código sem pontuação
  palavras as (
    select w, regexp_replace(w, '[-./]', '', 'g') as w_sem_pont
      from unnest((regexp_split_to_array(trim(upper(public.normalize_search(coalesce(p_busca, '')))), '\s+'))[1:5]) as w
     where w <> ''
  ),
  padroes as (
    select '%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%' as p1,
           case when w_sem_pont <> '' and w_sem_pont <> w
                then '%' || replace(replace(replace(w_sem_pont, '\', '\\'), '%', '\%'), '_', '\_') || '%' end as p2
      from palavras
  ),
  base as (
    select p.*, greatest(p.data_ultima_venda, p.data_ultima_compra) as ult, current_date as hoje, ar.nome as area
      from public.pecas p
      left join public.grupo_area ga on ga.categoria = p.categoria and ga.filial_id = p.filial_id
      left join public.areas_peca ar on ar.id = ga.area_id
     where (select ok from acesso)
       and p.ativo and p.quantidade_estoque > 0
       and p.filial_id = any (public.get_filiais_permitidas())
       and (p_filial is null or p.filial_id = p_filial)
       and (nullif(trim(p_categoria), '') is null or lower(p.categoria) = lower(trim(p_categoria)))
       and (nullif(trim(p_marca), '') is null or lower(p.marca) = lower(trim(p_marca)))
       and (nullif(trim(p_area), '') is null or lower(ar.nome) = lower(trim(p_area)))
       and not exists (select 1 from padroes x
                        where not (p.busca_texto like x.p1 or (x.p2 is not null and p.busca_texto like x.p2)))
  )
  select b.id, b.filial_id, b.codigo, b.nome, b.marca, b.referencia_fabricante, b.aplicacoes,
         b.categoria, b.area, b.codigo_barras, b.quantidade_estoque, b.valor_custo, b.valor_venda,
         b.data_ultima_venda, b.data_ultima_compra, b.ult,
         (b.hoje - b.ult)::integer,
         round(b.quantidade_estoque * coalesce(b.valor_custo, 0), 2),
         b.ult is null
    from base b
   where (b.ult is null or (b.hoje - b.ult) > greatest(coalesce(p_dias_parado, 365), 0))
     and (p_sem_registro is null or (b.ult is null) = p_sem_registro)
   order by round(b.quantidade_estoque * coalesce(b.valor_custo, 0), 2) desc, b.id
$$;

comment on function public.marketplace_pecas(integer, text, text, text, text, uuid, boolean) is
  'MKT-INT-001/002: peças paradas com estoque para o app Marketplace. Todos os filtros são opcionais; sem filtros = 365 dias.';

-- períodos pré-programados para o Marketplace mostrar num seletor (o padrão salvo pela oficina entra na lista)
create or replace function public.marketplace_periodos()
returns table (dias integer, rotulo text, padrao boolean)
language sql stable security invoker set search_path = public as $$
  with acesso as materialized (select coalesce((select m.liberado from public.marketplace_acesso() m), false) as ok),
  oficina as (
    select c.estoque_dias_parado as d from public.config_oficina c
     where c.filial_id = public.get_user_filial() and c.estoque_dias_parado > 0 limit 1
  ),
  fixos(dias, rotulo) as (values (90, '3 meses'), (180, '6 meses'), (365, '1 ano'), (730, '2 anos'))
  select x.dias, x.rotulo, x.dias = 365
    from (
      select f.dias, f.rotulo || case when f.dias = (select d from oficina) then ' (padrão da oficina)' else '' end as rotulo from fixos f
      union all
      select o.d, o.d || ' dias (padrão da oficina)' from oficina o where o.d not in (select dias from fixos)
    ) x
   where (select ok from acesso)
   order by x.dias
$$;

alter function public.marketplace_pecas(integer, text, text, text, text, uuid, boolean) set search_path = public;
alter function public.marketplace_periodos() set search_path = public;
revoke all on function public.marketplace_pecas(integer, text, text, text, text, uuid, boolean) from public, anon;
revoke all on function public.marketplace_periodos() from public, anon;
grant execute on function public.marketplace_pecas(integer, text, text, text, text, uuid, boolean) to authenticated;
grant execute on function public.marketplace_periodos() to authenticated;
