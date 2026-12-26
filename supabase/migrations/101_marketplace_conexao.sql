-- MKT-INT-001 (2026-12-26) — conexão com o app Marketplace (separado: https://marketplace-autopecas.vercel.app).
-- Pedido do dono. Só ACRESCENTA (coluna, funções novas). Exceção pedida: plano_atual/meu_plano/plano_permite
-- deixam de dar plano a quem não tem empresa (empresas existentes: resultado igual).
-- NÃO toca no schema "marketplace" (é do outro projeto).

set lock_timeout = '5s';

-- 1) liberação por empresa (só o admin da plataforma muda: authenticated só tem SELECT em assinaturas e não há política de UPDATE)
alter table public.assinaturas add column if not exists marketplace_ativo boolean not null default false;
comment on column public.assinaturas.marketplace_ativo is 'MKT-INT-001: libera o app Marketplace para a empresa. Só o admin da plataforma altera (plataforma_definir_marketplace).';

create or replace function public.plataforma_definir_marketplace(p_empresa uuid, p_ativo boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  update public.assinaturas set marketplace_ativo = coalesce(p_ativo, false), updated_at = now(), updated_by = auth.uid()
   where empresa_id = p_empresa;
  if not found then raise exception 'Oficina não encontrada.'; end if;
end $$;

-- lista para a tela da plataforma (função nova; plataforma_assinaturas() fica como está)
create or replace function public.plataforma_marketplace_lista()
returns table (empresa_id uuid, marketplace_ativo boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  return query select a.empresa_id, a.marketplace_ativo from public.assinaturas a;
end $$;

-- 2) quem é o usuário para o Marketplace (SECURITY INVOKER: lê só o que o RLS deixa — o próprio perfil, empresa e assinatura)
create or replace function public.marketplace_acesso()
returns table (empresa_id uuid, empresa_nome text, role text, liberado boolean)
language sql stable security invoker set search_path = public as $$
  select up.empresa_id, e.nome, up.role,
         coalesce(a.marketplace_ativo and e.ativo and up.ativo and up.role in ('super_admin', 'gerencial', 'gestor'), false)
    from (select auth.uid() as uid) u
    left join public.usuario_perfis up on up.user_id = u.uid and up.ativo
    left join public.empresas e on e.id = up.empresa_id
    left join public.assinaturas a on a.empresa_id = up.empresa_id
   order by up.created_at
   limit 1
$$;

-- 3) peças paradas com estoque (SECURITY INVOKER: respeita o RLS de pecas e get_filiais_permitidas)
create or replace function public.marketplace_pecas(p_dias_parado integer default 365)
returns table (
  id uuid, filial_id uuid, codigo text, nome text, marca text, referencia_fabricante text, aplicacoes text,
  categoria text, area_nome text, codigo_barras text, quantidade_estoque integer, valor_custo numeric, valor_venda numeric,
  data_ultima_venda date, data_ultima_compra date, ultimo_movimento date, dias_parado integer, capital_parado numeric,
  sem_registro boolean)
language sql stable security invoker set search_path = public as $$
  with acesso as materialized (select coalesce((select m.liberado from public.marketplace_acesso() m), false) as ok),
  -- "hoje" = current_date, igual ao relatório de estoque parado (estoque_classificacao), para os números baterem
  base as (
    select p.*, greatest(p.data_ultima_venda, p.data_ultima_compra) as ult, current_date as hoje
      from public.pecas p
     where (select ok from acesso)
       and p.ativo and p.quantidade_estoque > 0
       and p.filial_id = any (public.get_filiais_permitidas())
  )
  select b.id, b.filial_id, b.codigo, b.nome, b.marca, b.referencia_fabricante, b.aplicacoes,
         b.categoria, ar.nome, b.codigo_barras, b.quantidade_estoque, b.valor_custo, b.valor_venda,
         b.data_ultima_venda, b.data_ultima_compra, b.ult,
         (b.hoje - b.ult)::integer,
         round(b.quantidade_estoque * coalesce(b.valor_custo, 0), 2),
         b.ult is null
    from base b
    left join public.grupo_area ga on ga.categoria = b.categoria and ga.filial_id = b.filial_id
    left join public.areas_peca ar on ar.id = ga.area_id
   where b.ult is null or (b.hoje - b.ult) > greatest(coalesce(p_dias_parado, 365), 0)
   order by round(b.quantidade_estoque * coalesce(b.valor_custo, 0), 2) desc, b.id
$$;

-- 4) segurança das funções novas
alter function public.marketplace_acesso() set search_path = public;
alter function public.marketplace_pecas(integer) set search_path = public;
revoke all on function public.marketplace_acesso() from public, anon;
revoke all on function public.marketplace_pecas(integer) from public, anon;
grant execute on function public.marketplace_acesso() to authenticated;
grant execute on function public.marketplace_pecas(integer) to authenticated;
revoke all on function public.plataforma_definir_marketplace(uuid, boolean) from public, anon;
revoke all on function public.plataforma_marketplace_lista() from public, anon;
grant execute on function public.plataforma_definir_marketplace(uuid, boolean) to authenticated;
grant execute on function public.plataforma_marketplace_lista() to authenticated;

-- 8) usuário logado SEM empresa (cliente só do Marketplace) não recebe plano. Empresas existentes: igual.
--    Chamadas do servidor (sem usuário, auth.uid() nulo) continuam como antes.
create or replace function public.plano_atual()
returns text language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is not null and public.get_user_empresa() is null then null
    else coalesce((select plano from public.assinaturas where empresa_id = public.get_user_empresa()), 'completo')
  end
$$;

create or replace function public.plano_permite(p_minimo text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is null
      or (public.get_user_empresa() is not null
          and coalesce(public.plano_nivel(public.plano_atual()) >= public.plano_nivel(p_minimo), false))
$$;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.meu_plano()'::regprocedure);
  d := regexp_replace(d, '(left\s+join\s+public\.assinaturas\s+a\s+on\s+a\.empresa_id\s*=\s*x\.e)', '\1 where x.e is not null');
  if position('where x.e is not null' in d) = 0 then raise exception 'meu_plano: ajuste não aplicado'; end if;
  execute d;
end $$;
