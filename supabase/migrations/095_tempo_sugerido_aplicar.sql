-- TEMPO-001 (2026-12-25) — aplicar o tempo sugerido no catálogo, com histórico e desfazer (mesmo esquema do PRECO-002).
-- Só muda catalogo_servicos.tempo_padrao/tempo_origem dos serviços escolhidos. OS e orçamentos gravados não mudam.
create table if not exists public.catalogo_tempos_historico (
  id uuid primary key default gen_random_uuid(),
  lote uuid not null,
  filial_id uuid not null references public.filiais(id),
  servico_id uuid not null references public.catalogo_servicos(id),
  tempo_anterior numeric,
  origem_anterior text,
  tempo_novo numeric not null,
  origem_nova text not null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  desfeito_em timestamptz
);
create index if not exists catalogo_tempos_historico_filial_idx on public.catalogo_tempos_historico (filial_id, criado_em desc);
alter table public.catalogo_tempos_historico enable row level security;
drop policy if exists catalogo_tempos_historico_select on public.catalogo_tempos_historico;
create policy catalogo_tempos_historico_select on public.catalogo_tempos_historico for select
  using (filial_id = any (get_filiais_permitidas()));

create or replace function public.aplicar_tempos_sugeridos(p_itens jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_lote uuid := gen_random_uuid(); v_item jsonb; v_serv record; v_novo numeric; v_origem text; v_n int := 0;
begin
  if not (coalesce(get_user_role(), '') = any (array['super_admin','gerencial','gestor'])) then
    raise exception 'Sem permissão para alterar o catálogo';
  end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then raise exception 'Nenhum serviço escolhido'; end if;
  if jsonb_array_length(p_itens) > 2000 then raise exception 'Muitos serviços de uma vez'; end if;
  for v_item in select * from jsonb_array_elements(p_itens) loop
    v_novo := round((v_item->>'tempo')::numeric, 2);
    v_origem := v_item->>'origem';
    if v_novo is null or v_novo <= 0 or v_novo > 100 then raise exception 'Tempo inválido'; end if;
    if v_origem not in ('preco', 'real', 'informado') then raise exception 'Origem inválida'; end if;
    select id, filial_id, tempo_padrao, tempo_origem into v_serv from catalogo_servicos
      where id = (v_item->>'id')::uuid and filial_id = any (get_filiais_permitidas()) for update;
    if not found then raise exception 'Serviço não encontrado'; end if;
    insert into catalogo_tempos_historico (lote, filial_id, servico_id, tempo_anterior, origem_anterior, tempo_novo, origem_nova)
      values (v_lote, v_serv.filial_id, v_serv.id, v_serv.tempo_padrao, v_serv.tempo_origem, v_novo, v_origem);
    update catalogo_servicos set tempo_padrao = v_novo, tempo_origem = v_origem, updated_at = now() where id = v_serv.id;
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('lote', v_lote, 'alterados', v_n);
end $$;

create or replace function public.desfazer_tempos_sugeridos(p_lote uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_h record; v_n int := 0;
begin
  if not (coalesce(get_user_role(), '') = any (array['super_admin','gerencial','gestor'])) then
    raise exception 'Sem permissão para alterar o catálogo';
  end if;
  for v_h in select * from catalogo_tempos_historico
    where lote = p_lote and desfeito_em is null and filial_id = any (get_filiais_permitidas()) for update loop
    update catalogo_servicos set tempo_padrao = coalesce(v_h.tempo_anterior, 0), tempo_origem = v_h.origem_anterior, updated_at = now()
      where id = v_h.servico_id and tempo_padrao = v_h.tempo_novo;
    if found then v_n := v_n + 1; end if;
    update catalogo_tempos_historico set desfeito_em = now() where id = v_h.id;
  end loop;
  return jsonb_build_object('revertidos', v_n);
end $$;

revoke all on function public.aplicar_tempos_sugeridos(jsonb) from public, anon;
revoke all on function public.desfazer_tempos_sugeridos(uuid) from public, anon;
grant execute on function public.aplicar_tempos_sugeridos(jsonb) to authenticated;
grant execute on function public.desfazer_tempos_sugeridos(uuid) to authenticated;
