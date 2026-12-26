-- SEC-002 (2026-12-26) — revisão das funções SECURITY DEFINER, acesso sem login e search_path. Dono autorizou fazer sem depender dele.
-- Achados: nenhuma função vaza dados hoje (plataforma_* exigem admin da plataforma; as demais conferem papel e filial),
-- MAS: (a) o papel anon tinha privilégio em 38 tabelas e em quase todas as funções (só o RLS segurava — mesma classe da SEC-001);
-- (b) 9 funções conferiam o papel com "get_user_role() <> all/not in (...)", que deixa passar quem NÃO tem perfil (NULL);
-- (c) funções de gatilho chamáveis pela API; (d) 25 funções sem search_path.
-- Retrato das permissões antes da mudança (para desfazer): arquivo.sec002_acl_backup.

create table if not exists arquivo.sec002_acl_backup as
  select 'funcao'::text tipo, p.oid::regprocedure::text objeto, p.proacl::text acl, now() em
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
  union all
  select 'tabela', c.oid::regclass::text, c.relacl::text, now()
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'S');
alter table arquivo.sec002_acl_backup enable row level security;

do $$
declare f record; publicas text[] := array['pesquisa_publica_obter', 'pesquisa_publica_responder', 'pesquisa_publica_clique', 'site_lead_registrar'];
begin
  -- funções do app (não de extensões): mantém quem já podia (authenticated/service_role) com grant explícito, tira de PUBLIC e anon
  for f in
    select p.oid, p.oid::regprocedure::text sig, p.proname, p.prorettype = 'trigger'::regtype gatilho,
           has_function_privilege('authenticated', p.oid, 'execute') logado, has_function_privilege('service_role', p.oid, 'execute') servidor
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind in ('f', 'p')
       and p.oid not in (select objid from pg_depend where deptype = 'e')
  loop
    if f.servidor then execute format('grant execute on function %s to service_role', f.sig); end if;
    if f.logado and not f.gatilho then execute format('grant execute on function %s to authenticated', f.sig); end if;
    execute format('revoke execute on function %s from public, anon', f.sig);
    if f.gatilho then execute format('revoke execute on function %s from authenticated', f.sig); end if; -- gatilho dispara sem EXECUTE
    if f.proname = any (publicas) then execute format('grant execute on function %s to anon', f.sig); end if;
  end loop;
end $$;

-- tabelas, views e sequências: anon sem acesso (o RLS continua; esta é a 2ª camada)
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
-- o que for criado daqui em diante já nasce fechado para anon
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon, public;
alter default privileges for role postgres in schema public grant execute on functions to authenticated, service_role;

-- (b) "sem perfil" passa a ser "sem permissão" nas 9 funções
do $$
declare f record; d text; n int := 0;
begin
  for f in select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
            where ns.nspname = 'public' and p.proname in ('marketing_candidatos', 'marketing_clientes_novos', 'marketing_resultados_retorno', 'meu_uso',
              'orcamento_aplicar_na_os', 'pesquisa_metricas', 'servico_inteligencia', 'servico_sugestao_grupos', 'whatsapp_definir_segredo')
  loop
    d := pg_get_functiondef(f.oid);
    d := regexp_replace(d, '(if\s+(?:not\s+)?\(?\s*)public\.get_user_role\(\)\s+(<>\s*all|not\s+in)', '\1coalesce(public.get_user_role(), '''') \2', 'g');
    if position('coalesce(public.get_user_role(), '''')' in d) = 0 then raise exception 'reforço não aplicado em %', f.oid::regprocedure; end if;
    execute d; n := n + 1;
  end loop;
  if n <> 9 then raise exception 'esperava 9 funções, achei %', n; end if;
end $$;

-- (d) search_path fixo (todas usam só public; auth.* já vem qualificado; unaccent está em public)
do $$
declare f record;
begin
  for f in select p.oid::regprocedure::text sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prokind = 'f' and p.oid not in (select objid from pg_depend where deptype = 'e')
              and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) x where x like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public', f.sig);
  end loop;
end $$;

-- Para desfazer: reaplicar as ACLs de arquivo.sec002_acl_backup (grant/revoke conforme a coluna acl) e
--   grant select, insert, update, delete on all tables in schema public to anon; (NÃO recomendado)
