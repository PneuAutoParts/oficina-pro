-- 044_relatorios_os — FEAT-REL-OS-002 (etapa 5 do PLANO-OS-001, 2026-12-19).
-- Três funções de relatório, somente leitura. SECURITY DEFINER pelo mesmo motivo da 034 (o RLS por linha em
-- milhares de OS/itens estoura o tempo): calculam filiais/papel UMA vez e aplicam a mesma regra da política os_select
-- (filial permitida ou sem filial). Acesso igual à tela de relatórios: super_admin, gerencial, gestor, financeiro.
--
-- relatorio_os_totais   — totais do período para o Relatório de OS (antes a tela somava só as 20 linhas da página)
-- relatorio_os_analise  — análise do período: resumo, mês a mês, tipo de atendimento, serviços, peças, modelos
-- relatorio_oportunidades_servico — veículos com o serviço vencido (feito há mais de N meses e não repetido)

create or replace function public.relatorio_os_totais(p_inicio date, p_fim date, p_status text default null, p_tipo_veiculo text default 'todos')
returns jsonb
language sql stable security definer set search_path = public as $$
  with ctx as (select get_filiais_permitidas() filiais, get_user_role() papel),
  base as (
    select o.* from ordens_servico o cross join ctx left join veiculos v on v.id = o.veiculo_id
     where ctx.papel in ('super_admin', 'gerencial', 'gestor', 'financeiro')
       and (o.filial_id = any (ctx.filiais) or o.filial_id is null)
       and o.data_abertura >= p_inicio and o.data_abertura < p_fim + 1
       and (p_status is null or p_status = 'todos' or o.status = p_status)
       and (coalesce(p_tipo_veiculo, 'todos') = 'todos'
            or (p_tipo_veiculo = 'diesel' and coalesce(v.is_diesel_leve, false))
            or (p_tipo_veiculo = 'leve' and not coalesce(v.is_diesel_leve, false)))
  )
  select jsonb_build_object(
    'os', count(*),
    'faturamento', coalesce(round(sum(total_geral) filter (where status <> 'cancelada'), 2), 0),
    'horas_estimadas', coalesce(round(sum(tempo_total_estimado), 2), 0),
    'horas_reais', coalesce(round(sum(tempo_total_real), 2), 0))
  from base;
$$;

