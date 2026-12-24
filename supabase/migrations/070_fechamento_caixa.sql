-- F6 (ANL-FIN-001, 2026-12-24) — fechamento de caixa diário.
-- A tabela fechamento_caixa existia sem tela. Ajustes:
--  * data única era no sistema INTEIRO (duas empresas não fechariam o mesmo dia) → única por empresa e tipo;
--  * detalhe por conta (caixa/banco/PIX) e valor contado;
--  * dia fechado bloqueia lançamentos com aquela data (para mexer, a gestão reabre o dia).

alter table public.fechamento_caixa drop constraint if exists fechamento_caixa_data_fechamento_key;
create unique index if not exists fechamento_caixa_filial_data_uk on public.fechamento_caixa (filial_id, tipo, data_fechamento);
alter table public.fechamento_caixa add column if not exists detalhe jsonb;
alter table public.fechamento_caixa add column if not exists reaberto_por uuid references auth.users(id);
alter table public.fechamento_caixa add column if not exists data_reaberto timestamptz;
alter table public.fechamento_caixa add column if not exists motivo_reabertura text;
revoke delete, truncate on public.fechamento_caixa from authenticated, anon;

-- resumo de um dia (no fuso da empresa), por conta
create or replace function public.caixa_resumo(p_data date) returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  v_filial uuid := public.get_user_filial();
  v_fuso text := public.fuso_da_filial(v_filial);
  v_ini timestamptz := (p_data::timestamp) at time zone v_fuso;
  v_fim timestamptz := ((p_data + 1)::timestamp) at time zone v_fuso;
  v_contas jsonb := '[]'::jsonb; c text; v_ant numeric; v_ent numeric; v_sai numeric; f public.fechamento_caixa%rowtype;
  v_cat jsonb;
begin
  foreach c in array array['caixa', 'banco', 'pix'] loop
    -- efeito de cada lançamento na conta c: entrada (+ na origem), saída (− na origem), transferência (− origem, + destino)
    select coalesce(sum(case when m.tipo = 'entrada' and m.origem = c then m.valor
                             when m.tipo = 'saida' and m.origem = c then -m.valor
                             when m.tipo = 'transferencia' and m.origem = c then -m.valor
                             when m.tipo = 'transferencia' and m.destino = c then m.valor else 0 end), 0)
      into v_ant from public.movimentacoes_caixa m where m.data_movimentacao < v_ini;
    select coalesce(sum(case when (m.tipo = 'entrada' and m.origem = c) or (m.tipo = 'transferencia' and m.destino = c) then m.valor else 0 end), 0),
           coalesce(sum(case when (m.tipo = 'saida' and m.origem = c) or (m.tipo = 'transferencia' and m.origem = c) then m.valor else 0 end), 0)
      into v_ent, v_sai from public.movimentacoes_caixa m where m.data_movimentacao >= v_ini and m.data_movimentacao < v_fim;
    v_contas := v_contas || jsonb_build_object('conta', c, 'anterior', round(v_ant, 2), 'entradas', round(v_ent, 2), 'saidas', round(v_sai, 2), 'saldo', round(v_ant + v_ent - v_sai, 2));
  end loop;
  select coalesce(jsonb_object_agg(tipo || ':' || coalesce(categoria, 'outros'), total), '{}'::jsonb) into v_cat
    from (select tipo, categoria, round(sum(valor), 2) total from public.movimentacoes_caixa m
           where m.data_movimentacao >= v_ini and m.data_movimentacao < v_fim and m.tipo in ('entrada', 'saida') group by 1, 2) x;
  select * into f from public.fechamento_caixa where filial_id = v_filial and tipo = 'diario' and data_fechamento = p_data;
  return jsonb_build_object('data', p_data, 'contas', v_contas, 'categorias', v_cat,
    'lancamentos', (select count(*) from public.movimentacoes_caixa m where m.data_movimentacao >= v_ini and m.data_movimentacao < v_fim),
    'fechamento', case when f.id is null then null else to_jsonb(f) end);
end $$;
revoke all on function public.caixa_resumo(date) from public, anon;
grant execute on function public.caixa_resumo(date) to authenticated;

-- fechar o dia: grava os saldos do sistema e o valor contado na gaveta (caixa); diferença = contado − sistema
create or replace function public.caixa_fechar(p_data date, p_contado numeric, p_obs text default null) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_filial uuid := public.get_user_filial(); r jsonb; v_caixa jsonb; f public.fechamento_caixa%rowtype; v_id uuid;
  v_ent numeric; v_sai numeric; v_ant numeric; v_fim numeric;
