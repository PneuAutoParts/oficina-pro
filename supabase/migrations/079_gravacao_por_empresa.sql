-- MT-001 (2026-12-24) — achado da simulação com a Oficina Modelo B: várias regras de GRAVAÇÃO (insert/update) conferiam
-- só o papel, não a filial. Leitura e alteração de linhas de outra empresa já eram bloqueadas, mas dava para gravar uma
-- linha nova com o filial_id de outra empresa (ou mudar o filial_id de uma linha própria para o de outra).
-- Aqui toda regra insert/update/all de tabela com filial_id passa a exigir também filial_id = any(get_filiais_permitidas()).
-- (usuario_perfis fica de fora: é por empresa e tem o gatilho usuario_perfis_mesma_empresa da 078.)

do $$
declare r record; v_f constant text := '(filial_id = ANY (get_filiais_permitidas()))'; v_sql text; v_n int := 0;
begin
  for r in
    select p.tablename, p.policyname, p.cmd, p.qual, p.with_check
      from pg_policies p
     where p.schemaname = 'public' and p.cmd in ('INSERT', 'UPDATE', 'ALL') and p.tablename <> 'usuario_perfis'
       and exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = p.tablename and c.column_name = 'filial_id')
       and (coalesce(p.with_check, p.qual, '') not ilike '%get_filiais_permitidas%'
            or (p.cmd in ('UPDATE', 'ALL') and coalesce(p.qual, '') not ilike '%get_filiais_permitidas%'))
  loop
    v_sql := format('alter policy %I on public.%I', r.policyname, r.tablename);
    if r.cmd = 'INSERT' then
      v_sql := v_sql || format(' with check ((%s) and %s)', r.with_check, v_f);
    else
      v_sql := v_sql || format(' using ((%s) and %s) with check ((%s) and %s)', coalesce(r.qual, 'true'), v_f, coalesce(r.with_check, r.qual, 'true'), v_f);
    end if;
    execute v_sql;
    v_n := v_n + 1;
  end loop;
  raise notice '% regra(s) de gravação passaram a conferir a empresa.', v_n;

  if exists (select 1 from pg_policies p where p.schemaname = 'public' and p.cmd in ('INSERT', 'UPDATE', 'ALL') and p.tablename <> 'usuario_perfis'
               and exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = p.tablename and c.column_name = 'filial_id')
               and coalesce(p.with_check, p.qual, '') not ilike '%get_filiais_permitidas%') then
    raise exception 'Ainda há regra de gravação sem conferir a empresa.';
  end if;
end $$;
