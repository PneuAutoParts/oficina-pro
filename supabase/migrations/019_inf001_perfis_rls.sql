-- 019_inf001_perfis_rls — INF-001: perfis de usuário + RLS multi-filial efetivo
--
-- Situação antes desta migration (2026-12-10):
--   * usuario_perfis, empresas e filiais sem RLS (qualquer usuário podia se dar super_admin);
--   * nenhuma empresa/filial/perfil cadastrado (get_user_role() = null para todos);
--   * policies authenticated_* (USING true) ativas em todas as tabelas, anulando as
--     policies multi-filial (policies permissivas somam por OU);
--   * 9 tabelas filhas sem nenhuma policy além das authenticated_*.
-- Esta migration: cria empresa + filial Matriz + perfis, completa as policies por papel/filial,
-- liga RLS nas tabelas de perfil, preenche filial_id automaticamente e, por último,
-- remove as policies authenticated_*.

-- ───────────────────────── 1. Empresa, filial e perfis ─────────────────────────
do $$
declare
  v_empresa uuid;
  v_filial  uuid;
  v_nome    text;
begin
  select coalesce(nullif(trim(nome_oficina), ''), 'Minha Oficina') into v_nome from public.config_oficina limit 1;
  v_nome := coalesce(v_nome, 'Minha Oficina');

  select id into v_empresa from public.empresas order by created_at limit 1;
  if v_empresa is null then
    insert into public.empresas (nome) values (v_nome) returning id into v_empresa;
  end if;

  select id into v_filial from public.filiais where empresa_id = v_empresa order by created_at limit 1;
  if v_filial is null then
    insert into public.filiais (empresa_id, nome) values (v_empresa, 'Matriz') returning id into v_filial;
  end if;

  -- Papéis iniciais (alteráveis depois em Configurações > Equipe)
  insert into public.usuario_perfis (user_id, empresa_id, filial_id, role, filiais_permitidas)
  select u.id, v_empresa, v_filial,
         case u.email
           when 'teste@teste.com'          then 'super_admin'
           when 'designpneucom@gmail.com'  then 'super_admin'
           else 'gestor'
         end,
         array[v_filial]
  from auth.users u
  where not exists (select 1 from public.usuario_perfis p where p.user_id = u.id);
end $$;

-- ───────────────────────── 2. Funções auxiliares ─────────────────────────
create or replace function public.get_user_empresa()
returns uuid language sql stable security definer set search_path = public as $$
  select empresa_id from usuario_perfis where user_id = auth.uid() and ativo = true limit 1;
$$;

create or replace function public.get_user_filial()
returns uuid language sql stable security definer set search_path = public as $$
  select filial_id from usuario_perfis where user_id = auth.uid() and ativo = true limit 1;
$$;

-- Preenche filial_id na inclusão com a filial do usuário logado (quando não informada)
create or replace function public.set_filial_id_padrao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.filial_id is null then
    new.filial_id := public.get_user_filial();
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'catalogo_servicos','clientes','config_oficina','contas_pagar','contas_receber','entrada_notas',
    'fechamento_caixa','movimentacoes_caixa','notas_fiscais','orcamentos','ordens_servico',
    'os_aprovacoes_acrescimo','os_complementos','os_historico_alteracoes','os_pecas','os_servicos',
    'pecas','veiculos'
  ] loop
    execute format('drop trigger if exists trg_set_filial_id on public.%I', t);
    execute format('create trigger trg_set_filial_id before insert on public.%I for each row execute function public.set_filial_id_padrao()', t);
  end loop;
end $$;

