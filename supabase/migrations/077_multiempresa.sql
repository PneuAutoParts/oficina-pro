-- MT-001 (2026-12-24) — preparar o sistema para várias empresas (oficinas) independentes.
-- 1) Status da OS, áreas de peças, grupo→área e prazo de reposição por marca passam a ser de cada empresa (filial_id);
--    os dados atuais ficam com a empresa que já existe. Novas empresas recebem o padrão por filial_preparar().
-- 2) Regras de leitura sem "ou sem empresa" (filial_id IS NULL) e filial_id obrigatório nas tabelas operacionais.
-- 3) Backups e tabelas de importação da primeira empresa saem do schema public (schema arquivo, sem acesso pela API).
-- Backup das regras antigas: scratchpad/backups/077_politicas_antes.txt (texto no Notion MT-001).

-- ============ 1) configurações por empresa ============
do $$
declare v_filial uuid; v_n int;
begin
  select count(*) into v_n from public.filiais;
  if v_n <> 1 then raise exception 'Esperava exatamente 1 filial para herdar as configurações atuais (há %).', v_n; end if;
  select id into v_filial from public.filiais;

  alter table public.os_status_config add column if not exists filial_id uuid references public.filiais(id);
  alter table public.areas_peca add column if not exists filial_id uuid references public.filiais(id);
  alter table public.grupo_area add column if not exists filial_id uuid references public.filiais(id);
  alter table public.marca_prazo_reposicao add column if not exists filial_id uuid references public.filiais(id);
  update public.os_status_config set filial_id = v_filial where filial_id is null;
  update public.areas_peca set filial_id = v_filial where filial_id is null;
  update public.grupo_area set filial_id = v_filial where filial_id is null;
  update public.marca_prazo_reposicao set filial_id = v_filial where filial_id is null;
end $$;

alter table public.os_status_config alter column filial_id set not null;
alter table public.areas_peca alter column filial_id set not null;
alter table public.grupo_area alter column filial_id set not null;
alter table public.marca_prazo_reposicao alter column filial_id set not null;

-- únicos por empresa
drop index if exists public.os_status_config_nome_uniq;
drop index if exists public.os_status_config_padrao_uniq;
create unique index os_status_config_nome_uniq on public.os_status_config (filial_id, tipo, lower(btrim(nome)));
create unique index os_status_config_padrao_uniq on public.os_status_config (filial_id, tipo, fase) where padrao;
alter table public.areas_peca drop constraint if exists areas_peca_ordem_key;
alter table public.areas_peca drop constraint if exists areas_peca_nome_key;
create unique index if not exists areas_peca_filial_nome_uk on public.areas_peca (filial_id, nome);
create index if not exists areas_peca_filial_ordem_idx on public.areas_peca (filial_id, ordem);
alter table public.grupo_area drop constraint if exists grupo_area_pkey;
alter table public.grupo_area add constraint grupo_area_pkey primary key (filial_id, categoria);
alter table public.marca_prazo_reposicao drop constraint if exists marca_prazo_reposicao_pkey;
alter table public.marca_prazo_reposicao add constraint marca_prazo_reposicao_pkey primary key (filial_id, marca);

-- preenchimento automático da empresa e regras de acesso por empresa
do $$
declare t text;
begin
  foreach t in array array['os_status_config', 'areas_peca', 'grupo_area', 'marca_prazo_reposicao'] loop
    execute format('drop trigger if exists trg_set_filial_id on public.%I', t);
    execute format('create trigger trg_set_filial_id before insert on public.%I for each row execute function public.set_filial_id_padrao()', t);
  end loop;
end $$;

drop policy if exists os_status_config_select on public.os_status_config;
drop policy if exists os_status_config_insert on public.os_status_config;
drop policy if exists os_status_config_update on public.os_status_config;
create policy os_status_config_select on public.os_status_config for select to authenticated using (filial_id = any (public.get_filiais_permitidas()));
create policy os_status_config_insert on public.os_status_config for insert to authenticated
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']) and not padrao);
create policy os_status_config_update on public.os_status_config for update to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']));

drop policy if exists areas_select on public.areas_peca;
drop policy if exists areas_write on public.areas_peca;
create policy areas_select on public.areas_peca for select to authenticated using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() is not null);
create policy areas_write on public.areas_peca for all to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']));
drop policy if exists grupo_area_select on public.grupo_area;
drop policy if exists grupo_area_write on public.grupo_area;
create policy grupo_area_select on public.grupo_area for select to authenticated using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() is not null);
create policy grupo_area_write on public.grupo_area for all to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']));
drop policy if exists mpr_select on public.marca_prazo_reposicao;
drop policy if exists mpr_write on public.marca_prazo_reposicao;
create policy mpr_select on public.marca_prazo_reposicao for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']));
create policy mpr_write on public.marca_prazo_reposicao for all to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']));

-- a área precisa ser da mesma empresa do grupo; o status precisa ser da mesma empresa da OS/serviço
create or replace function public.grupo_area_mesma_filial() returns trigger language plpgsql set search_path = public as $$
begin
  if new.area_id is not null and not exists (select 1 from public.areas_peca a where a.id = new.area_id and a.filial_id = new.filial_id) then
    raise exception 'Área de outra empresa.';
  end if;
  return new;
