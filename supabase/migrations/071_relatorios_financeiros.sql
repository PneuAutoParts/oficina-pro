-- F7 (ANL-FIN-001, 2026-12-24) — relatórios financeiros na MESMA base do DRE (068) e fluxo de caixa previsto.
-- Antes o relatório financeiro olhava só contas pagas/recebidas (mostrava R$ 0 enquanto o DRE mostrava o faturamento).
-- security invoker: RLS de quem consulta (cada empresa vê o seu).

-- evolução mês a mês: competência (faturado, custo das peças, despesas, resultado) e caixa (recebido, pago)
create or replace function public.financeiro_mensal(p_de date, p_ate date)
returns table (mes date, qtd_os int, faturado numeric, descontos numeric, custo_pecas numeric, despesas numeric, resultado numeric, recebido numeric, pago numeric)
language sql stable security invoker set search_path = public as $$
  with cfg as (select public.fuso_da_filial(public.get_user_filial()) fuso),
  meses as (select generate_series(date_trunc('month', p_de)::date, date_trunc('month', p_ate)::date, interval '1 month')::date mes),
  os as (
    select date_trunc('month', o.data_faturamento at time zone (select fuso from cfg))::date mes, count(*) qtd,
           sum(case when coalesce(o.total_mao_obra, 0) + coalesce(o.total_pecas, 0) > 0 then coalesce(o.total_mao_obra, 0) + coalesce(o.total_pecas, 0)
                    else coalesce(o.total_geral, 0) + coalesce(o.desconto, 0) end) bruto,
           sum(coalesce(o.desconto, 0)) descontos
      from public.ordens_servico o
     where o.status = 'faturada' and o.data_faturamento >= (p_de::timestamp at time zone (select fuso from cfg))
       and o.data_faturamento < ((p_ate + 1)::timestamp at time zone (select fuso from cfg))
     group by 1),
  cmv as (
    select date_trunc('month', o.data_faturamento at time zone (select fuso from cfg))::date mes, sum(p.valor_custo * p.quantidade) v
      from public.os_pecas p join public.ordens_servico o on o.id = p.os_id
     where o.status = 'faturada' and o.data_faturamento >= (p_de::timestamp at time zone (select fuso from cfg))
       and o.data_faturamento < ((p_ate + 1)::timestamp at time zone (select fuso from cfg))
     group by 1),
  desp as (
    select date_trunc('month', cp.data_vencimento)::date mes, sum(cp.valor_original - coalesce(cp.valor_desconto, 0) + coalesce(cp.valor_juros, 0) + coalesce(cp.valor_multa, 0)) v
      from public.contas_pagar cp
     where cp.status <> 'cancelado' and cp.data_vencimento between p_de and p_ate
       and not exists (select 1 from public.entrada_notas n where n.conta_pagar_id = cp.id and n.status <> 'cancelada')
     group by 1),
  mov as (
    select date_trunc('month', m.data_movimentacao at time zone (select fuso from cfg))::date mes,
           sum(case when m.tipo = 'entrada' then m.valor else 0 end) ent, sum(case when m.tipo = 'saida' then m.valor else 0 end) sai
      from public.movimentacoes_caixa m
     where m.data_movimentacao >= (p_de::timestamp at time zone (select fuso from cfg)) and m.data_movimentacao < ((p_ate + 1)::timestamp at time zone (select fuso from cfg))
     group by 1)
  select ms.mes, coalesce(os.qtd, 0)::int, round(coalesce(os.bruto, 0), 2), round(coalesce(os.descontos, 0), 2), round(coalesce(cmv.v, 0), 2), round(coalesce(desp.v, 0), 2),
         round(coalesce(os.bruto, 0) - coalesce(os.descontos, 0) - coalesce(cmv.v, 0) - coalesce(desp.v, 0), 2), round(coalesce(mov.ent, 0), 2), round(coalesce(mov.sai, 0), 2)
    from meses ms left join os using (mes) left join cmv using (mes) left join desp using (mes) left join mov using (mes)
   order by ms.mes
$$;
revoke all on function public.financeiro_mensal(date, date) from public, anon;
grant execute on function public.financeiro_mensal(date, date) to authenticated;

-- fluxo de caixa previsto: saldo de hoje (todas as contas) + a receber − a pagar, semana a semana
create or replace function public.financeiro_fluxo_previsto(p_semanas int default 12)
returns table (semana_inicio date, semana_fim date, a_receber numeric, a_pagar numeric, saldo_projetado numeric, atrasado boolean)
language plpgsql stable security invoker set search_path = public as $$
declare
  v_hoje date := (now() at time zone public.fuso_da_filial(public.get_user_filial()))::date;
  v_ini date := v_hoje - ((extract(isodow from v_hoje)::int) - 1);
  v_saldo numeric; v_rec numeric; v_pag numeric; i int;
begin
  select coalesce(sum(case when tipo = 'entrada' then valor when tipo = 'saida' then -valor else 0 end), 0) into v_saldo from public.movimentacoes_caixa;
  -- atrasados (vencidos antes desta semana e ainda em aberto)
  select coalesce(sum(valor_saldo), 0) into v_rec from public.contas_receber where status not in ('pago', 'cancelado') and data_vencimento < v_ini;
  select coalesce(sum(valor_saldo), 0) into v_pag from public.contas_pagar where status not in ('pago', 'cancelado') and data_vencimento < v_ini;
  v_saldo := v_saldo + v_rec - v_pag;
  return query select null::date, (v_ini - 1)::date, round(v_rec, 2), round(v_pag, 2), round(v_saldo, 2), true;
  for i in 0 .. greatest(1, least(coalesce(p_semanas, 12), 52)) - 1 loop
    select coalesce(sum(valor_saldo), 0) into v_rec from public.contas_receber
     where status not in ('pago', 'cancelado') and data_vencimento between v_ini + i * 7 and v_ini + i * 7 + 6;
    select coalesce(sum(valor_saldo), 0) into v_pag from public.contas_pagar
     where status not in ('pago', 'cancelado') and data_vencimento between v_ini + i * 7 and v_ini + i * 7 + 6;
    v_saldo := v_saldo + v_rec - v_pag;
    return query select (v_ini + i * 7)::date, (v_ini + i * 7 + 6)::date, round(v_rec, 2), round(v_pag, 2), round(v_saldo, 2), false;
  end loop;
end $$;
revoke all on function public.financeiro_fluxo_previsto(int) from public, anon;
grant execute on function public.financeiro_fluxo_previsto(int) to authenticated;
