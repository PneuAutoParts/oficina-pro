-- F5 (ANL-FIN-001, 2026-12-24) — faturamento da OS com forma de pagamento e parcelas, numa transação só.
-- Antes: o navegador criava UM título com vencimento no dia (sem forma, sem parcelas) e depois mudava o status;
-- se o 2º passo falhasse ficava título sem OS faturada (ou o contrário).
-- os_faturar(os, parcelas[{vencimento, valor, forma, recebido}]):
--  * só OS concluída e sem títulos ativos; soma das parcelas = total da OS (até 24 parcelas);
--  * cria os títulos CR-… (parcela i/n, 1ª é a "pai"), marca a OS como faturada (gatilho de comissão continua);
--  * parcelas marcadas como "recebido" já entram como recebidas (financeiro_baixar: caixa/PIX/banco).
-- security invoker: vale a RLS de quem fatura.

create or replace function public.os_faturar(p_os uuid, p_parcelas jsonb, p_obs text default null)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  o public.ordens_servico%rowtype; v_n int; v_soma numeric := 0; v_i int := 0; p jsonb; v_id uuid; v_pai uuid := null;
  v_recebidos int := 0; v_venc date; v_valor numeric; v_forma text;
  v_formas text[] := array['dinheiro', 'pix', 'debito', 'credito', 'boleto', 'transferencia', 'cheque', 'parcelado'];
begin
  select * into o from public.ordens_servico where id = p_os for update;
  if not found then raise exception 'OS não encontrada.'; end if;
  if o.status <> 'concluida' then raise exception 'Só OS concluída pode ser faturada (está "%").', o.status; end if;
  if exists (select 1 from public.contas_receber c where c.os_id = p_os and c.status <> 'cancelado') then
    raise exception 'Esta OS já tem títulos a receber.';
  end if;
  if jsonb_typeof(coalesce(p_parcelas, '[]'::jsonb)) <> 'array' then raise exception 'Parcelas inválidas.'; end if;
  v_n := jsonb_array_length(coalesce(p_parcelas, '[]'::jsonb));
  if v_n > 24 then raise exception 'No máximo 24 parcelas.'; end if;
  if coalesce(o.total_geral, 0) > 0 and v_n = 0 then raise exception 'Informe ao menos uma parcela.'; end if;
  select coalesce(sum((x->>'valor')::numeric), 0) into v_soma from jsonb_array_elements(coalesce(p_parcelas, '[]'::jsonb)) x;
  if abs(round(v_soma, 2) - round(coalesce(o.total_geral, 0), 2)) > 0.01 then
    raise exception 'A soma das parcelas (%) é diferente do total da OS (%).', round(v_soma, 2), round(coalesce(o.total_geral, 0), 2);
  end if;

  for p in select * from jsonb_array_elements(coalesce(p_parcelas, '[]'::jsonb)) loop
    v_i := v_i + 1;
    v_venc := (p->>'vencimento')::date; v_valor := round((p->>'valor')::numeric, 2); v_forma := coalesce(nullif(p->>'forma', ''), 'pix');
    if v_venc is null then raise exception 'Parcela % sem vencimento.', v_i; end if;
    if v_valor is null or v_valor <= 0 then raise exception 'Parcela % com valor inválido.', v_i; end if;
    if not (v_forma = any (v_formas)) then raise exception 'Forma de pagamento inválida: %.', v_forma; end if;
    insert into public.contas_receber (os_id, cliente_id, numero_documento, descricao, valor_original, valor_pago, valor_desconto, valor_juros, valor_multa,
                                       data_emissao, data_vencimento, status, forma_pagamento, numero_parcela, total_parcelas, parcela_pai_id, observacoes, filial_id)
    values (p_os, o.cliente_id, public.proximo_numero_doc('CR', o.filial_id),
            o.numero || case when v_n > 1 then ' · parcela ' || v_i || '/' || v_n else '' end,
            v_valor, 0, 0, 0, 0, (now() at time zone public.fuso_da_filial(o.filial_id))::date, v_venc, 'pendente', v_forma,
            v_i, v_n, v_pai, nullif(trim(p_obs), ''), o.filial_id)
    returning id into v_id;
    if v_pai is null then v_pai := v_id; end if;
    if coalesce((p->>'recebido')::boolean, false) then
      perform public.financeiro_baixar('receber', v_id, v_valor, v_forma, least(v_venc, (now() at time zone public.fuso_da_filial(o.filial_id))::date));
      v_recebidos := v_recebidos + 1;
    end if;
  end loop;

  update public.ordens_servico set status = 'faturada', status_config_id = null, data_faturamento = now(), updated_at = now() where id = p_os;
  return jsonb_build_object('titulos', v_n, 'recebidos', v_recebidos);
