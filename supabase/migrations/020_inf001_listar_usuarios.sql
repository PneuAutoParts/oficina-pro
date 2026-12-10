-- 020_inf001_listar_usuarios — INF-001: lista a equipe da empresa com e-mail e último acesso
-- O e-mail fica em auth.users (inacessível pelo navegador); esta função expõe só o necessário
-- e só para super_admin/gerencial da mesma empresa.
create or replace function public.listar_usuarios_empresa()
returns table (
  perfil_id uuid,
  user_id uuid,
  email text,
  role text,
  filial_id uuid,
  filial_nome text,
  ativo boolean,
  ultimo_acesso timestamptz,
  criado_em timestamptz
)
language sql stable security definer set search_path = public as $$
  select p.id, p.user_id, u.email::text, p.role, p.filial_id, f.nome, p.ativo, u.last_sign_in_at, p.created_at
  from usuario_perfis p
  join auth.users u on u.id = p.user_id
  left join filiais f on f.id = p.filial_id
  where p.empresa_id = public.get_user_empresa()
    and public.get_user_role() in ('super_admin', 'gerencial')
  order by p.ativo desc, u.email;
$$;

revoke all on function public.listar_usuarios_empresa() from public, anon;
grant execute on function public.listar_usuarios_empresa() to authenticated;