create or replace function public.relatorio_os_analise(p_inicio date, p_fim date)
returns jsonb
language sql stable security definer set search_path = public as $$
  with ctx as (select get_filiais_permitidas() filiais, get_user_role() papel),
  r as materialized (   -- OS do período (sem canceladas), já filtradas pela permissão
    select o.id, o.data_abertura, coalesce(o.total_geral, 0) total_geral, coalesce(o.total_mao_obra, 0) total_mao_obra,
           coalesce(o.total_pecas, 0) total_pecas, nullif(btrim(o.tipo_atendimento), '') tipo_atendimento, o.veiculo_id, o.cliente_id
      from ordens_servico o cross join ctx
     where ctx.papel in ('super_admin', 'gerencial', 'gestor', 'financeiro')
       and (o.filial_id = any (ctx.filiais) or o.filial_id is null)
       and o.status <> 'cancelada'
       and o.data_abertura >= p_inicio and o.data_abertura < p_fim + 1
  )
  select jsonb_build_object(
    'resumo', (select jsonb_build_object(
        'os', count(*), 'faturamento', round(coalesce(sum(total_geral), 0), 2),
        'mao_obra', round(coalesce(sum(total_mao_obra), 0), 2), 'pecas', round(coalesce(sum(total_pecas), 0), 2),
        'ticket_medio', round(coalesce(avg(total_geral), 0), 2),
        'veiculos', count(distinct veiculo_id), 'clientes', count(distinct cliente_id))
      from r),
    'mensal', (select coalesce(jsonb_agg(m order by m->>'mes'), '[]'::jsonb) from (
        select jsonb_build_object('mes', to_char(date_trunc('month', data_abertura at time zone 'America/Sao_Paulo'), 'YYYY-MM'),
               'os', count(*), 'faturamento', round(sum(total_geral), 2),
               'mao_obra', round(sum(total_mao_obra), 2), 'pecas', round(sum(total_pecas), 2),
               'ticket_medio', round(avg(total_geral), 2)) m
          from r group by date_trunc('month', data_abertura at time zone 'America/Sao_Paulo')) x),
    'tipo_atendimento', (select coalesce(jsonb_agg(t order by (t->>'os')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('tipo', coalesce(tipo_atendimento, 'NÃO INFORMADO'), 'os', count(*),
               'total', round(sum(total_geral), 2)) t
          from r group by coalesce(tipo_atendimento, 'NÃO INFORMADO')) x),
    'servicos', (select coalesce(jsonb_agg(sv order by (sv->>'vezes')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('nome', coalesce(c.nome, upper(btrim(s.nome_servico))), 'vezes', count(*),
               'os', count(distinct s.os_id), 'total', round(sum(coalesce(s.subtotal, 0)), 2)) sv
          from os_servicos s join r on r.id = s.os_id left join catalogo_servicos c on c.id = s.servico_id
         where coalesce(s.status, '') <> 'cancelado'
         group by coalesce(c.nome, upper(btrim(s.nome_servico)))
         order by count(*) desc limit 15) x),
    'pecas', (select coalesce(jsonb_agg(p order by (p->>'total')::numeric desc), '[]'::jsonb) from (
        select jsonb_build_object('codigo', pc.codigo, 'nome', coalesce(pc.nome, upper(btrim(op.nome_peca))),
               'quantidade', round(sum(coalesce(op.quantidade, 0)), 2), 'os', count(distinct op.os_id),
               'total', round(sum(coalesce(op.subtotal, 0)), 2)) p
          from os_pecas op join r on r.id = op.os_id left join pecas pc on pc.id = op.peca_id
         group by pc.codigo, coalesce(pc.nome, upper(btrim(op.nome_peca)))
         order by sum(coalesce(op.subtotal, 0)) desc limit 15) x),
    'modelos', (select coalesce(jsonb_agg(md order by (md->>'os')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('modelo', btrim(upper(coalesce(v.marca, '')) || ' ' || upper(split_part(btrim(coalesce(v.modelo, '')), ' ', 1))),
               'os', count(*), 'veiculos', count(distinct r.veiculo_id), 'total', round(sum(r.total_geral), 2)) md
          from r join veiculos v on v.id = r.veiculo_id
         group by btrim(upper(coalesce(v.marca, '')) || ' ' || upper(split_part(btrim(coalesce(v.modelo, '')), ' ', 1)))
         order by count(*) desc limit 10) x)
  );
$$;

create or replace function public.relatorio_oportunidades_servico(p_servico_id uuid, p_meses integer default 6, p_limite integer default 500)
returns table (
  veiculo_id uuid, placa text, veiculo text, cliente_id uuid, cliente text, telefone text,
  ultima_vez timestamptz, km_ultima integer, dias integer, vezes integer, ultima_visita timestamptz
)
language sql stable security definer set search_path = public as $$
  with ctx as (select get_filiais_permitidas() filiais, get_user_role() papel),
  feitas as (   -- cada vez que o serviço foi feito, por veículo
    select o.veiculo_id, o.data_abertura, o.km_entrada
      from os_servicos s join ordens_servico o on o.id = s.os_id cross join ctx
     where ctx.papel in ('super_admin', 'gerencial', 'gestor', 'financeiro')
       and (o.filial_id = any (ctx.filiais) or o.filial_id is null)
       and s.servico_id = p_servico_id and o.status <> 'cancelada' and o.veiculo_id is not null
       and coalesce(s.status, '') <> 'cancelado'
  ),
  ult as (
    select distinct on (f.veiculo_id) f.veiculo_id, f.data_abertura ultima_vez, f.km_entrada,
           count(*) over (partition by f.veiculo_id) vezes
      from feitas f order by f.veiculo_id, f.data_abertura desc
  )
  select u.veiculo_id, v.placa, btrim(concat_ws(' ', v.marca, v.modelo)), c.id, c.nome, coalesce(c.telefone, c.telefone2),
         u.ultima_vez, u.km_entrada, (current_date - (u.ultima_vez at time zone 'America/Sao_Paulo')::date)::int, u.vezes::int,
         (select max(o2.data_abertura) from ordens_servico o2 where o2.veiculo_id = u.veiculo_id and o2.status <> 'cancelada')
    from ult u join veiculos v on v.id = u.veiculo_id left join clientes c on c.id = v.cliente_id
   where u.ultima_vez < now() - make_interval(months => greatest(1, coalesce(p_meses, 6)))
     and coalesce(v.ativo, true)
   order by u.ultima_vez desc
   limit greatest(1, least(coalesce(p_limite, 500), 2000));
$$;

revoke all on function public.relatorio_os_totais(date, date, text, text) from public, anon;
revoke all on function public.relatorio_os_analise(date, date) from public, anon;
revoke all on function public.relatorio_oportunidades_servico(uuid, integer, integer) from public, anon;
grant execute on function public.relatorio_os_totais(date, date, text, text) to authenticated;
grant execute on function public.relatorio_os_analise(date, date) to authenticated;
grant execute on function public.relatorio_oportunidades_servico(uuid, integer, integer) to authenticated;
