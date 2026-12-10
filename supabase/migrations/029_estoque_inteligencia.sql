-- 029_estoque_inteligencia — FEAT-EST-005
-- Classificação de ruptura e estoque parado calculada no banco (nada pesado no cliente).
-- Parâmetros editáveis em config_oficina (não fixos no código).
--
-- Buckets (peças ATIVAS; data de referência = hoje, ou p_data_ref):
--   nao_informado       saldo NULL (estoque não informado) — NÃO é ruptura
--   ruptura_demanda     (saldo = 0, ou saldo ≤ mínimo quando há mínimo > 0) E venda dentro da janela de venda recente
--   zerada_sem_demanda  saldo = 0 e sem venda dentro da janela (inclui nunca vendida)
--   parado              saldo > 0 e última venda mais antiga que a janela de parado
--   parado_sem_registro saldo > 0 e sem data de última venda (nunca vendida / sem registro) — separado, sem inventar data
--   ok                  o resto
alter table public.config_oficina
  add column if not exists estoque_dias_parado int default 180 check (estoque_dias_parado is null or estoque_dias_parado between 1 and 3650),
  add column if not exists estoque_dias_venda_recente int default 90 check (estoque_dias_venda_recente is null or estoque_dias_venda_recente between 1 and 3650);

create or replace function public.estoque_classificacao(
  p_dias_parado int default null,
  p_dias_venda  int default null,
  p_data_ref    date default null
) returns table (
  id uuid, codigo text, nome text, categoria text, fornecedor text, localizacao text,
  quantidade_estoque int, quantidade_minima int, valor_custo numeric, valor_venda numeric,
  data_ultima_venda date, data_ultima_compra date, dias_sem_venda int, capital numeric,
  abaixo_minimo boolean, bucket text
)
language sql stable security invoker set search_path = public as $$
  with par as (
    select coalesce(p_dias_parado, (select c.estoque_dias_parado from config_oficina c
                                     where c.filial_id = any (get_filiais_permitidas()) or c.filial_id is null
                                     order by c.filial_id nulls last limit 1), 180) as dp,
           coalesce(p_dias_venda,  (select c.estoque_dias_venda_recente from config_oficina c
                                     where c.filial_id = any (get_filiais_permitidas()) or c.filial_id is null
                                     order by c.filial_id nulls last limit 1), 90) as dv,
           coalesce(p_data_ref, current_date) as hoje
  ), base as (
    select p.*, par.dp, par.dv, par.hoje,
           (par.hoje - p.data_ultima_venda) as dsv,
           (coalesce(p.quantidade_minima, 0) > 0 and p.quantidade_estoque is not null
              and p.quantidade_estoque > 0 and p.quantidade_estoque <= p.quantidade_minima) as abx
      from pecas p cross join par
     where p.ativo
  )
  select b.id, b.codigo, b.nome, b.categoria, b.fornecedor, b.localizacao,
         b.quantidade_estoque, b.quantidade_minima, b.valor_custo, b.valor_venda,
         b.data_ultima_venda, b.data_ultima_compra, b.dsv,
         round(coalesce(b.quantidade_estoque, 0) * coalesce(b.valor_custo, 0), 2),
         b.abx,
         case
           when b.quantidade_estoque is null then 'nao_informado'
           when (b.quantidade_estoque = 0 or b.abx) and b.data_ultima_venda is not null and b.dsv <= b.dv then 'ruptura_demanda'
           when b.quantidade_estoque = 0 then 'zerada_sem_demanda'
           when b.data_ultima_venda is null then 'parado_sem_registro'
           when b.dsv > b.dp then 'parado'
           else 'ok'
         end
    from base b;
$$;

create or replace function public.estoque_inteligencia_resumo(
  p_dias_parado int default null, p_dias_venda int default null, p_data_ref date default null
) returns table (bucket text, itens bigint, unidades numeric, capital numeric)
language sql stable security invoker set search_path = public as $$
  select bucket, count(*), coalesce(sum(quantidade_estoque), 0), coalesce(sum(capital), 0)
    from estoque_classificacao(p_dias_parado, p_dias_venda, p_data_ref)
   group by bucket;
$$;

-- capital parado por categoria ou por marca/fornecedor
create or replace function public.estoque_parado_por_grupo(
  p_grupo text default 'categoria', p_dias_parado int default null, p_dias_venda int default null, p_data_ref date default null
) returns table (grupo text, itens bigint, capital numeric, sem_registro bigint)
language sql stable security invoker set search_path = public as $$
  select coalesce(case when p_grupo = 'fornecedor' then fornecedor else categoria end, '(sem)'),
         count(*), sum(capital), count(*) filter (where bucket = 'parado_sem_registro')
    from estoque_classificacao(p_dias_parado, p_dias_venda, p_data_ref)
   where bucket in ('parado', 'parado_sem_registro')
   group by 1
   order by 3 desc nulls last;
$$;
