-- F4 (ANL-FIN-001, 2026-12-24) — DRE gerencial corrigido.
-- Erros do gerar_dre antigo:
--  1) o desconto era sobrescrito pelo ISS (nunca entrava nas deduções) e a receita bruta já vinha com desconto;
--  2) "custo de mão de obra" = horas × custo-hora técnico, que JÁ inclui aluguel, contas fixas e salários — e esses
--     mesmos gastos entravam de novo nas despesas (contas pagas): custo fixo contado duas vezes;
--  3) compras de peças para o estoque (notas de entrada) entravam como despesa E a peça vendida como custo: duas vezes;
--  4) regime misturado (receita por faturamento × despesa por pagamento) e datas em UTC (não no fuso da empresa).
-- Agora (por empresa, RLS de quem consulta):
--  Receita bruta = mão de obra + peças das OS faturadas (antes do desconto)
--  (–) Deduções = descontos + ISS das notas emitidas → Receita líquida
--  (–) Custo das peças vendidas (custo gravado em cada peça da OS) → Lucro bruto
--  (–) Despesas operacionais por categoria (contas a pagar), SEM as notas de compra de estoque → Resultado
--  Regime: 'competencia' (padrão: despesa pelo vencimento, não canceladas) ou 'caixa' (receita = recebimentos;
--  despesa = pagamentos, INCLUSIVE as compras de peças; sem custo da peça vendida, para não contar duas vezes). O custo de mão de obra pelo custo-hora volta só como INFORMATIVO (não é subtraído).

create index if not exists ordens_servico_status_faturamento_idx on public.ordens_servico (status, data_faturamento);
create index if not exists contas_pagar_pagamento_idx on public.contas_pagar (data_pagamento);

drop function if exists public.gerar_dre(date, date);
create or replace function public.gerar_dre(p_data_inicio date, p_data_fim date, p_regime text default 'competencia')
returns table (
  receita_bruta numeric, receita_servicos numeric, receita_pecas numeric, descontos numeric, impostos numeric, deducoes numeric,
  receita_liquida numeric, custo_pecas numeric, custo_mao_obra numeric, lucro_bruto numeric, margem_bruta numeric,
  despesas_operacionais numeric, despesas_categorias jsonb, lucro_liquido numeric, margem_liquida numeric,
  qtd_os int, ticket_medio numeric, regime text
) language plpgsql stable security invoker set search_path = public as $$
declare
  v_fuso text := public.fuso_da_filial(public.get_user_filial());
  v_ini timestamptz := (p_data_inicio::timestamp) at time zone v_fuso;
  v_fim timestamptz := ((p_data_fim + 1)::timestamp) at time zone v_fuso;
  v_regime text := case when p_regime = 'caixa' then 'caixa' else 'competencia' end;
  v_mo numeric := 0; v_pc numeric := 0; v_desc numeric := 0; v_iss numeric := 0; v_cmv numeric := 0; v_cmo numeric := 0;
  v_qtd int := 0; v_desp numeric := 0; v_cat jsonb := '{}'::jsonb; v_rb numeric; v_rl numeric; v_lb numeric; v_ll numeric; v_custo_hora numeric := 0;
begin
  -- receita e custos das OS faturadas no período
  select count(*),
         coalesce(sum(case when coalesce(o.total_mao_obra, 0) + coalesce(o.total_pecas, 0) > 0 then coalesce(o.total_mao_obra, 0) else coalesce(o.total_geral, 0) + coalesce(o.desconto, 0) end), 0),
         coalesce(sum(case when coalesce(o.total_mao_obra, 0) + coalesce(o.total_pecas, 0) > 0 then coalesce(o.total_pecas, 0) else 0 end), 0),
         coalesce(sum(coalesce(o.desconto, 0)), 0)
    into v_qtd, v_mo, v_pc, v_desc
    from public.ordens_servico o
   where o.status = 'faturada' and o.data_faturamento >= v_ini and o.data_faturamento < v_fim;

  select coalesce(sum(p.valor_custo * p.quantidade), 0) into v_cmv
    from public.os_pecas p join public.ordens_servico o on o.id = p.os_id
   where o.status = 'faturada' and o.data_faturamento >= v_ini and o.data_faturamento < v_fim;

  select coalesce(sum(nf.valor_iss), 0) into v_iss
    from public.notas_fiscais nf where nf.status = 'emitida' and nf.data_emissao >= v_ini and nf.data_emissao < v_fim;

  begin select custo_hora into v_custo_hora from public.calcular_custo_hora_tecnica(); exception when others then v_custo_hora := 0; end;
  select coalesce(sum(s.tempo_real * coalesce(v_custo_hora, 0)), 0) into v_cmo
    from public.os_servicos s join public.ordens_servico o on o.id = s.os_id
   where o.status = 'faturada' and o.data_faturamento >= v_ini and o.data_faturamento < v_fim;

  v_rb := v_mo + v_pc;
  if v_regime = 'caixa' then
    -- regime de caixa: receita = o que entrou (recebimentos); a "receita bruta" acima vira referência
    select coalesce(sum(m.valor), 0) into v_rb from public.movimentacoes_caixa m
     where m.tipo = 'entrada' and m.data_movimentacao >= v_ini and m.data_movimentacao < v_fim;
    -- no caixa a compra de peças já sai como pagamento: não desconta de novo o custo da peça vendida
    v_desc := 0; v_iss := 0; v_cmv := 0;
  end if;

  -- despesas por categoria (sem as notas de compra de peças para o estoque: elas viram custo quando a peça é vendida)
  with d as (
    select cp.categoria, case when v_regime = 'caixa' then cp.valor_pago else cp.valor_original - coalesce(cp.valor_desconto, 0) + coalesce(cp.valor_juros, 0) + coalesce(cp.valor_multa, 0) end valor
      from public.contas_pagar cp
     where cp.status <> 'cancelado'
       and (v_regime = 'caixa' or not exists (select 1 from public.entrada_notas n where n.conta_pagar_id = cp.id and n.status <> 'cancelada'))
       and case when v_regime = 'caixa' then cp.data_pagamento between p_data_inicio and p_data_fim and cp.valor_pago > 0
                else cp.data_vencimento between p_data_inicio and p_data_fim end
  )
  select coalesce(sum(valor), 0), coalesce(jsonb_object_agg(categoria, total) filter (where categoria is not null), '{}'::jsonb)
    into v_desp, v_cat
    from (select categoria, round(sum(valor), 2) total, sum(valor) valor from d group by categoria) x;

  v_rl := v_rb - (v_desc + v_iss);
  v_lb := v_rl - v_cmv;
  v_ll := v_lb - v_desp;
  return query select round(v_rb, 2), round(v_mo, 2), round(v_pc, 2), round(v_desc, 2), round(v_iss, 2), round(v_desc + v_iss, 2),
    round(v_rl, 2), round(v_cmv, 2), round(v_cmo, 2), round(v_lb, 2),
    case when v_rl > 0 then round(v_lb / v_rl * 100, 2) else 0 end,
    round(v_desp, 2), v_cat, round(v_ll, 2),
    case when v_rl > 0 then round(v_ll / v_rl * 100, 2) else 0 end,
    v_qtd, case when v_qtd > 0 then round((v_mo + v_pc) / v_qtd, 2) else 0 end, v_regime;
end $$;
revoke all on function public.gerar_dre(date, date, text) from public, anon;
grant execute on function public.gerar_dre(date, date, text) to authenticated;