end $$;
revoke all on function public.os_faturar(uuid, jsonb, text) from public, anon;
grant execute on function public.os_faturar(uuid, jsonb, text) to authenticated;

-- título a receber AVULSO (sem OS: venda de balcão, acordo, serviço de terceiro…), com as mesmas parcelas
create or replace function public.receber_criar_titulo(p_cliente uuid, p_descricao text, p_parcelas jsonb, p_obs text default null)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  v_n int; v_i int := 0; p jsonb; v_id uuid; v_pai uuid := null; v_recebidos int := 0; v_venc date; v_valor numeric; v_forma text;
  v_filial uuid := public.get_user_filial();
  v_formas text[] := array['dinheiro', 'pix', 'debito', 'credito', 'boleto', 'transferencia', 'cheque', 'parcelado'];
begin
  if p_cliente is null then raise exception 'Escolha o cliente.'; end if;
  if coalesce(trim(p_descricao), '') = '' then raise exception 'Informe a descrição.'; end if;
  if jsonb_typeof(coalesce(p_parcelas, '[]'::jsonb)) <> 'array' then raise exception 'Parcelas inválidas.'; end if;
  v_n := jsonb_array_length(p_parcelas);
  if v_n < 1 or v_n > 24 then raise exception 'De 1 a 24 parcelas.'; end if;
  for p in select * from jsonb_array_elements(p_parcelas) loop
    v_i := v_i + 1;
    v_venc := (p->>'vencimento')::date; v_valor := round((p->>'valor')::numeric, 2); v_forma := coalesce(nullif(p->>'forma', ''), 'pix');
    if v_venc is null or v_valor is null or v_valor <= 0 then raise exception 'Parcela % inválida.', v_i; end if;
    if not (v_forma = any (v_formas)) then raise exception 'Forma de pagamento inválida: %.', v_forma; end if;
    insert into public.contas_receber (cliente_id, numero_documento, descricao, valor_original, valor_pago, valor_desconto, valor_juros, valor_multa,
                                       data_emissao, data_vencimento, status, forma_pagamento, numero_parcela, total_parcelas, parcela_pai_id, observacoes)
    values (p_cliente, public.proximo_numero_doc('CR'), left(trim(p_descricao), 150) || case when v_n > 1 then ' · parcela ' || v_i || '/' || v_n else '' end,
            v_valor, 0, 0, 0, 0, (now() at time zone public.fuso_da_filial(v_filial))::date, v_venc, 'pendente', v_forma, v_i, v_n, v_pai, nullif(trim(p_obs), ''))
    returning id into v_id;
    if v_pai is null then v_pai := v_id; end if;
    if coalesce((p->>'recebido')::boolean, false) then
      perform public.financeiro_baixar('receber', v_id, v_valor, v_forma, least(v_venc, (now() at time zone public.fuso_da_filial(v_filial))::date));
      v_recebidos := v_recebidos + 1;
    end if;
  end loop;
  return jsonb_build_object('titulos', v_n, 'recebidos', v_recebidos);
end $$;
revoke all on function public.receber_criar_titulo(uuid, text, jsonb, text) from public, anon;
grant execute on function public.receber_criar_titulo(uuid, text, jsonb, text) to authenticated;