-- Dados existentes (sem filial) passam a pertencer à Matriz
do $$
declare t text; v_filial uuid;
begin
  select id into v_filial from public.filiais order by created_at limit 1;
  foreach t in array array[
    'catalogo_servicos','clientes','config_oficina','contas_pagar','contas_receber','entrada_notas',
    'fechamento_caixa','movimentacoes_caixa','notas_fiscais','orcamentos','ordens_servico',
    'os_aprovacoes_acrescimo','os_complementos','os_historico_alteracoes','os_pecas','os_servicos',
    'pecas','veiculos'
  ] loop
    execute format('update public.%I set filial_id = $1 where filial_id is null', t) using v_filial;
  end loop;
end $$;

-- ───────────────────────── 3. RLS nas tabelas de perfil ─────────────────────────
alter table public.empresas enable row level security;
alter table public.filiais enable row level security;
alter table public.usuario_perfis enable row level security;

create policy empresas_select on public.empresas for select to authenticated
  using (id = public.get_user_empresa());
create policy empresas_update on public.empresas for update to authenticated
  using (id = public.get_user_empresa() and public.get_user_role() = 'super_admin');

create policy filiais_select on public.filiais for select to authenticated
  using (empresa_id = public.get_user_empresa());
create policy filiais_insert on public.filiais for insert to authenticated
  with check (empresa_id = public.get_user_empresa() and public.get_user_role() = 'super_admin');
create policy filiais_update on public.filiais for update to authenticated
  using (empresa_id = public.get_user_empresa() and public.get_user_role() = 'super_admin');

-- Cada usuário lê o próprio perfil; super_admin/gerencial leem a equipe da empresa;
-- só super_admin cria/altera perfis (impede autopromoção).
create policy perfis_select on public.usuario_perfis for select to authenticated
  using (user_id = auth.uid()
         or (empresa_id = public.get_user_empresa() and public.get_user_role() in ('super_admin','gerencial')));
create policy perfis_insert on public.usuario_perfis for insert to authenticated
  with check (empresa_id = public.get_user_empresa() and public.get_user_role() = 'super_admin');
create policy perfis_update on public.usuario_perfis for update to authenticated
  using (empresa_id = public.get_user_empresa() and public.get_user_role() = 'super_admin')
  with check (empresa_id = public.get_user_empresa());

-- ───────────────────────── 4. Policies que faltavam ─────────────────────────
-- config_oficina: o onboarding faz INSERT
create policy config_insert on public.config_oficina for insert to authenticated
  with check (public.get_user_role() in ('super_admin','gerencial'));

-- Financeiro: tabelas que só tinham SELECT
create policy fc_insert on public.fechamento_caixa for insert to authenticated
  with check (public.get_user_role() in ('super_admin','gerencial','gestor','financeiro'));
create policy fc_update on public.fechamento_caixa for update to authenticated
  using (public.get_user_role() in ('super_admin','gerencial','gestor','financeiro'));
create policy nf_insert on public.notas_fiscais for insert to authenticated
  with check (public.get_user_role() in ('super_admin','gerencial','gestor','financeiro'));
create policy nf_update on public.notas_fiscais for update to authenticated
  using (public.get_user_role() in ('super_admin','gerencial','gestor','financeiro'));
create policy caixa_update on public.movimentacoes_caixa for update to authenticated
  using (public.get_user_role() in ('super_admin','gerencial','gestor','financeiro'));

-- Itens de orçamento: visibilidade herdada do orçamento (o EXISTS respeita o RLS de orcamentos)
create policy orc_itens_select on public.orcamento_itens for select to authenticated
  using (exists (select 1 from public.orcamentos o where o.id = orcamento_itens.orcamento_id));
create policy orc_itens_insert on public.orcamento_itens for insert to authenticated
  with check (public.get_user_role() in ('super_admin','gerencial','gestor','atendente')
              and exists (select 1 from public.orcamentos o where o.id = orcamento_itens.orcamento_id));
create policy orc_itens_update on public.orcamento_itens for update to authenticated
  using (public.get_user_role() in ('super_admin','gerencial','gestor','atendente')
         and exists (select 1 from public.orcamentos o where o.id = orcamento_itens.orcamento_id));
