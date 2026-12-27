-- PDV-002 (2026-12-27) — cancelamento da venda balcão e base da DANFE NFC-e.
-- 1) venda_balcao_cancelar: desfaz a venda inteira numa transação:
--    - peças voltam ao estoque (kardex "estorno"), a não ser que a gestão escolha não devolver (peça com defeito, por exemplo);
--    - o que já foi recebido sai do caixa como estorno (lançamento de saída com a data de hoje) e os títulos ficam cancelados;
--    - a OS da venda fica "cancelada" (o gatilho de comissão já estorna a comissão do vendedor);
--    - NFC-e não autorizada é descartada; NFC-e AUTORIZADA precisa ser cancelada antes na SEFAZ (Notas fiscais).
--    Só a gestão cancela (super_admin, gerencial, gestor). Motivo obrigatório (fica na OS e nos lançamentos).
-- 2) nf_emissoes ganha qrcode_url e url_consulta (vêm do provedor na autorização da NFC-e) para a DANFE NFC-e.
-- 3) atendente pode VER a NFC-e das vendas balcão (para transmitir e imprimir a DANFE no balcão); as demais notas, não.
-- 4) relatorio_vendas passa a contar as vendas canceladas no período.

-- 1) cancelamento
create or replace function public.venda_balcao_cancelar(p_os uuid, p_motivo text, p_devolver_estoque boolean default true)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_role text := public.get_user_role(); o public.ordens_servico%rowtype; v_motivo text := left(trim(coalesce(p_motivo, '')), 300);
  pe record; cr record; v_pecas int := 0; v_estornado numeric := 0; v_titulos int := 0; v_nota text;
begin
  if v_role is null or not (v_role = any (array['super_admin', 'gerencial', 'gestor'])) then
    raise exception 'Só a gestão cancela uma venda.' using errcode = '42501'; end if;
  if length(v_motivo) < 5 then raise exception 'Informe o motivo do cancelamento.'; end if;
  select * into o from public.ordens_servico where id = p_os for update;
  if not found or not (o.filial_id = any (public.get_filiais_permitidas())) then raise exception 'Venda não encontrada.'; end if;
  if coalesce(o.origem, '') <> 'balcao' then raise exception 'Só venda balcão é cancelada por aqui.'; end if;
  if o.status = 'cancelada' then raise exception 'Esta venda já está cancelada.'; end if;
  if o.status <> 'faturada' then raise exception 'A venda não está finalizada.'; end if;

  select status into v_nota from public.nf_emissoes where os_id = p_os and tipo = 'nfce' and status not in ('cancelada', 'descartada') limit 1;
  if v_nota = 'autorizada' then raise exception 'A NFC-e desta venda está autorizada: cancele a nota antes em Notas fiscais (o prazo da SEFAZ é curto).'; end if;
  if v_nota = 'enviando' then raise exception 'A NFC-e desta venda está sendo transmitida. Consulte a nota e tente de novo.'; end if;
  update public.nf_emissoes set status = 'descartada', mensagem = 'Venda cancelada: ' || v_motivo, updated_at = now()
   where os_id = p_os and tipo = 'nfce' and status in ('rascunho', 'pronta', 'rejeitada');

  if coalesce(p_devolver_estoque, true) then
    for pe in select peca_id, quantidade from public.os_pecas where os_id = p_os and peca_id is not null and not coalesce(avulso, false) loop
      perform private.estoque_aplicar(pe.peca_id, pe.quantidade, 'estorno', 'Venda ' || o.numero || ' cancelada: ' || v_motivo, 'os', p_os);
      v_pecas := v_pecas + 1;
    end loop;
  end if;

  for cr in select * from public.contas_receber where os_id = p_os and status <> 'cancelado' for update loop
    if coalesce(cr.valor_pago, 0) > 0 then
      insert into public.movimentacoes_caixa (tipo, categoria, descricao, valor, origem, conta_receber_id, os_id, data_movimentacao, observacoes, filial_id, created_by)
      values ('saida', 'estorno', 'Estorno ' || cr.numero_documento || ' · ' || o.numero || ' (venda cancelada)', cr.valor_pago,
              case when cr.forma_pagamento = 'pix' then 'pix' when cr.forma_pagamento in ('transferencia', 'boleto', 'debito', 'credito', 'parcelado') then 'banco' else 'caixa' end,
              cr.id, p_os, now(), v_motivo, o.filial_id, auth.uid());
      v_estornado := v_estornado + cr.valor_pago;
    end if;
    update public.contas_receber set status = 'cancelado', observacoes = left(coalesce(observacoes || ' · ', '') || 'Venda cancelada: ' || v_motivo, 1000), updated_at = now()
     where id = cr.id;
    v_titulos := v_titulos + 1;
  end loop;

  update public.ordens_servico
     set status = 'cancelada', status_config_id = null, updated_at = now(),
         observacoes_internas = left(coalesce(observacoes_internas || E'\n', '') || 'Cancelada em ' || to_char(now() at time zone public.fuso_da_filial(o.filial_id), 'DD/MM/YYYY HH24:MI')
                                || coalesce(' por ' || (select nome from public.colaboradores where user_id = auth.uid() limit 1), '') || ': ' || v_motivo
                                || case when coalesce(p_devolver_estoque, true) then '' else ' (peças NÃO voltaram ao estoque)' end, 2000)
   where id = p_os;
  return jsonb_build_object('numero', o.numero, 'pecas_devolvidas', v_pecas, 'estornado', v_estornado, 'titulos_cancelados', v_titulos);
