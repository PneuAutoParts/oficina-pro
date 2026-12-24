-- FEAT-DASH-001 (2026-12-24) — painel por perfil, configurável por empresa.
-- Catálogo de blocos com o TETO de papéis que podem ver cada um (blocos com valores financeiros: só gestão e
-- financeiro). A empresa escolhe, por papel, quais blocos aparecem e em que ordem (painel_config); sem escolha,
-- vale o padrão. painel_dados() devolve só os blocos pedidos que o papel de quem chama pode ver — esconder na
-- tela não é a única proteção.

-- ---------- catálogo ----------
create or replace function public.painel_catalogo()
returns table (id text, titulo text, grupo text, financeiro boolean, papeis text[], padrao text[])
language sql immutable set search_path = public as $$
  select * from (values
    ('fat_mes',        'Faturamento do mês',              'Resultado',  true,  array['super_admin','gerencial','gestor','financeiro'], array['super_admin','gerencial','gestor']),
    ('lucro',          'Lucro e margem',                  'Resultado',  true,  array['super_admin','gerencial','gestor','financeiro'], array['super_admin','gerencial','gestor']),
    ('mix',            'Serviços × peças',                'Resultado',  true,  array['super_admin','gerencial','gestor','financeiro'], array['super_admin','gerencial','gestor']),
    ('top_servicos',   'Serviços que mais faturam',       'Resultado',  true,  array['super_admin','gerencial','gestor','financeiro'], array['super_admin','gerencial','gestor']),
    ('produtividade',  'Produtividade da equipe',         'Equipe',     true,  array['super_admin','gerencial','gestor'],              array['super_admin','gerencial','gestor']),
    ('caixa',          'Caixa e banco',                   'Financeiro', true,  array['super_admin','gerencial','gestor','financeiro'], array['super_admin','gerencial','gestor','financeiro']),
    ('receber',        'Contas a receber',                'Financeiro', true,  array['super_admin','gerencial','gestor','financeiro'], array['super_admin','gerencial','gestor','financeiro']),
    ('pagar',          'Contas a pagar',                  'Financeiro', true,  array['super_admin','gerencial','gestor','financeiro'], array['super_admin','gerencial','gestor','financeiro']),
    ('fluxo',          'Previsão de caixa (4 semanas)',   'Financeiro', true,  array['super_admin','gerencial','gestor','financeiro'], array['super_admin','gerencial','gestor','financeiro']),
    ('pendencias_fin', 'Pendências do financeiro',        'Financeiro', true,  array['super_admin','gerencial','gestor','financeiro'], array['financeiro']),
    ('os_status',      'OS em andamento por status',      'Operação',   false, array['super_admin','gerencial','gestor','atendente','financeiro'], array['super_admin','gerencial','gestor','atendente']),
    ('os_atrasadas',   'OS atrasadas',                    'Operação',   false, array['super_admin','gerencial','gestor','atendente'], array['super_admin','gerencial','gestor','atendente']),
    ('entregas_hoje',  'Entregas de hoje',                'Operação',   false, array['super_admin','gerencial','gestor','atendente'], array['atendente']),
    ('orcamentos',     'Orçamentos esperando resposta',   'Vendas',     false, array['super_admin','gerencial','gestor','atendente'], array['super_admin','gerencial','gestor','atendente']),
    ('conversao',      'Conversão de orçamentos',         'Vendas',     false, array['super_admin','gerencial','gestor','atendente'], array['super_admin','gerencial','gestor']),
    ('estoque_falta',  'Peças abaixo do mínimo',          'Estoque',    false, array['super_admin','gerencial','gestor','atendente'], array['super_admin','gerencial','gestor','atendente']),
    ('satisfacao',     'Satisfação dos clientes',         'Clientes',   false, array['super_admin','gerencial','gestor','atendente'], array['super_admin','gerencial','gestor','atendente']),
    ('minhas_os',      'Meus serviços',                   'Meu dia',    false, array['super_admin','gerencial','gestor','atendente','mecanico'], array['mecanico']),
    ('minha_comissao', 'Minha comissão do mês',           'Meu dia',    false, array['super_admin','gerencial','gestor','atendente','mecanico','financeiro'], array['mecanico'])
  ) as t(id, titulo, grupo, financeiro, papeis, padrao)
