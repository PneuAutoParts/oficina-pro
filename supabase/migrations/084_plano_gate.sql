-- PLANO-GATE-001 (2026-12-25) — plano de cada oficina e módulos liberados por plano.
-- Planos aprovados (SITE-003): oficina < gestao < fiscal < completo. Fonte do site: src/lib/planos.ts.
--
-- Segurança:
-- * o plano fica em public.assinaturas, que nenhuma oficina altera (só o administrador da plataforma, por RPC);
-- * empresas: a tela não escreve nessa tabela (só a Edge Function plataforma-empresas, com service_role). Antes o
--   super_admin de uma oficina podia dar UPDATE na própria linha (inclusive "plano" e "ativo"): escrita revogada.
-- * bloqueio no banco além da tela: gatilhos nas tabelas dos módulos pagos recusam gravação fora do plano
--   (chamadas de serviço, sem usuário, passam: webhooks e rotinas).
-- * limite de usuários por plano: gatilho em usuario_perfis.

-- 1) empresas: sem escrita pela API
revoke insert, update, delete, truncate on public.empresas from anon, authenticated;

-- 2) assinaturas
create table if not exists public.assinaturas (
  empresa_id uuid primary key references public.empresas(id) on delete cascade,
  plano text not null default 'completo' check (plano in ('oficina', 'gestao', 'fiscal', 'completo')),
  periodo text not null default 'mensal' check (periodo in ('mensal', 'anual')),
  status text not null default 'teste' check (status in ('teste', 'ativa', 'atrasada', 'cancelada')),
  inicio date not null default current_date,
  proximo_vencimento date,
  limite_usuarios int check (limite_usuarios is null or limite_usuarios > 0),   -- null = padrão do plano
  limite_notas int check (limite_notas is null or limite_notas >= 0),
  limite_consultas int check (limite_consultas is null or limite_consultas >= 0),
  observacao text check (observacao is null or length(observacao) <= 500),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create table if not exists public.assinaturas_historico (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  plano_anterior text, plano_novo text not null, periodo text, status text, observacao text,
  alterado_por uuid, created_at timestamptz not null default now()
);
alter table public.assinaturas enable row level security;
alter table public.assinaturas_historico enable row level security;
revoke all on public.assinaturas, public.assinaturas_historico from anon, authenticated;
grant select on public.assinaturas to authenticated;
drop policy if exists assinaturas_select on public.assinaturas;
create policy assinaturas_select on public.assinaturas for select to authenticated
  using (empresa_id = public.get_user_empresa() or public.sou_admin_plataforma());

-- empresas atuais: Completo / ativa (a sua oficina e a de demonstração)
insert into public.assinaturas (empresa_id, plano, status) select id, 'completo', 'ativa' from public.empresas
on conflict (empresa_id) do nothing;

-- empresa nova (cadastrada pela Plataforma) começa no Completo em teste; o administrador da plataforma ajusta
create or replace function public.assinatura_padrao() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.assinaturas (empresa_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists empresas_assinatura_padrao on public.empresas;
create trigger empresas_assinatura_padrao after insert on public.empresas for each row execute function public.assinatura_padrao();

-- 3) regras do plano
create or replace function public.plano_nivel(p text) returns int language sql immutable as $$
  select case p when 'oficina' then 1 when 'gestao' then 2 when 'fiscal' then 3 when 'completo' then 4 else 0 end
$$;
create or replace function public.plano_nome(p text) returns text language sql immutable as $$
  select case p when 'oficina' then 'Oficina' when 'gestao' then 'Gestão' when 'fiscal' then 'Fiscal' when 'completo' then 'Completo' else p end
$$;
create or replace function public.plano_limite_usuarios(a public.assinaturas) returns int language sql stable as $$
  select coalesce(a.limite_usuarios, case a.plano when 'oficina' then 3 when 'gestao' then 8 when 'fiscal' then 10 else null end)
$$;

/** plano da empresa do usuário logado; sem assinatura = Completo (não trava oficina por falta de cadastro) */
create or replace function public.plano_atual() returns text language sql stable security definer set search_path = public as $$
  select coalesce((select plano from public.assinaturas where empresa_id = public.get_user_empresa()), 'completo')
$$;

/** o plano da empresa do usuário inclui o plano mínimo pedido? Chamada sem usuário (service_role) = sim */
create or replace function public.plano_permite(p_minimo text) returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is null or public.plano_nivel(public.plano_atual()) >= public.plano_nivel(p_minimo)
$$;

/** resumo para a tela "Meu plano" e o menu */
create or replace function public.meu_plano() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'plano', coalesce(a.plano, 'completo'), 'periodo', a.periodo, 'status', coalesce(a.status, 'ativa'),
    'inicio', a.inicio, 'proximo_vencimento', a.proximo_vencimento,
    'limite_usuarios', case when a.empresa_id is null then null else public.plano_limite_usuarios(a) end,
    'limite_notas', coalesce(a.limite_notas, case a.plano when 'fiscal' then 100 when 'completo' then 300 else 0 end),
    'limite_consultas', coalesce(a.limite_consultas, case a.plano when 'completo' then 300 else 0 end),
    'usuarios_ativos', (select count(*) from public.usuario_perfis u where u.empresa_id = public.get_user_empresa() and u.ativo))
  from (select public.get_user_empresa() as e) x left join public.assinaturas a on a.empresa_id = x.e
$$;
revoke all on function public.plano_atual(), public.plano_permite(text), public.meu_plano() from public, anon;
grant execute on function public.plano_atual(), public.plano_permite(text), public.meu_plano() to authenticated;