end $$;
revoke all on function public.venda_balcao_cancelar(uuid, text, boolean) from public, anon;
grant execute on function public.venda_balcao_cancelar(uuid, text, boolean) to authenticated;

-- 2) dados da DANFE NFC-e
alter table public.nf_emissoes add column if not exists qrcode_url text, add column if not exists url_consulta text;

-- 3) atendente vê a NFC-e das vendas balcão
drop policy if exists nf_emissoes_nfce_atendente on public.nf_emissoes;
create policy nf_emissoes_nfce_atendente on public.nf_emissoes for select to authenticated
  using (tipo = 'nfce' and filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = 'atendente');

-- 4) relatório: vendas canceladas no período
do $$ declare v text := pg_get_functiondef('public.relatorio_vendas(date, date, boolean)'::regprocedure); n text;
begin
  n := replace(v, $a$'consumidor_final', count(*) filter (where cliente_id is null)) from balcao),$a$,
                  $a$'consumidor_final', count(*) filter (where cliente_id is null),
                 'canceladas', (select count(*) from public.ordens_servico c where c.filial_id = any (public.get_filiais_permitidas()) and c.origem = 'balcao' and c.status = 'cancelada'
                                   and c.data_faturamento >= (p_de::timestamp at time zone v_fuso) and c.data_faturamento < ((p_ate + 1)::timestamp at time zone v_fuso))) from balcao),$a$);
  if n = v then raise exception 'relatorio_vendas: texto esperado não encontrado.'; end if;
  execute n;
end $$;

-- 5) a NFC-e guarda as formas de pagamento (vão para a SEFAZ e para a DANFE) e a inscrição estadual do emitente
do $$ declare v text := pg_get_functiondef('public.nf_gerar_nfce(uuid, text)'::regprocedure); n text;
begin
  n := replace(v, $a$'cfop', f.nfe_cfop_padrao, 'csosn', f.nfe_csosn_padrao),
          v_pend,$a$, $a$'cfop', f.nfe_cfop_padrao, 'csosn', f.nfe_csosn_padrao,
                             'emitente_ie', f.inscricao_estadual, 'emitente_uf', f.uf,
                             'pagamentos', (select coalesce(jsonb_agg(jsonb_build_object('forma', cr.forma_pagamento, 'valor', cr.valor_original) order by cr.numero_parcela), '[]'::jsonb)
                                              from public.contas_receber cr where cr.os_id = p_os and cr.status <> 'cancelado')),
          v_pend,$a$);
  if n = v then raise exception 'nf_gerar_nfce: texto esperado não encontrado.'; end if;
  execute n;
end $$;
