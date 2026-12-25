-- MT-001 (2026-12-24) — cadastro de novas empresas (oficinas) pela plataforma.
-- plataforma_admins: quem administra a plataforma (cria empresas). Não é um papel de empresa; ninguém se inclui pela API.
-- filial_preparar(): deixa uma filial nova com o padrão (status da OS e dos serviços, áreas de peças).
-- A criação em si (empresa + filial + 1º administrador com senha temporária) é feita pela função do servidor
-- plataforma-empresas, que confere se quem chama está em plataforma_admins.

create table if not exists public.plataforma_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.plataforma_admins enable row level security;
revoke all on public.plataforma_admins from anon, authenticated;
drop policy if exists plataforma_admins_self on public.plataforma_admins;
create policy plataforma_admins_self on public.plataforma_admins for select to authenticated using (user_id = auth.uid());
grant select on public.plataforma_admins to authenticated;

-- donos atuais da plataforma: os super_admin da empresa que já existe (remova pela tabela se quiser restringir)
insert into public.plataforma_admins (user_id)
select up.user_id from public.usuario_perfis up where up.role = 'super_admin' and up.ativo
on conflict do nothing;

create or replace function public.sou_admin_plataforma() returns boolean
language sql stable security invoker set search_path = public as $$
  select exists (select 1 from public.plataforma_admins where user_id = auth.uid())
$$;
grant execute on function public.sou_admin_plataforma() to authenticated;

-- padrão de uma filial nova (só service_role: chamado pela função do servidor)
create or replace function public.filial_preparar(p_filial uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_status int; v_areas int;
begin
  if not exists (select 1 from public.filiais where id = p_filial) then raise exception 'Filial inexistente.'; end if;
  insert into public.os_status_config (filial_id, tipo, nome, cor, fase, ordem, ativo, padrao)
  select p_filial, t.tipo, t.nome, t.cor, t.fase, t.ordem, true, true from (values
    ('os', 'Aberta', '#64748b', 'aberta', 10), ('os', 'Aguardando aprovação', '#f97316', 'aguardando_aprovacao', 20),
    ('os', 'Em execução', '#3b82f6', 'em_execucao', 30), ('os', 'Aguardando peça', '#f59e0b', 'aguardando_peca', 40),
    ('os', 'Concluída', '#10b981', 'concluida', 50), ('os', 'Faturada', '#8b5cf6', 'faturada', 60), ('os', 'Cancelada', '#ef4444', 'cancelada', 70),
    ('servico', 'Pendente', '#64748b', 'pendente', 10), ('servico', 'Em execução', '#3b82f6', 'em_execucao', 20),
    ('servico', 'Pausado', '#f59e0b', 'pausado', 30), ('servico', 'Concluído', '#10b981', 'concluido', 40), ('servico', 'Cancelado', '#ef4444', 'cancelado', 50)
  ) as t(tipo, nome, cor, fase, ordem)
  where not exists (select 1 from public.os_status_config c where c.filial_id = p_filial and c.tipo = t.tipo and c.fase = t.fase and c.padrao);
  get diagnostics v_status = row_count;

  insert into public.areas_peca (filial_id, ordem, nome, ativo)
  select p_filial, t.ordem, t.nome, true from (values
    (1, 'MOTOR'), (2, 'JUNTAS E VEDAÇÃO'), (3, 'INJEÇÃO E ALIMENTAÇÃO'), (4, 'FILTROS'), (5, 'SUSPENSÃO'), (6, 'DIREÇÃO'), (7, 'FREIOS'),
    (8, 'TRANSMISSÃO E EMBREAGEM'), (9, 'ARREFECIMENTO'), (10, 'ELÉTRICA E IGNIÇÃO'), (11, 'RODAS E ROLAMENTOS'), (12, 'CORREIAS, POLIAS E TENSIONADORES'),
    (13, 'COXINS E SUPORTES'), (14, 'MANGUEIRAS, TUBOS E CONEXÕES'), (15, 'CARROCERIA E ACESSÓRIOS'), (16, 'FIXADORES E MONTAGEM'),
    (17, 'QUÍMICOS E LUBRIFICANTES'), (18, 'KITS E REPARAÇÃO'), (19, 'DIVERSOS E CADASTRO')
  ) as t(ordem, nome)
  where not exists (select 1 from public.areas_peca a where a.filial_id = p_filial and a.nome = t.nome);
  get diagnostics v_areas = row_count;
  return jsonb_build_object('status', v_status, 'areas', v_areas);
end $$;
revoke all on function public.filial_preparar(uuid) from public, anon, authenticated;
grant execute on function public.filial_preparar(uuid) to service_role;

-- filiais liberadas a um usuário (gerencial) e a filial dele precisam ser da mesma empresa do perfil
create or replace function public.usuario_perfis_mesma_empresa() returns trigger language plpgsql set search_path = public as $$
begin
  if new.filial_id is not null and not exists (select 1 from public.filiais f where f.id = new.filial_id and f.empresa_id = new.empresa_id) then
    raise exception 'A filial do usuário é de outra empresa.';
  end if;
  if exists (select 1 from unnest(coalesce(new.filiais_permitidas, '{}'::uuid[])) x
              where not exists (select 1 from public.filiais f where f.id = x and f.empresa_id = new.empresa_id)) then
    raise exception 'Há filial liberada de outra empresa.';
  end if;
  return new;
end $$;
drop trigger if exists trg_usuario_perfis_mesma_empresa on public.usuario_perfis;
create trigger trg_usuario_perfis_mesma_empresa before insert or update on public.usuario_perfis for each row execute function public.usuario_perfis_mesma_empresa();