$$;
grant execute on function public.painel_catalogo() to authenticated;

-- ---------- configuração por empresa ----------
create table if not exists public.painel_config (
  filial_id uuid not null references public.filiais(id),
  papel text not null check (papel in ('super_admin','gerencial','gestor','atendente','mecanico','financeiro')),
  blocos text[] not null default '{}',
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users(id),
  primary key (filial_id, papel)
);
create table if not exists public.painel_metas (
  filial_id uuid primary key references public.filiais(id),
  meta_faturamento numeric(14,2) check (meta_faturamento is null or meta_faturamento >= 0),
  updated_at timestamptz not null default now()
);
alter table public.painel_config enable row level security;
alter table public.painel_metas enable row level security;
revoke all on public.painel_config, public.painel_metas from anon, authenticated;
drop policy if exists painel_config_sel on public.painel_config;
create policy painel_config_sel on public.painel_config for select to authenticated using (filial_id = any (public.get_filiais_permitidas()));
drop policy if exists painel_config_esc on public.painel_config;
create policy painel_config_esc on public.painel_config for all to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial']));
drop policy if exists painel_metas_sel on public.painel_metas;
create policy painel_metas_sel on public.painel_metas for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro']));
drop policy if exists painel_metas_esc on public.painel_metas;
create policy painel_metas_esc on public.painel_metas for all to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial']));
grant select, insert, update on public.painel_config, public.painel_metas to authenticated;
drop trigger if exists trg_set_filial_id on public.painel_config;
create trigger trg_set_filial_id before insert on public.painel_config for each row execute function public.set_filial_id_padrao();
drop trigger if exists trg_set_filial_id on public.painel_metas;
create trigger trg_set_filial_id before insert on public.painel_metas for each row execute function public.set_filial_id_padrao();

-- não deixa gravar bloco fora do teto do papel (nem id desconhecido)
create or replace function public.painel_config_validar() returns trigger language plpgsql set search_path = public as $$
declare v text;
begin
  foreach v in array new.blocos loop
    if not exists (select 1 from public.painel_catalogo() c where c.id = v and new.papel = any (c.papeis)) then
      raise exception 'O bloco "%" não pode ser mostrado para o perfil %.', v, new.papel;
    end if;
  end loop;
  new.updated_at := now(); new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists trg_painel_config_validar on public.painel_config;
create trigger trg_painel_config_validar before insert or update on public.painel_config for each row execute function public.painel_config_validar();

-- blocos do usuário logado (configurados ou padrão), já filtrados pelo teto
create or replace function public.painel_meus_blocos() returns text[]
language sql stable security invoker set search_path = public as $$
  with p as (select public.get_user_role() papel, public.get_user_filial() filial),
  cfg as (select pc.blocos from public.painel_config pc, p where pc.filial_id = p.filial and pc.papel = p.papel)
  select coalesce(
    (select array_agg(b order by ord) from cfg, unnest(cfg.blocos) with ordinality u(b, ord), p
      where exists (select 1 from public.painel_catalogo() c where c.id = u.b and p.papel = any (c.papeis))),
    case when exists (select 1 from cfg) then '{}'::text[] else
      (select array_agg(c.id) from public.painel_catalogo() c, p where p.papel = any (c.padrao)) end,
    '{}'::text[])
$$;
grant execute on function public.painel_meus_blocos() to authenticated;

