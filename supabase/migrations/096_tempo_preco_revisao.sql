-- TEMPO-001 / PRECO-002 — correções do code review (2026-12-25).
-- 1) servicos_estatisticas: uma chamada só (jsonb), sem paginação instável; preço só de OS concluídas/faturadas;
--    tempo real só de serviços concluídos em OS não canceladas.
-- 2) aplicar_*: pula o serviço se o valor atual mudou desde que a lista foi aberta (campo "anterior").
-- 3) desfazer_*: só lotes das últimas 24 h.
-- 4) a origem 'informado' preenchida em massa pela 094 volta a "sem origem" (não foi escolha do usuário).
drop function if exists public.servicos_estatisticas();
create or replace function public.servicos_estatisticas()
returns jsonb language sql stable security invoker set search_path = public as $$
  with base as (
    select o.servico_id, v.tipo_veiculo, o.valor_unitario, o.tempo_real, o.status st_serv, os.status st_os,
           coalesce(os.data_abertura, os.created_at) quando
    from os_servicos o
    join ordens_servico os on os.id = o.os_id
    left join veiculos v on v.id = os.veiculo_id
    where o.servico_id is not null and os.status <> 'cancelada'
  ), agg as (
    select servico_id, case when grouping(tipo_veiculo) = 1 then 'todos' else coalesce(tipo_veiculo, 'sem_tipo') end tipo,
      count(*) filter (where valor_unitario > 0 and st_os in ('concluida', 'faturada') and quando > now() - interval '24 months') n_preco,
      round((percentile_cont(0.5) within group (order by valor_unitario)
        filter (where valor_unitario > 0 and st_os in ('concluida', 'faturada') and quando > now() - interval '24 months'))::numeric, 2) preco_mediano,
      count(*) filter (where st_serv = 'concluido' and tempo_real between 0.05 and 24) n_real,
      round((percentile_cont(0.5) within group (order by tempo_real)
        filter (where st_serv = 'concluido' and tempo_real between 0.05 and 24))::numeric, 2) tempo_real_mediano
    from base
    group by grouping sets ((servico_id, tipo_veiculo), (servico_id))
  )
  select coalesce(jsonb_agg(jsonb_build_object('s', servico_id, 't', tipo, 'np', n_preco, 'pm', preco_mediano, 'nr', n_real, 'tr', tempo_real_mediano)), '[]'::jsonb)
  from agg
$$;
revoke all on function public.servicos_estatisticas() from public, anon;
grant execute on function public.servicos_estatisticas() to authenticated;

do $$
declare d text;
begin
  -- aplicar_precos_sugeridos: pula se o preço mudou
  d := pg_get_functiondef('public.aplicar_precos_sugeridos(jsonb)'::regprocedure);
  d := replace(d, 'declare v_lote uuid := gen_random_uuid(); v_item jsonb; v_serv record; v_novo numeric; v_n int := 0;',
                  'declare v_lote uuid := gen_random_uuid(); v_item jsonb; v_serv record; v_novo numeric; v_n int := 0; v_pulados int := 0;');
  d := replace(d, E'    if not found then raise exception ''Serviço não encontrado''; end if;\n    insert into catalogo_precos_historico',
                  E'    if not found then raise exception ''Serviço não encontrado''; end if;\n    if v_item ? ''anterior'' and coalesce(v_serv.valor_venda, 0) <> coalesce((v_item->>''anterior'')::numeric, 0) then v_pulados := v_pulados + 1; continue; end if;\n    insert into catalogo_precos_historico');
  d := replace(d, $r$return jsonb_build_object('lote', v_lote, 'alterados', v_n);$r$, $r$return jsonb_build_object('lote', v_lote, 'alterados', v_n, 'pulados', v_pulados);$r$);
  if position('v_pulados := v_pulados + 1' in d) = 0 or position($r$'pulados', v_pulados$r$ in d) = 0 then raise exception 'patch preço falhou'; end if;
  execute d;

  d := pg_get_functiondef('public.aplicar_tempos_sugeridos(jsonb)'::regprocedure);
  d := replace(d, 'declare v_lote uuid := gen_random_uuid(); v_item jsonb; v_serv record; v_novo numeric; v_origem text; v_n int := 0;',
                  'declare v_lote uuid := gen_random_uuid(); v_item jsonb; v_serv record; v_novo numeric; v_origem text; v_n int := 0; v_pulados int := 0;');
  d := replace(d, E'    if not found then raise exception ''Serviço não encontrado''; end if;\n    insert into catalogo_tempos_historico',
                  E'    if not found then raise exception ''Serviço não encontrado''; end if;\n    if v_item ? ''anterior'' and coalesce(v_serv.tempo_padrao, 0) <> coalesce((v_item->>''anterior'')::numeric, 0) then v_pulados := v_pulados + 1; continue; end if;\n    insert into catalogo_tempos_historico');
  d := replace(d, $r$return jsonb_build_object('lote', v_lote, 'alterados', v_n);$r$, $r$return jsonb_build_object('lote', v_lote, 'alterados', v_n, 'pulados', v_pulados);$r$);
  if position('v_pulados := v_pulados + 1' in d) = 0 or position($r$'pulados', v_pulados$r$ in d) = 0 then raise exception 'patch tempo falhou'; end if;
  execute d;

  -- desfazer só nas últimas 24 h
  d := pg_get_functiondef('public.desfazer_precos_sugeridos(uuid)'::regprocedure);
  d := replace(d, 'where lote = p_lote and desfeito_em is null and', $r$where lote = p_lote and desfeito_em is null and criado_em > now() - interval '24 hours' and$r$);
  if position('24 hours' in d) = 0 then raise exception 'patch desfazer preço falhou'; end if;
  execute d;
  d := pg_get_functiondef('public.desfazer_tempos_sugeridos(uuid)'::regprocedure);
  d := replace(d, 'where lote = p_lote and desfeito_em is null and', $r$where lote = p_lote and desfeito_em is null and criado_em > now() - interval '24 hours' and$r$);
  if position('24 hours' in d) = 0 then raise exception 'patch desfazer tempo falhou'; end if;
  execute d;
end $$;

update public.catalogo_servicos set tempo_origem = null where tempo_origem = 'informado';
