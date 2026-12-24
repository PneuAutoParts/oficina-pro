-- Regra do dono (2026-12-24): "Os dados que temos são referência; o sistema tem que estar preparado para outras empresas
-- e configurações individuais — vale para a formatação das mensagens e qualquer outra utilização de dados."
-- 1) fuso horário por empresa (nulo = America/Sao_Paulo) — usado nas métricas por dia/mês do CRM e da pesquisa
-- 2) saudação das mensagens configurável por empresa (marketing_config.pesquisa.saudacao)
-- Aditiva: 1 coluna anulável; funções novas/recriadas com o mesmo resultado quando não há configuração.

alter table public.config_oficina add column if not exists fuso_horario text;
do $$ begin
  alter table public.config_oficina add constraint config_oficina_fuso_chk
    check (fuso_horario is null or fuso_horario ~ '^[A-Za-z_]+(/[A-Za-z_+-]+){1,2}$');
exception when duplicate_object then null; end $$;

-- fuso da empresa; nome inválido (não existe no Postgres) cai no padrão
create or replace function public.fuso_da_filial(p_filial uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select c.fuso_horario from public.config_oficina c
                    where c.filial_id = p_filial and c.fuso_horario in (select name from pg_timezone_names) limit 1),
                  'America/Sao_Paulo')
$$;
grant execute on function public.fuso_da_filial(uuid) to authenticated;

-- saudação: modo 'primeiro_nome' | 'nome_completo' | 'sem_nome'; iniciais maiúsculas; detectar empresa pelo sufixo do nome
create or replace function public.nome_saudacao(p_nome text, p_tipo text, p_modo text, p_iniciais boolean, p_detectar boolean) returns text
language sql immutable parallel safe set search_path = public as $$
  with b as (
    select trim(coalesce(p_nome, '')) n,
           (p_tipo = 'juridica' or (coalesce(p_detectar, true) and trim(coalesce(p_nome, '')) ~* '\s(LTDA|ME|EIRELI|EPP|S/?A|MEI)\.?$')) empresa
  ), s as (
    select case
      when n = '' or p_modo = 'sem_nome' then ''
      when empresa then trim(regexp_replace(n, '\s+(LTDA|ME|EIRELI|EPP|S/?A|MEI)\.?$', '', 'i'))
      when p_modo = 'nome_completo' then n
      else split_part(n, ' ', 1) end v from b
  )
  select case when coalesce(p_iniciais, true) then initcap(v) else v end from s
$$;
-- versão antiga (2 argumentos) mantém o comportamento padrão
create or replace function public.nome_saudacao(p_nome text, p_tipo text) returns text
language sql immutable parallel safe set search_path = public as $$
  select public.nome_saudacao(p_nome, p_tipo, 'primeiro_nome', true, true)
$$;