end $$;
drop trigger if exists trg_grupo_area_mesma_filial on public.grupo_area;
create trigger trg_grupo_area_mesma_filial before insert or update on public.grupo_area for each row execute function public.grupo_area_mesma_filial();

-- funções que liam as tabelas globais: amarrar pela empresa (substituição pontual; falha se o trecho não for achado)
do $$
declare v_def text; v_novo text;
begin
  v_def := pg_get_functiondef('public.os_status_coerencia()'::regprocedure);
  v_novo := replace(v_def, 'from public.os_status_config where id = new.status_config_id and tipo = v_tipo;',
                           'from public.os_status_config where id = new.status_config_id and tipo = v_tipo and filial_id = new.filial_id;');
  if v_novo = v_def then raise exception 'os_status_coerencia: trecho não encontrado'; end if;
  execute v_novo;

  v_def := pg_get_functiondef('public.grupos_sem_area()'::regprocedure);
  v_novo := replace(v_def, 'and not exists (select 1 from grupo_area g where g.categoria = p.categoria)',
                           'and not exists (select 1 from grupo_area g where g.categoria = p.categoria and g.filial_id = p.filial_id)');
  if v_novo = v_def then raise exception 'grupos_sem_area: trecho não encontrado'; end if;
  execute v_novo;

  select pg_get_functiondef(p.oid) into v_def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'estoque_por_dimensao';
  v_novo := replace(v_def, 'left join grupo_area g on g.categoria = p.categoria', 'left join grupo_area g on g.categoria = p.categoria and g.filial_id = p.filial_id');
  v_novo := replace(v_novo, 'from grupo_area g join pecas p on p.categoria = g.categoria and p.ativo where g.area_id = a.id',
                            'from grupo_area g join pecas p on p.categoria = g.categoria and p.filial_id = g.filial_id and p.ativo where g.area_id = a.id');
  if position('g.filial_id = p.filial_id' in v_novo) = 0 or position('p.filial_id = g.filial_id' in v_novo) = 0 then raise exception 'estoque_por_dimensao: trecho não encontrado'; end if;
  execute v_novo;

  select pg_get_functiondef(p.oid) into v_def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'buscar_os';
  v_novo := replace(v_def, 'join grupo_area ga on ga.categoria = pc.categoria', 'join grupo_area ga on ga.categoria = pc.categoria and ga.filial_id = pc.filial_id');
  if v_novo = v_def then raise exception 'buscar_os: trecho não encontrado'; end if;
  execute v_novo;
end $$;

-- ============ 2) sem "ou sem empresa" e empresa obrigatória ============
do $$
declare r record; v_q text; v_c text; v_sql text;
  v_alvo constant text := '((filial_id = ANY (get_filiais_permitidas())) OR (filial_id IS NULL))';
  v_novo constant text := '(filial_id = ANY (get_filiais_permitidas()))';
begin
  for r in select tablename, policyname, qual, with_check from pg_policies
            where schemaname = 'public' and (qual like '%' || v_alvo || '%' or with_check like '%' || v_alvo || '%') loop
    v_q := replace(r.qual, v_alvo, v_novo); v_c := replace(r.with_check, v_alvo, v_novo);
    v_sql := format('alter policy %I on public.%I', r.policyname, r.tablename);
    if v_q is not null then v_sql := v_sql || ' using (' || v_q || ')'; end if;
    if v_c is not null then v_sql := v_sql || ' with check (' || v_c || ')'; end if;
    execute v_sql;
  end loop;
  if exists (select 1 from pg_policies where schemaname = 'public' and (qual ilike '%filial_id is null%' or with_check ilike '%filial_id is null%')) then
    raise exception 'Ainda há regra com "filial_id IS NULL".';
  end if;
end $$;

do $$
declare t text; v_n bigint;
begin
  foreach t in array array['config_oficina','orcamentos','clientes','os_complementos','os_aprovacoes_acrescimo','inventarios','contas_receber','inventario_itens',
                           'contas_pagar','os_historico_alteracoes','movimentacoes_caixa','notas_fiscais','catalogo_servicos','sugestoes_compra','sugestoes_compra_itens',
                           'os_checklists','pecas','veiculos','ordens_servico','os_servicos','os_pecas','fechamento_caixa','entrada_notas'] loop
    execute format('select count(*) from public.%I where filial_id is null', t) into v_n;
    if v_n > 0 then raise exception 'Tabela % tem % linha(s) sem empresa; corrija antes.', t, v_n; end if;
    execute format('alter table public.%I alter column filial_id set not null', t);
  end loop;
end $$;

-- ============ 3) backups e importações fora do public ============
create schema if not exists arquivo;
revoke all on schema arquivo from public, anon, authenticated;
do $$
declare t text;
begin
  for t in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
            and relname ~ '^(imp_hist_|backup_20261210_|pecas_backup_20261210|importacao_estoque_20261210)' loop
    execute format('alter table public.%I set schema arquivo', t);
  end loop;
end $$;