-- 4) bloqueio no banco: gravação nos módulos fora do plano
create or replace function public.plano_exige() returns trigger language plpgsql security definer set search_path = public as $$
declare v_min text := tg_argv[0];
begin
  if not public.plano_permite(v_min) then
    raise exception 'PLANO: este recurso faz parte do plano % ou superior. Fale com a gente para mudar de plano.', public.plano_nome(v_min)
      using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

do $$
declare r record;
begin
  for r in select * from (values
    ('nf_emissoes', 'fiscal'),
    ('inventarios', 'gestao'), ('inventario_itens', 'gestao'),
    ('sugestoes_compra', 'gestao'), ('sugestoes_compra_itens', 'gestao'),
    ('entrada_notas', 'gestao'), ('nfe_vinculos', 'gestao'),
    ('extratos_bancarios', 'gestao'), ('extrato_lancamentos', 'gestao'),
    ('fechamento_caixa', 'gestao'), ('comissao_regras', 'gestao'), ('painel_config', 'gestao'), ('painel_metas', 'gestao'),
    ('marketing_regras', 'completo')
  ) as t(tabela, minimo)
  loop
    execute format('drop trigger if exists plano_exige on public.%I', r.tabela);
    execute format('create trigger plano_exige before insert or update or delete on public.%I for each row execute function public.plano_exige(%L)', r.tabela, r.minimo);
  end loop;
end $$;

-- 5) limite de usuários ativos por plano
create or replace function public.plano_limite_usuarios_check() returns trigger language plpgsql security definer set search_path = public as $$
declare a public.assinaturas; v_lim int; v_ativos int;
begin
  if not new.ativo then return new; end if;
  if tg_op = 'UPDATE' and old.ativo and old.empresa_id = new.empresa_id then return new; end if;
  select * into a from public.assinaturas where empresa_id = new.empresa_id;
  if a.empresa_id is null then return new; end if;
  v_lim := public.plano_limite_usuarios(a);
  if v_lim is null then return new; end if;
  select count(*) into v_ativos from public.usuario_perfis where empresa_id = new.empresa_id and ativo and id <> new.id;
  if v_ativos >= v_lim then
    raise exception 'PLANO: o plano % permite até % usuários ativos. Desative um usuário ou mude de plano.', public.plano_nome(a.plano), v_lim
      using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists plano_limite_usuarios on public.usuario_perfis;
create trigger plano_limite_usuarios before insert or update of ativo, empresa_id on public.usuario_perfis
  for each row execute function public.plano_limite_usuarios_check();

-- 6) Plataforma: listar e definir planos (só administrador da plataforma)
create or replace function public.plataforma_assinaturas() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'empresa_id', e.id, 'empresa', e.nome, 'ativo', e.ativo,
      'plano', a.plano, 'periodo', a.periodo, 'status', a.status, 'inicio', a.inicio, 'proximo_vencimento', a.proximo_vencimento,
      'limite_usuarios', public.plano_limite_usuarios(a), 'observacao', a.observacao,
      'usuarios_ativos', (select count(*) from public.usuario_perfis u where u.empresa_id = e.id and u.ativo),
      'historico', (select coalesce(jsonb_agg(jsonb_build_object('de', h.plano_anterior, 'para', h.plano_novo, 'status', h.status, 'em', h.created_at) order by h.created_at desc), '[]'::jsonb)
                    from (select * from public.assinaturas_historico h2 where h2.empresa_id = e.id order by h2.created_at desc limit 5) h)
    ) order by e.created_at) from public.empresas e left join public.assinaturas a on a.empresa_id = e.id), '[]'::jsonb);
end $$;

create or replace function public.plataforma_definir_plano(p_empresa uuid, p_plano text, p_periodo text, p_status text,
  p_proximo_vencimento date default null, p_observacao text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_ant text;
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  if p_plano not in ('oficina', 'gestao', 'fiscal', 'completo') then raise exception 'Plano inválido.'; end if;
  if p_periodo not in ('mensal', 'anual') then raise exception 'Período inválido.'; end if;
  if p_status not in ('teste', 'ativa', 'atrasada', 'cancelada') then raise exception 'Situação inválida.'; end if;
  if not exists (select 1 from public.empresas where id = p_empresa) then raise exception 'Oficina não encontrada.'; end if;
  select plano into v_ant from public.assinaturas where empresa_id = p_empresa;
  insert into public.assinaturas (empresa_id, plano, periodo, status, proximo_vencimento, observacao, updated_at, updated_by)
  values (p_empresa, p_plano, p_periodo, p_status, p_proximo_vencimento, nullif(trim(coalesce(p_observacao, '')), ''), now(), auth.uid())
  on conflict (empresa_id) do update set plano = excluded.plano, periodo = excluded.periodo, status = excluded.status,
    proximo_vencimento = excluded.proximo_vencimento, observacao = excluded.observacao, updated_at = now(), updated_by = auth.uid();
  insert into public.assinaturas_historico (empresa_id, plano_anterior, plano_novo, periodo, status, observacao, alterado_por)
  values (p_empresa, v_ant, p_plano, p_periodo, p_status, p_observacao, auth.uid());
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.plataforma_assinaturas(), public.plataforma_definir_plano(uuid, text, text, text, date, text) from public, anon;
grant execute on function public.plataforma_assinaturas(), public.plataforma_definir_plano(uuid, text, text, text, date, text) to authenticated;
revoke all on function public.plano_exige(), public.plano_limite_usuarios_check(), public.assinatura_padrao() from public, anon, authenticated;