-- ---------- dados ----------
-- security invoker: o RLS de cada tabela continua valendo; além disso, cada bloco só sai se o papel estiver no teto.
create or replace function public.painel_dados(p_blocos text[], p_inicio date, p_fim date)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare
  v_papel text := public.get_user_role();
  v_filial uuid := public.get_user_filial();
  v_fuso text := coalesce(public.fuso_da_filial(public.get_user_filial()), 'America/Sao_Paulo');
  v_hoje date := (now() at time zone coalesce(public.fuso_da_filial(public.get_user_filial()), 'America/Sao_Paulo'))::date;
  v_ini_ant date := (p_inicio - interval '1 month')::date;
  v_fim_ant date := least((p_inicio - interval '1 day')::date, (v_ini_ant + (p_fim - p_inicio))::date);
  v_ok text[];
  r jsonb := '{}'::jsonb;
  d record; da record; v_meu uuid;
begin
  if v_papel is null then raise exception 'sem acesso'; end if;
  select array_agg(c.id) into v_ok from public.painel_catalogo() c where c.id = any (p_blocos) and v_papel = any (c.papeis);
  v_ok := coalesce(v_ok, '{}');
  if p_fim < p_inicio or p_fim - p_inicio > 400 then raise exception 'período inválido'; end if;

  if v_ok && array['fat_mes','lucro','mix'] then
    select * into d from public.gerar_dre(p_inicio, p_fim, 'competencia');
    select * into da from public.gerar_dre(v_ini_ant, v_fim_ant, 'competencia');
    if 'fat_mes' = any (v_ok) then
      r := r || jsonb_build_object('fat_mes', jsonb_build_object(
        'faturamento', d.receita_bruta, 'anterior', da.receita_bruta, 'qtd_os', d.qtd_os, 'qtd_os_anterior', da.qtd_os,
        'ticket', d.ticket_medio, 'ticket_anterior', da.ticket_medio,
        'meta', (select meta_faturamento from public.painel_metas where filial_id = v_filial),
        'periodo_anterior', jsonb_build_array(v_ini_ant, v_fim_ant)));
    end if;
    if 'lucro' = any (v_ok) then
      r := r || jsonb_build_object('lucro', jsonb_build_object(
        'receita_liquida', d.receita_liquida, 'lucro_bruto', d.lucro_bruto, 'margem_bruta', d.margem_bruta,
        'despesas', d.despesas_operacionais, 'lucro_liquido', d.lucro_liquido, 'margem_liquida', d.margem_liquida,
        'lucro_liquido_anterior', da.lucro_liquido));
    end if;
    if 'mix' = any (v_ok) then
      r := r || jsonb_build_object('mix', jsonb_build_object(
        'servicos', d.receita_servicos, 'pecas', d.receita_pecas, 'custo_pecas', d.custo_pecas,
        'margem_pecas', case when d.receita_pecas > 0 then round((d.receita_pecas - d.custo_pecas) / d.receita_pecas * 100, 1) end));
    end if;
  end if;

  if 'top_servicos' = any (v_ok) then
    r := r || jsonb_build_object('top_servicos', coalesce((select jsonb_agg(x order by x.valor desc) from (
      select coalesce(s.nome_servico, 'Serviço') nome, count(*) qtd, round(sum(s.subtotal), 2) valor
        from public.os_servicos s join public.ordens_servico o on o.id = s.os_id
       where o.status = 'faturada' and o.data_faturamento >= p_inicio and o.data_faturamento < p_fim + 1
       group by 1 order by 3 desc limit 8) x), '[]'::jsonb));
  end if;

  if 'produtividade' = any (v_ok) then
    r := r || jsonb_build_object('produtividade', coalesce((select jsonb_agg(x order by x.valor desc) from (
      select c.nome, count(distinct o.id) os, count(*) servicos,
             round(sum(s.subtotal * rs.rateio / 100), 2) valor,
             round(sum(coalesce(s.tempo_estimado, 0) * coalesce(s.quantidade, 1) * rs.rateio / 100), 1) horas_vendidas
        from public.os_responsaveis rs
        join public.colaboradores c on c.id = rs.colaborador_id
        join public.os_servicos s on s.id = rs.item_id
        join public.ordens_servico o on o.id = rs.os_id
       where rs.item_tipo = 'servico' and rs.papel = 'mecanico'
         and o.status in ('concluida', 'faturada') and coalesce(o.data_faturamento, o.data_conclusao) >= p_inicio
         and coalesce(o.data_faturamento, o.data_conclusao) < p_fim + 1
       group by c.nome) x), '[]'::jsonb));
  end if;

  if 'caixa' = any (v_ok) then
    r := r || jsonb_build_object('caixa', (select jsonb_build_object(
      'caixa', coalesce(sum(case when origem = 'caixa' then case tipo when 'entrada' then valor else -valor end end), 0),
      'banco', coalesce(sum(case when origem in ('banco', 'pix', 'cartao') then case tipo when 'entrada' then valor else -valor end end), 0),
      'total', coalesce(sum(case tipo when 'entrada' then valor else -valor end), 0),
      'entradas_hoje', coalesce(sum(valor) filter (where tipo = 'entrada' and (data_movimentacao at time zone v_fuso)::date = v_hoje), 0),
      'saidas_hoje', coalesce(sum(valor) filter (where tipo = 'saida' and (data_movimentacao at time zone v_fuso)::date = v_hoje), 0))
      from public.movimentacoes_caixa));
  end if;

  if 'receber' = any (v_ok) then
    r := r || jsonb_build_object('receber', (select jsonb_build_object(
      'vencido', coalesce(sum(valor_saldo) filter (where data_vencimento < v_hoje), 0), 'qtd_vencido', count(*) filter (where data_vencimento < v_hoje),
      'hoje', coalesce(sum(valor_saldo) filter (where data_vencimento = v_hoje), 0), 'qtd_hoje', count(*) filter (where data_vencimento = v_hoje),
      'semana', coalesce(sum(valor_saldo) filter (where data_vencimento > v_hoje and data_vencimento <= v_hoje + 7), 0),
      'total', coalesce(sum(valor_saldo), 0), 'qtd', count(*))
      from public.contas_receber where status in ('pendente', 'parcial', 'vencido') and coalesce(valor_saldo, 0) > 0));
  end if;

  if 'pagar' = any (v_ok) then
    r := r || jsonb_build_object('pagar', (select jsonb_build_object(
      'vencido', coalesce(sum(valor_saldo) filter (where data_vencimento < v_hoje), 0), 'qtd_vencido', count(*) filter (where data_vencimento < v_hoje),
      'hoje', coalesce(sum(valor_saldo) filter (where data_vencimento = v_hoje), 0), 'qtd_hoje', count(*) filter (where data_vencimento = v_hoje),
      'semana', coalesce(sum(valor_saldo) filter (where data_vencimento > v_hoje and data_vencimento <= v_hoje + 7), 0),
      'total', coalesce(sum(valor_saldo), 0), 'qtd', count(*))
      from public.contas_pagar where status in ('pendente', 'parcial', 'vencido') and coalesce(valor_saldo, 0) > 0));
  end if;

  if 'fluxo' = any (v_ok) then
    r := r || jsonb_build_object('fluxo', coalesce((select jsonb_agg(to_jsonb(f) order by f.semana_inicio) from public.financeiro_fluxo_previsto(4) f), '[]'::jsonb));
  end if;

  if 'pendencias_fin' = any (v_ok) then
    r := r || jsonb_build_object('pendencias_fin', jsonb_build_object(
      'caixa_ontem_aberto', exists (select 1 from public.movimentacoes_caixa m where (m.data_movimentacao at time zone v_fuso)::date = v_hoje - 1)
                            and not exists (select 1 from public.fechamento_caixa f where f.data_fechamento = v_hoje - 1 and f.status = 'fechado'),
      'dias_sem_fechar', (select count(distinct (m.data_movimentacao at time zone v_fuso)::date) from public.movimentacoes_caixa m
                           where (m.data_movimentacao at time zone v_fuso)::date between v_hoje - 30 and v_hoje - 1
                             and not exists (select 1 from public.fechamento_caixa f where f.data_fechamento = (m.data_movimentacao at time zone v_fuso)::date and f.status = 'fechado')),
      'extrato_pendente', (select count(*) from public.extrato_lancamentos where status = 'pendente'),
      'os_sem_faturar', (select count(*) from public.ordens_servico where status = 'concluida'),
      'os_sem_faturar_valor', (select coalesce(sum(total_geral), 0) from public.ordens_servico where status = 'concluida')));
  end if;

  if 'os_status' = any (v_ok) then
    r := r || jsonb_build_object('os_status', coalesce((select jsonb_agg(x order by x.ordem) from (
      select coalesce(sc.nome, initcap(replace(o.status, '_', ' '))) nome, coalesce(sc.cor, '') cor, min(coalesce(sc.ordem, 999)) ordem, count(*) qtd
        from public.ordens_servico o
        left join lateral (select c.nome, c.cor, c.ordem from public.os_status_config c
                            where c.id = o.status_config_id or (o.status_config_id is null and c.tipo = 'os' and c.fase = o.status and c.ativo)
                            order by coalesce(c.id = o.status_config_id, false) desc, c.padrao desc nulls last, c.ordem limit 1) sc on true
       where o.status not in ('faturada', 'cancelada')
       group by 1, 2) x), '[]'::jsonb));
  end if;

  if 'os_atrasadas' = any (v_ok) then
    r := r || jsonb_build_object('os_atrasadas', coalesce((select jsonb_agg(x order by x.data_prevista) from (
      select o.id, o.numero, o.data_prevista, o.status, cl.nome cliente, v.placa,
             (v_hoje - (o.data_prevista at time zone v_fuso)::date) dias
        from public.ordens_servico o left join public.clientes cl on cl.id = o.cliente_id left join public.veiculos v on v.id = o.veiculo_id
       where o.status not in ('concluida', 'faturada', 'cancelada') and o.data_prevista is not null
         and (o.data_prevista at time zone v_fuso)::date < v_hoje
       order by o.data_prevista limit 10) x), '[]'::jsonb));
  end if;

  if 'entregas_hoje' = any (v_ok) then
    r := r || jsonb_build_object('entregas_hoje', coalesce((select jsonb_agg(x order by x.data_prevista) from (
      select o.id, o.numero, o.data_prevista, o.status, cl.nome cliente, v.placa
        from public.ordens_servico o left join public.clientes cl on cl.id = o.cliente_id left join public.veiculos v on v.id = o.veiculo_id
       where o.status not in ('faturada', 'cancelada') and (o.data_prevista at time zone v_fuso)::date = v_hoje
       order by o.data_prevista limit 15) x), '[]'::jsonb));
  end if;

  if 'orcamentos' = any (v_ok) then
    r := r || jsonb_build_object('orcamentos', jsonb_build_object(
      'lista', coalesce((select jsonb_agg(x order by x.data_validade nulls last) from (
        select o.id, o.numero, o.status, o.total_geral, o.data_validade, cl.nome cliente,
               (o.data_validade - v_hoje) dias_validade, (v_hoje - (coalesce(o.enviado_em, o.created_at) at time zone v_fuso)::date) dias_parado
          from public.orcamentos o left join public.clientes cl on cl.id = o.cliente_id
         where o.status in ('rascunho', 'enviado') order by o.data_validade nulls last limit 10) x), '[]'::jsonb),
      'qtd', (select count(*) from public.orcamentos where status in ('rascunho', 'enviado')),
      'valor', (select coalesce(sum(total_geral), 0) from public.orcamentos where status in ('rascunho', 'enviado'))));
  end if;

  if 'conversao' = any (v_ok) then
    r := r || jsonb_build_object('conversao', (select jsonb_build_object(
      'criados', count(*), 'aprovados', count(*) filter (where status in ('aprovado', 'convertido') or os_id is not null),
      'recusados', count(*) filter (where status in ('recusado', 'reprovado', 'expirado')),
      'abertos', count(*) filter (where status in ('rascunho', 'enviado')))
      from public.orcamentos where created_at >= p_inicio and created_at < p_fim + 1));
  end if;

  if 'estoque_falta' = any (v_ok) then
    r := r || jsonb_build_object('estoque_falta', jsonb_build_object(
      'qtd', (select count(*) from public.pecas where ativo and coalesce(quantidade_minima, 0) > 0 and coalesce(quantidade_estoque, 0) <= quantidade_minima),
      'zeradas', (select count(*) from public.pecas where ativo and coalesce(quantidade_minima, 0) > 0 and coalesce(quantidade_estoque, 0) <= 0),
      'lista', coalesce((select jsonb_agg(x) from (
        select id, codigo, nome, quantidade_estoque, quantidade_minima from public.pecas
         where ativo and coalesce(quantidade_minima, 0) > 0 and coalesce(quantidade_estoque, 0) <= quantidade_minima
         order by (coalesce(quantidade_estoque, 0) - quantidade_minima), nome limit 8) x), '[]'::jsonb)));
  end if;

  if 'satisfacao' = any (v_ok) then
    r := r || jsonb_build_object('satisfacao', (select jsonb_build_object(
      'respostas', count(*),
      'nps', case when count(*) > 0 then round((count(*) filter (where nps >= 9) - count(*) filter (where nps <= 6)) * 100.0 / count(*)) end,
      'detratores_sem_tratar', count(*) filter (where nps <= 6 and tratamento is null))
      from public.pesquisas_satisfacao where respondida_em >= v_hoje - 90 and nps is not null));
  end if;

  if v_ok && array['minhas_os', 'minha_comissao'] then
    select c.id into v_meu from public.colaboradores c where c.user_id = auth.uid() and c.ativo and c.deleted_at is null limit 1;
    if 'minhas_os' = any (v_ok) then
      r := r || jsonb_build_object('minhas_os', jsonb_build_object('vinculado', v_meu is not null, 'lista', coalesce((select jsonb_agg(x order by x.data_prevista nulls last) from (
        select distinct on (s.id) s.id servico_id, s.nome_servico, coalesce(s.status, 'pendente') status_servico, o.id os_id, o.numero, o.data_prevista, v.placa,
               concat_ws(' ', v.marca, v.modelo) veiculo
          from public.os_servicos s join public.ordens_servico o on o.id = s.os_id left join public.veiculos v on v.id = o.veiculo_id
         where o.status not in ('concluida', 'faturada', 'cancelada') and coalesce(s.status, 'pendente') not in ('concluido', 'cancelado')
           and (s.mecanico_timer_id = auth.uid() or o.mecanico_id = auth.uid()
                or (v_meu is not null and exists (select 1 from public.os_responsaveis rs where rs.colaborador_id = v_meu and rs.os_id = o.id
                     and ((rs.item_tipo = 'servico' and rs.item_id = s.id) or rs.item_tipo = 'os'))))
         limit 20) x), '[]'::jsonb)));
    end if;
    if 'minha_comissao' = any (v_ok) then
      r := r || jsonb_build_object('minha_comissao', case when v_meu is null or not exists (select 1 from public.comissao_regras where ativo) then jsonb_build_object('ativa', false)
        else (select jsonb_build_object('ativa', true, 'valor', coalesce(sum(valor), 0), 'itens', count(*),
                     'pago', coalesce(sum(valor) filter (where status = 'paga'), 0))
                from public.comissoes where colaborador_id = v_meu and status <> 'estornada' and estorno_de is null and competencia >= date_trunc('month', p_inicio)::date and competencia <= p_fim) end);
    end if;
  end if;

  return r || jsonb_build_object('_blocos', to_jsonb(v_ok), '_hoje', v_hoje);
end $$;
revoke all on function public.painel_dados(text[], date, date) from public, anon;
grant execute on function public.painel_dados(text[], date, date) to authenticated;
