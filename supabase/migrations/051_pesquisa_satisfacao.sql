-- FEAT-MKT-001 — pesquisa de satisfação pós-serviço: NPS (0–10) + CES (1–5) + notas por aspecto (1–5), comentário,
-- links opcionais (Google / site) e métricas. Aditiva: 1 coluna anulável em config_oficina, tabela nova, gatilho, funções.
-- Envio: um por vez (wa.me) agora; automático pelo WAHA quando houver VPS (FEAT-CRM-001).

-- 1) configuração de marketing por empresa/filial (links, pesquisa, mensagem) — nulo = padrão do app
alter table public.config_oficina add column if not exists marketing_config jsonb;
do $$ begin
  alter table public.config_oficina add constraint config_oficina_marketing_config_chk
    check (marketing_config is null or (jsonb_typeof(marketing_config) = 'object' and pg_column_size(marketing_config) <= 10000));
exception when duplicate_object then null; end $$;

-- 2) uma pesquisa por OS
create table if not exists public.pesquisas_satisfacao (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  os_id uuid not null references public.ordens_servico(id),
  cliente_id uuid references public.clientes(id),
  -- chave do link público (2 UUID v4 = 244 bits aleatórios)
  token text not null default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  status text not null default 'pendente' check (status in ('pendente', 'enviada', 'respondida', 'descartada')),
  origem text not null default 'automatica' check (origem in ('automatica', 'manual')),
  enviada_em timestamptz,
  enviada_por uuid,
  expira_em timestamptz not null default (now() + interval '30 days'),
  respondida_em timestamptz,
  nps smallint check (nps between 0 and 10),
  ces smallint check (ces between 1 and 5),
  nota_atendimento smallint check (nota_atendimento between 1 and 5),
  nota_prazo smallint check (nota_prazo between 1 and 5),
  nota_preco smallint check (nota_preco between 1 and 5),
  nota_qualidade smallint check (nota_qualidade between 1 and 5),
  comentario text check (comentario is null or length(comentario) <= 1000),
  clicou_google_em timestamptz,
  clicou_site_em timestamptz,
  -- detratores (NPS 0–6) ou esforço alto (CES 1–2) abrem tratamento para a gerência
  tratamento text check (tratamento is null or tratamento in ('aberto', 'contatado', 'resolvido')),
  tratamento_obs text check (tratamento_obs is null or length(tratamento_obs) <= 1000),
  tratado_por uuid,
  tratado_em timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists pesquisas_satisfacao_os_uk on public.pesquisas_satisfacao (os_id);
create unique index if not exists pesquisas_satisfacao_token_uk on public.pesquisas_satisfacao (token);
create index if not exists pesquisas_satisfacao_filial_idx on public.pesquisas_satisfacao (filial_id, status, created_at desc);
create index if not exists pesquisas_satisfacao_cliente_idx on public.pesquisas_satisfacao (cliente_id, created_at desc);

-- 3) configuração lida pelo banco (mesmos padrões do app em src/lib/marketing.ts)
create or replace function public.marketing_pesquisa_cfg(p_filial uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ativa', coalesce((c.marketing_config #>> '{pesquisa,ativa}')::boolean, true),
    'intervalo_dias', least(365, greatest(0, coalesce((c.marketing_config #>> '{pesquisa,intervalo_dias}')::int, 60))),
    'perguntar_ces', coalesce((c.marketing_config #>> '{pesquisa,perguntar_ces}')::boolean, true),
    'perguntar_aspectos', coalesce((c.marketing_config #>> '{pesquisa,perguntar_aspectos}')::boolean, true),
    'link_google', nullif(c.marketing_config #>> '{links,google}', ''),
    'link_site', nullif(c.marketing_config #>> '{links,site}', ''))
  from public.config_oficina c where c.filial_id = p_filial limit 1
$$;
revoke all on function public.marketing_pesquisa_cfg(uuid) from public, anon, authenticated;

-- 4) gatilho: OS concluída ou faturada (criada no sistema, com cliente) entra na fila de pesquisas;
--    não repete para o mesmo cliente dentro do intervalo configurado; pesquisa desligada = não cria
create or replace function public.pesquisa_criar_na_conclusao() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_cfg jsonb;
begin
  if new.status not in ('concluida', 'faturada') or old.status in ('concluida', 'faturada') then return new; end if;
  if new.cliente_id is null or coalesce(new.origem, '') = 'historico' then return new; end if;
  if exists (select 1 from public.pesquisas_satisfacao where os_id = new.id) then return new; end if;
  v_cfg := public.marketing_pesquisa_cfg(new.filial_id);
  if v_cfg is null or not (v_cfg ->> 'ativa')::boolean then return new; end if;
  if exists (select 1 from public.pesquisas_satisfacao p
              where p.cliente_id = new.cliente_id and p.status <> 'descartada'
                and p.created_at > now() - make_interval(days => (v_cfg ->> 'intervalo_dias')::int)) then
    return new;
  end if;
  insert into public.pesquisas_satisfacao (filial_id, os_id, cliente_id, origem) values (new.filial_id, new.id, new.cliente_id, 'automatica');
  return new;
end $$;
drop trigger if exists trg_pesquisa_na_conclusao on public.ordens_servico;
create trigger trg_pesquisa_na_conclusao after update of status on public.ordens_servico
  for each row execute function public.pesquisa_criar_na_conclusao();

-- 5) RLS: quem atende vê e envia; ninguém altera as respostas do cliente pela tela; sem DELETE
alter table public.pesquisas_satisfacao enable row level security;
drop policy if exists pesquisas_select on public.pesquisas_satisfacao;
create policy pesquisas_select on public.pesquisas_satisfacao for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente']));
drop policy if exists pesquisas_insert on public.pesquisas_satisfacao;
create policy pesquisas_insert on public.pesquisas_satisfacao for insert to authenticated
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente'])
              and exists (select 1 from public.ordens_servico os where os.id = pesquisas_satisfacao.os_id and os.filial_id = pesquisas_satisfacao.filial_id));
drop policy if exists pesquisas_update on public.pesquisas_satisfacao;
create policy pesquisas_update on public.pesquisas_satisfacao for update to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente']));
revoke all on public.pesquisas_satisfacao from anon;
revoke insert, update, delete, truncate, references, trigger on public.pesquisas_satisfacao from authenticated;
grant select on public.pesquisas_satisfacao to authenticated;
grant insert (filial_id, os_id, cliente_id, origem) on public.pesquisas_satisfacao to authenticated;
grant update (status, enviada_em, enviada_por, expira_em, tratamento, tratamento_obs, tratado_por, tratado_em) on public.pesquisas_satisfacao to authenticated;

-- 6) página pública (sem login), sempre pela chave do link: lê só o mínimo, responde uma vez, registra cliques
create or replace function public.pesquisa_publica_obter(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r record; v_cfg jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('erro', 'link inválido'); end if;
  select p.*, os.numero, os.filial_id as fil, c.nome as cliente_nome, v.placa, v.marca, v.modelo, cfg.nome_oficina, cfg.logo_url
    into r
    from public.pesquisas_satisfacao p
    join public.ordens_servico os on os.id = p.os_id
    left join public.clientes c on c.id = p.cliente_id
    left join public.veiculos v on v.id = os.veiculo_id
    left join public.config_oficina cfg on cfg.filial_id = p.filial_id
   where p.token = p_token;
  if not found or r.status = 'descartada' then return jsonb_build_object('erro', 'link inválido'); end if;
  v_cfg := public.marketing_pesquisa_cfg(r.filial_id);
  return jsonb_build_object(
    'oficina', coalesce(r.nome_oficina, 'Oficina'), 'logo', r.logo_url,
    'primeiro_nome', split_part(coalesce(r.cliente_nome, ''), ' ', 1),
    'veiculo', nullif(trim(concat_ws(' ', r.marca, r.modelo)), ''), 'placa', r.placa, 'os', r.numero,
    'respondida', r.status = 'respondida', 'expirada', r.status <> 'respondida' and r.expira_em < now(),
    'perguntar_ces', coalesce((v_cfg ->> 'perguntar_ces')::boolean, true),
    'perguntar_aspectos', coalesce((v_cfg ->> 'perguntar_aspectos')::boolean, true),
    'link_google', v_cfg ->> 'link_google', 'link_site', v_cfg ->> 'link_site');
end $$;

create or replace function public.pesquisa_publica_responder(p_token text, p_nps int, p_ces int, p_atendimento int, p_prazo int, p_preco int, p_qualidade int, p_comentario text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_status text; v_expira timestamptz;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('erro', 'link inválido'); end if;
  select id, status, expira_em into v_id, v_status, v_expira from public.pesquisas_satisfacao where token = p_token for update;
  if v_id is null or v_status = 'descartada' then return jsonb_build_object('erro', 'link inválido'); end if;
  if v_status = 'respondida' then return jsonb_build_object('erro', 'Esta pesquisa já foi respondida. Obrigado!'); end if;
  if v_expira < now() then return jsonb_build_object('erro', 'Este link expirou.'); end if;
  if p_nps is null or p_nps not between 0 and 10 then return jsonb_build_object('erro', 'Escolha uma nota de 0 a 10.'); end if;
  if (p_ces is not null and p_ces not between 1 and 5)
     or (p_atendimento is not null and p_atendimento not between 1 and 5) or (p_prazo is not null and p_prazo not between 1 and 5)
     or (p_preco is not null and p_preco not between 1 and 5) or (p_qualidade is not null and p_qualidade not between 1 and 5) then
    return jsonb_build_object('erro', 'Nota fora da escala.');
  end if;
  update public.pesquisas_satisfacao set
    status = 'respondida', respondida_em = now(), nps = p_nps, ces = p_ces,
    nota_atendimento = p_atendimento, nota_prazo = p_prazo, nota_preco = p_preco, nota_qualidade = p_qualidade,
    comentario = nullif(left(trim(coalesce(p_comentario, '')), 1000), ''),
    tratamento = case when p_nps <= 6 or coalesce(p_ces, 5) <= 2 then 'aberto' end
  where id = v_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.pesquisa_publica_clique(p_token text, p_destino text) returns void
language sql security definer set search_path = public as $$
  update public.pesquisas_satisfacao set
    clicou_google_em = case when p_destino = 'google' then coalesce(clicou_google_em, now()) else clicou_google_em end,
    clicou_site_em = case when p_destino = 'site' then coalesce(clicou_site_em, now()) else clicou_site_em end
  where token = p_token and p_token ~ '^[0-9a-f]{64}$' and p_destino in ('google', 'site')
$$;
revoke all on function public.pesquisa_publica_obter(text) from public;
revoke all on function public.pesquisa_publica_responder(text, int, int, int, int, int, int, text) from public;
revoke all on function public.pesquisa_publica_clique(text, text) from public;
grant execute on function public.pesquisa_publica_obter(text) to anon, authenticated;
grant execute on function public.pesquisa_publica_responder(text, int, int, int, int, int, int, text) to anon, authenticated;
grant execute on function public.pesquisa_publica_clique(text, text) to anon, authenticated;

-- 7) métricas do período (pelo dia de Brasília do envio; respostas contam no período do envio)
--    definer porque lê o nome do mecânico em auth.users; filtra filial e papel aqui dentro
create or replace function public.pesquisa_metricas(p_inicio date, p_fim date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_fil uuid[] := public.get_filiais_permitidas(); v_ini timestamptz; v_fim timestamptz; v jsonb;
begin
  if public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor', 'atendente']) then raise exception 'sem permissão'; end if;
  v_ini := p_inicio::timestamp at time zone 'America/Sao_Paulo';
  v_fim := (p_fim + 1)::timestamp at time zone 'America/Sao_Paulo';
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
        select jsonb_build_object('mes', to_char(respondida_em at time zone 'America/Sao_Paulo', 'YYYY-MM'), 'respostas', count(*),
          'nps', round(100.0 * (count(*) filter (where nps >= 9) - count(*) filter (where nps <= 6)) / count(*)),
          'ces', round(avg(ces), 2)) m
        from resp group by to_char(respondida_em at time zone 'America/Sao_Paulo', 'YYYY-MM')) x), '[]'::jsonb),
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
revoke all on function public.pesquisa_metricas(date, date) from public, anon;
grant execute on function public.pesquisa_metricas(date, date) to authenticated;