create policy orc_itens_delete on public.orcamento_itens for delete to authenticated
  using (public.get_user_role() in ('super_admin','gerencial','gestor','atendente')
         and exists (select 1 from public.orcamentos o where o.id = orcamento_itens.orcamento_id));

-- Serviços e peças da OS: visibilidade herdada da OS (mecânico só vê/edita as OS dele)
do $$
declare t text;
begin
  foreach t in array array['os_servicos','os_pecas','os_historico_alteracoes','os_aprovacoes_acrescimo'] loop
    execute format($f$create policy %1$s_select on public.%1$I for select to authenticated
      using (exists (select 1 from public.ordens_servico os where os.id = %1$I.os_id))$f$, t);
    execute format($f$create policy %1$s_insert on public.%1$I for insert to authenticated
      with check (public.get_user_role() in ('super_admin','gerencial','gestor','atendente','mecanico')
                  and exists (select 1 from public.ordens_servico os where os.id = %1$I.os_id))$f$, t);
    execute format($f$create policy %1$s_update on public.%1$I for update to authenticated
      using (public.get_user_role() in ('super_admin','gerencial','gestor','atendente','mecanico')
             and exists (select 1 from public.ordens_servico os where os.id = %1$I.os_id))$f$, t);
  end loop;
end $$;
-- Remover linha de serviço/peça da OS (a UI faz isso enquanto a OS está aberta)
create policy os_servicos_delete on public.os_servicos for delete to authenticated
  using (public.get_user_role() in ('super_admin','gerencial','gestor','atendente')
         and exists (select 1 from public.ordens_servico os where os.id = os_servicos.os_id));
create policy os_pecas_delete on public.os_pecas for delete to authenticated
  using (public.get_user_role() in ('super_admin','gerencial','gestor','atendente')
         and exists (select 1 from public.ordens_servico os where os.id = os_pecas.os_id));

-- Complementos de OS (FE-009, ainda sem tela): herdam da OS original
create policy os_complementos_select on public.os_complementos for select to authenticated
  using (exists (select 1 from public.ordens_servico os where os.id = os_complementos.os_original_id));
create policy os_complementos_insert on public.os_complementos for insert to authenticated
  with check (public.get_user_role() in ('super_admin','gerencial','gestor','atendente')
              and exists (select 1 from public.ordens_servico os where os.id = os_complementos.os_original_id));
create policy os_complementos_update on public.os_complementos for update to authenticated
  using (public.get_user_role() in ('super_admin','gerencial','gestor','atendente','mecanico')
         and exists (select 1 from public.ordens_servico os where os.id = os_complementos.os_original_id));
do $$
declare t text;
begin
  foreach t in array array['os_complemento_servicos','os_complemento_pecas'] loop
    execute format($f$create policy %1$s_select on public.%1$I for select to authenticated
      using (exists (select 1 from public.os_complementos c where c.id = %1$I.complemento_id))$f$, t);
    execute format($f$create policy %1$s_insert on public.%1$I for insert to authenticated
      with check (public.get_user_role() in ('super_admin','gerencial','gestor','atendente','mecanico')
                  and exists (select 1 from public.os_complementos c where c.id = %1$I.complemento_id))$f$, t);
    execute format($f$create policy %1$s_update on public.%1$I for update to authenticated
      using (public.get_user_role() in ('super_admin','gerencial','gestor','atendente','mecanico')
             and exists (select 1 from public.os_complementos c where c.id = %1$I.complemento_id))$f$, t);
  end loop;
end $$;

-- ───────────────────────── 5. Remove as policies permissivas ─────────────────────────
-- Sem elas valem só as policies por papel/filial. Tabelas principais ficam sem policy de
-- DELETE (exclusão é soft delete, ativo=false).
do $$
declare r record;
begin
  for r in select tablename, policyname from pg_policies
           where schemaname = 'public' and policyname like 'authenticated\_%' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;