create or replace function public.marketing_pesquisa_cfg(p_filial uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ativa', coalesce((c.marketing_config #>> '{pesquisa,ativa}')::boolean, true),
    'intervalo_dias', least(365, greatest(0, coalesce((c.marketing_config #>> '{pesquisa,intervalo_dias}')::int, 60))),
    'perguntar_ces', coalesce((c.marketing_config #>> '{pesquisa,perguntar_ces}')::boolean, true),
    'perguntar_aspectos', coalesce((c.marketing_config #>> '{pesquisa,perguntar_aspectos}')::boolean, true),
    'link_google', nullif(c.marketing_config #>> '{links,google}', ''),
    'link_site', nullif(c.marketing_config #>> '{links,site}', ''),
    'saudacao_modo', case when c.marketing_config #>> '{pesquisa,saudacao,modo}' in ('primeiro_nome', 'nome_completo', 'sem_nome')
                          then c.marketing_config #>> '{pesquisa,saudacao,modo}' else 'primeiro_nome' end,
    'saudacao_iniciais', coalesce((c.marketing_config #>> '{pesquisa,saudacao,iniciais}')::boolean, true),
    'saudacao_detectar_empresa', coalesce((c.marketing_config #>> '{pesquisa,saudacao,detectar_empresa}')::boolean, true))
  from public.config_oficina c where c.filial_id = p_filial limit 1
$$;
revoke all on function public.marketing_pesquisa_cfg(uuid) from public, anon, authenticated;

create or replace function public.pesquisa_publica_obter(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r record; v_cfg jsonb; v_ini boolean;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('erro', 'link inválido'); end if;
  select p.*, os.numero, c.nome as cliente_nome, c.tipo_pessoa, v.placa, v.marca, v.modelo, cfg.nome_oficina, cfg.logo_url
    into r
    from public.pesquisas_satisfacao p
    join public.ordens_servico os on os.id = p.os_id
    left join public.clientes c on c.id = p.cliente_id
    left join public.veiculos v on v.id = os.veiculo_id
    left join public.config_oficina cfg on cfg.filial_id = p.filial_id
   where p.token = p_token;
  if not found or r.status = 'descartada' then return jsonb_build_object('erro', 'link inválido'); end if;
  v_cfg := public.marketing_pesquisa_cfg(r.filial_id);
  v_ini := coalesce((v_cfg ->> 'saudacao_iniciais')::boolean, true);
  return jsonb_build_object(
    'oficina', coalesce(r.nome_oficina, 'Oficina'), 'logo', r.logo_url,
    'primeiro_nome', public.nome_saudacao(r.cliente_nome, r.tipo_pessoa, v_cfg ->> 'saudacao_modo', v_ini, coalesce((v_cfg ->> 'saudacao_detectar_empresa')::boolean, true)),
    'veiculo', nullif(trim(concat_ws(' ', case when v_ini then initcap(r.marca) else r.marca end, case when v_ini then initcap(r.modelo) else r.modelo end)), ''),
    'placa', r.placa, 'os', r.numero,
    'respondida', r.status = 'respondida', 'expirada', r.status <> 'respondida' and r.expira_em < now(),
    'perguntar_ces', coalesce((v_cfg ->> 'perguntar_ces')::boolean, true),
    'perguntar_aspectos', coalesce((v_cfg ->> 'perguntar_aspectos')::boolean, true),
    'link_google', v_cfg ->> 'link_google', 'link_site', v_cfg ->> 'link_site');
end $$;

-- métricas do CRM: dia contado no fuso da empresa
create or replace function public.whatsapp_metricas_origem(p_inicio date, p_fim date)
returns table (origem text, origem_id uuid, origem_nome text, contatos bigint, novos bigint, viraram_cliente bigint, com_os bigint,
               resposta_media_min numeric)
language sql stable security invoker set search_path = public as $$
  with f as (select public.fuso_da_filial((public.get_filiais_permitidas())[1]) tz)
  select c.origem, c.origem_id,
         coalesce(o.nome, case c.origem when 'anuncio' then 'Anúncio (Meta)' when 'cliente_base' then 'Cliente da base'
           when 'indicacao' then 'Indicação' when 'outro' then 'Outro' else 'Não identificado' end),
         count(*), count(*) filter (where not c.ja_era_cliente),
         count(*) filter (where not c.ja_era_cliente and c.cliente_id is not null),
         count(*) filter (where c.cliente_id is not null and exists (
           select 1 from public.ordens_servico os where os.cliente_id = c.cliente_id and os.created_at >= c.primeiro_contato_em)),
         round(avg(extract(epoch from (c.primeira_resposta_em - c.primeiro_contato_em)) / 60) filter (where c.primeira_resposta_em is not null), 1)
    from public.whatsapp_contatos c
    cross join f
    left join public.whatsapp_origens o on o.id = c.origem_id
   where c.primeiro_contato_em >= (p_inicio::timestamp at time zone f.tz)
     and c.primeiro_contato_em < ((p_fim + 1)::timestamp at time zone f.tz)
   group by 1, 2, 3
$$;

-- métricas da pesquisa: mês e período no fuso da empresa
create or replace function public.pesquisa_metricas(p_inicio date, p_fim date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_fil uuid[] := public.get_filiais_permitidas(); v_tz text; v_ini timestamptz; v_fim timestamptz; v jsonb;
begin
  if public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor', 'atendente']) then raise exception 'sem permissão'; end if;
  v_tz := public.fuso_da_filial(v_fil[1]);
  v_ini := p_inicio::timestamp at time zone v_tz;
  v_fim := (p_fim + 1)::timestamp at time zone v_tz;
  with base as materialized (
    select p.*, os.mecanico_id
      from public.pesquisas_satisfacao p join public.ordens_servico os on os.id = p.os_id
     where p.filial_id = any (v_fil) and p.status <> 'descartada'
       and coalesce(p.enviada_em, p.respondida_em, p.created_at) >= v_ini and coalesce(p.enviada_em, p.respondida_em, p.created_at) < v_fim
  ), resp as (select * from base where status = 'respondida')
  select jsonb_build_object(
    'pendentes', (select count(*) from base where status = 'pendente'),
    'enviadas', (select count(*) from base where status in ('enviada', 'respondida')),
    'respondidas', (select count(*) from resp),
    'promotores', (select count(*) from resp where nps >= 9),
    'neutros', (select count(*) from resp where nps between 7 and 8),
    'detratores', (select count(*) from resp where nps <= 6),
    'ces_respostas', (select count(ces) from resp),
    'ces_medio', (select round(avg(ces), 2) from resp),
    'ces_facil', (select count(*) from resp where ces >= 4),
    'ces_dificil', (select count(*) from resp where ces <= 2),
    'aspectos', jsonb_build_object(
      'atendimento', (select round(avg(nota_atendimento), 2) from resp), 'prazo', (select round(avg(nota_prazo), 2) from resp),
      'preco', (select round(avg(nota_preco), 2) from resp), 'qualidade', (select round(avg(nota_qualidade), 2) from resp)),
    'cliques_google', (select count(*) from resp where clicou_google_em is not null),
    'cliques_site', (select count(*) from resp where clicou_site_em is not null),
    'tratamento', jsonb_build_object(
      'aberto', (select count(*) from resp where tratamento = 'aberto'), 'contatado', (select count(*) from resp where tratamento = 'contatado'),
      'resolvido', (select count(*) from resp where tratamento = 'resolvido')),
    'por_mes', coalesce((select jsonb_agg(m order by m ->> 'mes') from (
        select jsonb_build_object('mes', to_char(respondida_em at time zone v_tz, 'YYYY-MM'), 'respostas', count(*),
          'nps', round(100.0 * (count(*) filter (where nps >= 9) - count(*) filter (where nps <= 6)) / count(*)),
          'ces', round(avg(ces), 2)) m
        from resp group by to_char(respondida_em at time zone v_tz, 'YYYY-MM')) x), '[]'::jsonb),
    'por_mecanico', coalesce((select jsonb_agg(m order by (m ->> 'respostas')::int desc) from (
        select jsonb_build_object('nome', coalesce(u.raw_user_meta_data ->> 'nome', u.raw_user_meta_data ->> 'full_name', u.email, 'Sem mecânico na OS'),
          'respostas', count(*), 'nps', round(100.0 * (count(*) filter (where r.nps >= 9) - count(*) filter (where r.nps <= 6)) / count(*)),
          'ces', round(avg(r.ces), 2)) m
        from resp r left join auth.users u on u.id = r.mecanico_id group by u.id, u.raw_user_meta_data, u.email) x), '[]'::jsonb),
    'por_servico', coalesce((select jsonb_agg(m order by (m ->> 'respostas')::int desc) from (
        select jsonb_build_object('servico', s.nome_servico, 'respostas', count(distinct r.id),
          'nps', round(100.0 * (count(distinct r.id) filter (where r.nps >= 9) - count(distinct r.id) filter (where r.nps <= 6)) / count(distinct r.id))) m
        from resp r join public.os_servicos s on s.os_id = r.os_id group by s.nome_servico order by count(distinct r.id) desc limit 10) x), '[]'::jsonb)
  ) into v;
  return v;
end $$;