begin
  if public.get_user_role() is null or public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor', 'financeiro']) then
    raise exception 'Só a gestão e o financeiro fecham o caixa.';
  end if;
  if p_data > (now() at time zone public.fuso_da_filial(v_filial))::date then raise exception 'Não dá para fechar um dia futuro.'; end if;
  if p_contado is null or p_contado < 0 then raise exception 'Informe o valor contado no caixa.'; end if;
  select * into f from public.fechamento_caixa where filial_id = v_filial and tipo = 'diario' and data_fechamento = p_data for update;
  if found and f.status = 'fechado' then raise exception 'Este dia já está fechado.'; end if;
  r := public.caixa_resumo(p_data);
  select x into v_caixa from jsonb_array_elements(r->'contas') x where x->>'conta' = 'caixa';
  -- os totais do fechamento são da GAVETA (dinheiro), que é o que se conta; banco e PIX ficam no detalhe
  -- (saldo_final e diferenca_caixa são colunas calculadas pelo banco a partir destes totais)
  v_ant := (v_caixa->>'anterior')::numeric; v_ent := (v_caixa->>'entradas')::numeric; v_sai := (v_caixa->>'saidas')::numeric; v_fim := (v_caixa->>'saldo')::numeric;
  if f.id is null then
    insert into public.fechamento_caixa (filial_id, data_fechamento, tipo, saldo_anterior, total_entradas, total_saidas, entradas_os, entradas_outros,
        saidas_fornecedores, saidas_salarios, saidas_impostos, saidas_despesas, saldo_fisico_informado, status, fechado_por, data_fechado, observacoes, detalhe)
    values (v_filial, p_data, 'diario', v_ant, v_ent, v_sai,
        -- divisão por categoria fica no detalhe (todas as contas); aqui só os totais da gaveta
        v_ent, 0, 0, 0, 0, v_sai,
        p_contado, 'fechado', auth.uid(), now(), nullif(trim(p_obs), ''), r)
    returning id into v_id;
  else
    update public.fechamento_caixa set saldo_anterior = v_ant, total_entradas = v_ent, total_saidas = v_sai,
        saldo_fisico_informado = p_contado, status = 'fechado',
        fechado_por = auth.uid(), data_fechado = now(), observacoes = coalesce(nullif(trim(p_obs), ''), observacoes), detalhe = r
     where id = f.id returning id into v_id;
  end if;
  return jsonb_build_object('id', v_id, 'sistema_caixa', (v_caixa->>'saldo')::numeric, 'contado', p_contado, 'diferenca', round(p_contado - (v_caixa->>'saldo')::numeric, 2));
end $$;
revoke all on function public.caixa_fechar(date, numeric, text) from public, anon;
grant execute on function public.caixa_fechar(date, numeric, text) to authenticated;

-- reabrir (só gestão), com motivo
create or replace function public.caixa_reabrir(p_data date, p_motivo text) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if public.get_user_role() is null or public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor']) then
    raise exception 'Só a gestão reabre o caixa.';
  end if;
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Informe o motivo da reabertura.'; end if;
  update public.fechamento_caixa set status = 'reaberto', reaberto_por = auth.uid(), data_reaberto = now(), motivo_reabertura = trim(p_motivo)
   where filial_id = public.get_user_filial() and tipo = 'diario' and data_fechamento = p_data and status = 'fechado';
  if not found then raise exception 'Este dia não está fechado.'; end if;
end $$;
revoke all on function public.caixa_reabrir(date, text) from public, anon;
grant execute on function public.caixa_reabrir(date, text) to authenticated;

-- dia fechado: não aceita lançamento novo, alteração nem exclusão com aquela data
create or replace function public.caixa_dia_esta_fechado(p_quando timestamptz, p_filial uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.fechamento_caixa fc
                  where fc.filial_id = coalesce(p_filial, public.get_user_filial()) and fc.tipo = 'diario' and fc.status = 'fechado'
                    and fc.data_fechamento = (p_quando at time zone public.fuso_da_filial(coalesce(p_filial, public.get_user_filial())))::date)
$$;
revoke all on function public.caixa_dia_esta_fechado(timestamptz, uuid) from public, anon, authenticated;

create or replace function public.caixa_bloqueia_dia_fechado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    if public.caixa_dia_esta_fechado(old.data_movimentacao, old.filial_id) then
      raise exception 'O caixa de % está fechado. Reabra o dia (gestão) para alterar.', to_char(old.data_movimentacao at time zone 'America/Sao_Paulo', 'DD/MM/YYYY');
    end if;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    if public.caixa_dia_esta_fechado(new.data_movimentacao, new.filial_id) then
      raise exception 'O caixa de % está fechado. Reabra o dia (gestão) para lançar.', to_char(new.data_movimentacao at time zone 'America/Sao_Paulo', 'DD/MM/YYYY');
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke all on function public.caixa_bloqueia_dia_fechado() from public, anon, authenticated;
drop trigger if exists trg_caixa_dia_fechado on public.movimentacoes_caixa;
create trigger trg_caixa_dia_fechado before insert or update or delete on public.movimentacoes_caixa
  for each row execute function public.caixa_bloqueia_dia_fechado();
