-- PRECO-002 (2026-12-25) — botão "Aplicar o preço sugerido" no catálogo, com histórico e desfazer.
-- Só muda catalogo_servicos.valor_venda dos serviços escolhidos pelo usuário; OS e orçamentos gravados não mudam.
-- Mesma permissão de quem edita o catálogo (super_admin / gerencial / gestor, na própria filial).
create table if not exists public.catalogo_precos_historico (
  id uuid primary key default gen_random_uuid(),
  lote uuid not null,
  filial_id uuid not null references public.filiais(id),
  servico_id uuid not null references public.catalogo_servicos(id),
  valor_anterior numeric,
  valor_novo numeric not null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  desfeito_em timestamptz
);
create index if not exists catalogo_precos_historico_filial_idx on public.catalogo_precos_historico (filial_id, criado_em desc);
alter table public.catalogo_precos_historico enable row level security;
drop policy if exists catalogo_precos_historico_select on public.catalogo_precos_historico;
create policy catalogo_precos_historico_select on public.catalogo_precos_historico for select
  using (filial_id = any (get_filiais_permitidas()));
-- sem política de escrita: só pelas funções abaixo

create or replace function public.aplicar_precos_sugeridos(p_itens jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_lote uuid := gen_random_uuid(); v_item jsonb; v_serv record; v_novo numeric; v_n int := 0;
begin
  if not (coalesce(get_user_role(), '') = any (array['super_admin','gerencial','gestor'])) then
    raise exception 'Sem permissão para alterar preços do catálogo';
  end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then raise exception 'Nenhum serviço escolhido'; end if;
  if jsonb_array_length(p_itens) > 2000 then raise exception 'Muitos serviços de uma vez'; end if;
  for v_item in select * from jsonb_array_elements(p_itens) loop
    v_novo := round((v_item->>'valor')::numeric, 2);
    if v_novo is null or v_novo <= 0 or v_novo > 1000000 then raise exception 'Valor inválido'; end if;
    select id, filial_id, valor_venda into v_serv from catalogo_servicos
      where id = (v_item->>'id')::uuid and filial_id = any (get_filiais_permitidas()) for update;
    if not found then raise exception 'Serviço não encontrado'; end if;
    insert into catalogo_precos_historico (lote, filial_id, servico_id, valor_anterior, valor_novo)
      values (v_lote, v_serv.filial_id, v_serv.id, v_serv.valor_venda, v_novo);
    update catalogo_servicos set valor_venda = v_novo, updated_at = now() where id = v_serv.id;
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('lote', v_lote, 'alterados', v_n);
end $$;

create or replace function public.desfazer_precos_sugeridos(p_lote uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_h record; v_n int := 0;
begin
  if not (coalesce(get_user_role(), '') = any (array['super_admin','gerencial','gestor'])) then
    raise exception 'Sem permissão para alterar preços do catálogo';
  end if;
  for v_h in select * from catalogo_precos_historico
    where lote = p_lote and desfeito_em is null and filial_id = any (get_filiais_permitidas()) for update loop
    -- só volta se ninguém mudou o preço depois
    update catalogo_servicos set valor_venda = v_h.valor_anterior, updated_at = now()
      where id = v_h.servico_id and valor_venda = v_h.valor_novo;
    if found then v_n := v_n + 1; end if;
    update catalogo_precos_historico set desfeito_em = now() where id = v_h.id;
  end loop;
  return jsonb_build_object('revertidos', v_n);
end $$;

revoke all on function public.aplicar_precos_sugeridos(jsonb) from public, anon;
revoke all on function public.desfazer_precos_sugeridos(uuid) from public, anon;
grant execute on function public.aplicar_precos_sugeridos(jsonb) to authenticated;
grant execute on function public.desfazer_precos_sugeridos(uuid) to authenticated;
