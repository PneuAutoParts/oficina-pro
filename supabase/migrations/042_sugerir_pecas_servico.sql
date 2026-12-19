-- 042_sugerir_pecas_servico — FEAT-OS-KIT-001 (etapa 4c do PLANO-OS-001, pedido do dono 2026-12-19: "kits de serviço"):
-- ao incluir um serviço no orçamento ou na OS, sugerir as peças que costumam acompanhar esse serviço,
-- tiradas do histórico real (os_servicos × os_pecas, ~4.200 OS com serviço e peça).
-- As peças dependem do veículo (ex.: troca de óleo: filtros e óleo da Ducato ≠ Master), por isso a sugestão segue a ordem:
--   1. este_veiculo  — peças usadas neste mesmo serviço neste veículo (visitas anteriores)
--   2. mesmo_modelo  — mesma marca e modelo parecido (1ª palavra igual ou similaridade de trigramas ≥ 0,35)
--   3. geral         — todos os veículos, só quando o modelo tem pouco histórico (< 5 OS com o serviço)
-- Só peças ligadas ao estoque e ativas (para poder lançar com baixa). Somente leitura; SECURITY INVOKER (RLS vale).

create or replace function public.sugerir_pecas_servico(
  p_servico_id uuid,
  p_nome_servico text default null,
  p_veiculo_id uuid default null,
  p_limite integer default 8
)
returns table (
  peca_id uuid, codigo text, nome text, valor_venda numeric, estoque numeric,
  origem text, vezes integer, base integer, pct numeric, qtd_sugerida numeric, ultima_vez timestamptz
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with alvo as (
    select v.id, upper(btrim(coalesce(v.marca, ''))) marca, upper(btrim(coalesce(v.modelo, ''))) modelo,
           upper(split_part(btrim(coalesce(v.modelo, '')), ' ', 1)) mod1
      from veiculos v where v.id = p_veiculo_id
  ),
  os_serv as (  -- OS (não canceladas) que tiveram o serviço
    select distinct o.id os_id, o.veiculo_id, o.data_abertura
      from os_servicos s join ordens_servico o on o.id = s.os_id
     where o.status <> 'cancelada'
       and ((p_servico_id is not null and s.servico_id = p_servico_id)
            or (p_servico_id is null and upper(btrim(s.nome_servico)) = upper(btrim(coalesce(p_nome_servico, '')))))
  ),
  classif as (
    select os.*, (os.veiculo_id = a.id) mesmo_veiculo,
           (a.marca <> '' and upper(btrim(coalesce(v.marca, ''))) = a.marca
            and a.modelo <> '' and (upper(split_part(btrim(coalesce(v.modelo, '')), ' ', 1)) = a.mod1
                                    or similarity(upper(btrim(coalesce(v.modelo, ''))), a.modelo) >= 0.35)) mesmo_modelo
      from os_serv os left join veiculos v on v.id = os.veiculo_id left join alvo a on true
  ),
  bases as (
    select count(*) filter (where mesmo_veiculo) b_vei,
           count(*) filter (where mesmo_modelo) b_mod,
           count(*) b_ger
      from classif
  ),
  uso as (  -- cada peça de estoque usada nessas OS
    select c.os_id, c.data_abertura, c.mesmo_veiculo, c.mesmo_modelo, op.peca_id, op.quantidade
      from classif c join os_pecas op on op.os_id = c.os_id
     where op.peca_id is not null
  ),
  grupos as (
    select 'este_veiculo'::text origem, 1 prio, u.peca_id, count(distinct u.os_id)::int vezes, b.b_vei::int base,
           percentile_disc(0.5) within group (order by u.quantidade) qtd, max(u.data_abertura) ultima
      from uso u cross join bases b where u.mesmo_veiculo group by u.peca_id, b.b_vei
    union all
    select 'mesmo_modelo', 2, u.peca_id, count(distinct u.os_id)::int, b.b_mod::int,
           percentile_disc(0.5) within group (order by u.quantidade), max(u.data_abertura)
      from uso u cross join bases b where u.mesmo_modelo group by u.peca_id, b.b_mod
    union all
    select 'geral', 3, u.peca_id, count(distinct u.os_id)::int, b.b_ger::int,
           percentile_disc(0.5) within group (order by u.quantidade), max(u.data_abertura)
      from uso u cross join bases b where b.b_mod < 5 group by u.peca_id, b.b_ger
  ),
  filtrados as (
    select g.*, round(100.0 * g.vezes / nullif(g.base, 0), 1) pct
      from grupos g
     where g.base > 0
       and case g.origem
             when 'este_veiculo' then true
             when 'mesmo_modelo' then g.vezes >= 2 and 100.0 * g.vezes / g.base >= 15
             else g.vezes >= 5 and 100.0 * g.vezes / g.base >= 20
           end
  ),
  melhor as (  -- cada peça uma vez, pela origem mais específica
    select distinct on (f.peca_id) f.* from filtrados f order by f.peca_id, f.prio, f.pct desc
  )
  select m.peca_id, p.codigo, p.nome, p.valor_venda, p.quantidade_estoque, m.origem, m.vezes, m.base, m.pct,
         greatest(coalesce(m.qtd, 1), 1), m.ultima
    from melhor m join pecas p on p.id = m.peca_id and p.ativo
   order by m.prio, m.pct desc, m.vezes desc
   limit greatest(1, least(coalesce(p_limite, 8), 20));
$$;
revoke all on function public.sugerir_pecas_servico(uuid, text, uuid, integer) from public, anon;
grant execute on function public.sugerir_pecas_servico(uuid, text, uuid, integer) to authenticated;
comment on function public.sugerir_pecas_servico(uuid, text, uuid, integer) is
  'FEAT-OS-KIT-001: peças que costumam acompanhar o serviço (este veículo → mesmo modelo → geral), pelo histórico de OS.';

create index if not exists os_servicos_servico_id_idx on public.os_servicos (servico_id);
create index if not exists os_pecas_os_id_idx on public.os_pecas (os_id);
