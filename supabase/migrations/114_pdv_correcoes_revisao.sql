-- PDV-004 (2026-12-27) — correções da revisão de código do PDV (cancelamento, devolução, NFC-e, DRE).
-- 1+2) Devolução paga pelo caixa agora também diminui o valor pago dos títulos (antes: só lançava a saída).
--      Assim um cancelamento depois não devolve de novo, e as formas de pagamento da NFC-e e do relatório
--      batem com o novo total.
-- 3) "Refazer" de uma NFC-e (rejeitada, por exemplo) gera NFC-e de novo, com o mesmo CPF (antes virava NF-e).
-- 4) Peça devolvida ou cancelada SEM voltar ao estoque: o custo fica registrado como perda e entra no DRE
--    (despesa "Perda de peças (devolução)"). Antes sumia das contas.
-- 5) Parcelas em aberto no CARTÃO (quem paga é a operadora) só são abatidas quando a devolução é estorno no cartão;
--    a função devolve quanto estornar na maquininha.
-- 6) DRE pelo regime de caixa: estornos e devoluções (saídas "estorno") diminuem a receita.

alter table public.venda_devolucoes add column if not exists tipo text not null default 'devolucao' check (tipo in ('devolucao', 'cancelamento')),
  add column if not exists custo_perda numeric(12,2) not null default 0;
alter table public.venda_devolucao_itens add column if not exists valor_custo numeric(12,4), add column if not exists voltou_estoque boolean not null default true;

create or replace function public.venda_balcao_devolver(p_os uuid, p_itens jsonb, p_motivo text, p_devolver_estoque boolean default true, p_forma text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_role text := public.get_user_role(); o public.ordens_servico%rowtype; v_motivo text := left(trim(coalesce(p_motivo, '')), 300);
  it jsonb; pe public.os_pecas%rowtype; v_q numeric; v_bruto numeric := 0; v_desc numeric; v_valor numeric; v_dev uuid; v_nota text;
  v_rest numeric; v_abat numeric := 0; v_caixa numeric := 0; cr record; v_a numeric; v_forma text; v_novo_pecas numeric; v_novo_desc numeric;
  v_ids uuid[] := '{}'; v_cartao numeric := 0; v_perda numeric := 0; v_pg numeric;
begin
  if v_role is null or not (v_role = any (array['super_admin', 'gerencial', 'gestor'])) then
    raise exception 'Só a gestão faz devolução.' using errcode = '42501'; end if;
  if length(v_motivo) < 5 then raise exception 'Informe o motivo da devolução.'; end if;
  if jsonb_typeof(coalesce(p_itens, 'null'::jsonb)) <> 'array' or jsonb_array_length(p_itens) = 0 then raise exception 'Escolha o que vai ser devolvido.'; end if;
  if p_forma is not null and p_forma not in ('dinheiro', 'pix', 'debito', 'credito', 'transferencia') then raise exception 'Forma de devolução inválida.'; end if;
  select * into o from public.ordens_servico where id = p_os for update;
  if not found or not (o.filial_id = any (public.get_filiais_permitidas())) then raise exception 'Venda não encontrada.'; end if;
  if coalesce(o.origem, '') <> 'balcao' then raise exception 'Devolução por aqui é só de venda balcão.'; end if;
  if o.status <> 'faturada' then raise exception 'Só venda finalizada (e não cancelada) aceita devolução.'; end if;
  select status into v_nota from public.nf_emissoes where os_id = p_os and tipo = 'nfce' and status not in ('cancelada', 'descartada') limit 1;
  if v_nota = 'enviando' then raise exception 'A NFC-e desta venda está sendo transmitida. Consulte a nota e tente de novo.'; end if;

  -- confere os itens e calcula o valor bruto devolvido
  for it in select * from jsonb_array_elements(p_itens) loop
    v_q := (it->>'quantidade')::numeric;
    if v_q is null or v_q <= 0 then continue; end if;
    select * into pe from public.os_pecas where id = nullif(it->>'os_peca_id', '')::uuid and os_id = p_os for update;
    if not found then raise exception 'Item não encontrado nesta venda.'; end if;
    if (nullif(it->>'os_peca_id', '')::uuid) = any (v_ids) then raise exception 'Item repetido na devolução.'; end if;
    if v_q > pe.quantidade then raise exception 'Quantidade a devolver de "%" maior que a vendida (%).', pe.nome_peca, pe.quantidade; end if;
    v_ids := v_ids || pe.id;
    v_bruto := v_bruto + round(v_q * pe.valor_unitario, 2);
  end loop;
  if array_length(v_ids, 1) is null then raise exception 'Informe a quantidade a devolver.'; end if;
  -- devolver tudo de tudo = cancelar a venda
  if not exists (select 1 from public.os_pecas x where x.os_id = p_os
                  and not exists (select 1 from jsonb_array_elements(p_itens) j where nullif(j->>'os_peca_id', '')::uuid = x.id and (j->>'quantidade')::numeric >= x.quantidade)) then
    raise exception 'Para devolver a venda inteira, use Cancelar venda.'; end if;
  v_desc := case when coalesce(o.total_pecas, 0) > 0 then round(coalesce(o.desconto, 0) * v_bruto / o.total_pecas, 2) else 0 end;
  v_valor := round(v_bruto - v_desc, 2);

  insert into public.venda_devolucoes (filial_id, os_id, motivo, valor, forma_reembolso, devolveu_estoque)
  values (o.filial_id, p_os, v_motivo, v_valor, p_forma, coalesce(p_devolver_estoque, true)) returning id into v_dev;

  for it in select * from jsonb_array_elements(p_itens) loop
    v_q := (it->>'quantidade')::numeric;
    if v_q is null or v_q <= 0 then continue; end if;
    select * into pe from public.os_pecas where id = (it->>'os_peca_id')::uuid;
    insert into public.venda_devolucao_itens (devolucao_id, filial_id, os_peca_id, peca_id, nome, quantidade, valor_unitario, valor_total, valor_custo, voltou_estoque)
    values (v_dev, o.filial_id, pe.id, pe.peca_id, pe.nome_peca, v_q, pe.valor_unitario, round(v_q * pe.valor_unitario, 2), pe.valor_custo,
            coalesce(p_devolver_estoque, true) and pe.peca_id is not null and not coalesce(pe.avulso, false));
    if not coalesce(p_devolver_estoque, true) and pe.valor_custo is not null then v_perda := v_perda + round(v_q * pe.valor_custo, 2); end if;
    if coalesce(p_devolver_estoque, true) and pe.peca_id is not null and not coalesce(pe.avulso, false) then
      perform private.estoque_aplicar(pe.peca_id, v_q, 'estorno', 'Devolução da venda ' || o.numero || ': ' || v_motivo, 'os', p_os);
    end if;
    if v_q = pe.quantidade then
      delete from public.os_pecas where id = pe.id;
    else
      update public.os_pecas set quantidade = pe.quantidade - v_q, subtotal = round((pe.quantidade - v_q) * pe.valor_unitario, 2) where id = pe.id;
    end if;
  end loop;

  v_novo_pecas := round(coalesce(o.total_pecas, 0) - v_bruto, 2);
  v_novo_desc := round(coalesce(o.desconto, 0) - v_desc, 2);
  update public.ordens_servico set total_pecas = v_novo_pecas, desconto = v_novo_desc, total_geral = round(coalesce(total_mao_obra, 0) + v_novo_pecas - v_novo_desc, 2), updated_at = now(),
         observacoes_internas = left(coalesce(observacoes_internas || E'\n', '') || 'Devolução em ' || to_char(now() at time zone public.fuso_da_filial(o.filial_id), 'DD/MM/YYYY HH24:MI')
                                || ' de R$ ' || to_char(v_valor, 'FM999G999G990D00') || ': ' || v_motivo, 2000)
   where id = p_os;

  -- dinheiro: abate o que está em aberto; o resto volta pelo caixa
  -- forma da devolução: a escolhida ou a do primeiro pagamento da venda
  v_forma := coalesce(p_forma, (select forma_pagamento from public.contas_receber where os_id = p_os and status <> 'cancelado' order by numero_parcela limit 1), 'dinheiro');
  v_rest := v_valor;
  -- 1) parcelas em aberto que o CLIENTE deve (boleto, crediário, cheque...): abate primeiro;
  -- 2) parcelas em aberto no CARTÃO (quem paga é a operadora): só abate quando a devolução é estorno no cartão
  for cr in select * from public.contas_receber where os_id = p_os and status in ('pendente', 'parcial', 'atrasado') and valor_saldo > 0
               and (forma_pagamento not in ('credito', 'debito') or v_forma in ('credito', 'debito'))
             order by (forma_pagamento in ('credito', 'debito')), numero_parcela desc nulls last, data_vencimento desc for update loop
    exit when v_rest <= 0;
    v_a := least(cr.valor_saldo, v_rest);
    update public.contas_receber set valor_original = valor_original - v_a,
           status = case when cr.valor_saldo - v_a > 0.009 then cr.status when coalesce(cr.valor_pago, 0) > 0 then 'pago' else 'cancelado' end,
           observacoes = left(coalesce(observacoes || ' · ', '') || 'Devolução: -' || to_char(v_a, 'FM999G999G990D00'), 1000), updated_at = now()
     where id = cr.id;
    v_rest := round(v_rest - v_a, 2); v_abat := v_abat + v_a;
    if cr.forma_pagamento in ('credito', 'debito') then v_cartao := v_cartao + v_a; end if;
  end loop;
  -- 3) o resto já foi recebido: sai do caixa e o valor pago dos títulos diminui junto
  --    (assim um cancelamento depois não devolve de novo, e a NFC-e e o relatório batem com o novo total)
  if v_rest > 0 then
    insert into public.movimentacoes_caixa (tipo, categoria, descricao, valor, origem, os_id, data_movimentacao, observacoes, filial_id, created_by)
    values ('saida', 'estorno', 'Devolução · ' || o.numero, v_rest,
            case when v_forma = 'pix' then 'pix' when v_forma in ('transferencia', 'boleto', 'debito', 'credito', 'parcelado') then 'banco' else 'caixa' end,
            p_os, now(), v_motivo, o.filial_id, auth.uid());
    v_caixa := v_rest;
    if v_forma in ('credito', 'debito') then v_cartao := v_cartao + v_rest; end if;
    for cr in select * from public.contas_receber where os_id = p_os and status <> 'cancelado' and coalesce(valor_pago, 0) > 0
               order by numero_parcela desc nulls last for update loop
      exit when v_rest <= 0;
      v_pg := least(cr.valor_pago, v_rest);
      update public.contas_receber set valor_pago = valor_pago - v_pg, valor_original = valor_original - v_pg,
             status = case when cr.valor_original - v_pg <= 0.009 then 'cancelado' else cr.status end,
             observacoes = left(coalesce(observacoes || ' · ', '') || 'Devolvido ao cliente: ' || to_char(v_pg, 'FM999G999G990D00'), 1000), updated_at = now()
       where id = cr.id;
      v_rest := round(v_rest - v_pg, 2);
    end loop;
  end if;
  update public.venda_devolucoes set abatido_titulos = v_abat, estornado_caixa = v_caixa, forma_reembolso = v_forma, custo_perda = v_perda where id = v_dev;

  -- comissão com o novo total
  perform public.comissao_estornar(p_os);
  if public.comissao_gerar(p_os) > 0 then perform public.comissao_fechar_centavos(p_os); end if;

  -- NFC-e: a não transmitida é descartada (gere de novo); a autorizada fica, com aviso
  update public.nf_emissoes set status = 'descartada', mensagem = 'Venda alterada por devolução: gere a NFC-e de novo.', updated_at = now()
   where os_id = p_os and tipo = 'nfce' and status in ('rascunho', 'pronta', 'rejeitada');
  return jsonb_build_object('id', v_dev, 'numero', o.numero, 'valor', v_valor, 'abatido_titulos', v_abat, 'estornado_caixa', v_caixa, 'estorno_cartao', v_cartao, 'custo_perda', v_perda, 'novo_total', round(coalesce(o.total_mao_obra, 0) + v_novo_pecas - v_novo_desc, 2),
    'aviso', case when v_nota = 'autorizada' then 'A NFC-e desta venda já está autorizada: a nota de devolução (NF-e de entrada) é emitida pelo contador ou pelo provedor de notas.'
                  when v_nota in ('rascunho', 'pronta', 'rejeitada') then 'A NFC-e que ainda não tinha sido transmitida foi descartada: gere de novo, já com os itens que ficaram.' end);
end $$;
revoke all on function public.venda_balcao_devolver(uuid, jsonb, text, boolean, text) from public, anon;
grant execute on function public.venda_balcao_devolver(uuid, jsonb, text, boolean, text) to authenticated;

create or replace function public.venda_balcao_cancelar(p_os uuid, p_motivo text, p_devolver_estoque boolean default true)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_role text := public.get_user_role(); o public.ordens_servico%rowtype; v_motivo text := left(trim(coalesce(p_motivo, '')), 300);
  pe record; cr record; v_pecas int := 0; v_dev uuid; v_perda numeric := 0; v_estornado numeric := 0; v_titulos int := 0; v_nota text;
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
  else
    -- as peças não voltam (defeito/garantia): o custo fica registrado como perda (entra no DRE)
    select coalesce(sum(round(quantidade * valor_custo, 2)), 0) into v_perda from public.os_pecas where os_id = p_os and valor_custo is not null;
    insert into public.venda_devolucoes (filial_id, os_id, tipo, motivo, valor, devolveu_estoque, custo_perda)
    values (o.filial_id, p_os, 'cancelamento', v_motivo, coalesce(o.total_geral, 0), false, v_perda) returning id into v_dev;
    insert into public.venda_devolucao_itens (devolucao_id, filial_id, os_peca_id, peca_id, nome, quantidade, valor_unitario, valor_total, valor_custo, voltou_estoque)
    select v_dev, o.filial_id, id, peca_id, nome_peca, quantidade, valor_unitario, subtotal, valor_custo, false from public.os_pecas where os_id = p_os;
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
  return jsonb_build_object('numero', o.numero, 'pecas_devolvidas', v_pecas, 'estornado', v_estornado, 'titulos_cancelados', v_titulos, 'custo_perda', v_perda);
end $$;
revoke all on function public.venda_balcao_cancelar(uuid, text, boolean) from public, anon;
grant execute on function public.venda_balcao_cancelar(uuid, text, boolean) to authenticated;

-- 3) refazer NFC-e = gerar NFC-e de novo (com o mesmo CPF); as outras notas continuam como antes
create or replace function public.nf_revalidar(p_id uuid)
returns jsonb language plpgsql set search_path = public as $$
declare n public.nf_emissoes%rowtype; r jsonb;
begin
  select * into n from public.nf_emissoes where id = p_id;
  if not found then raise exception 'Nota não encontrada.'; end if;
  if n.status not in ('rascunho', 'pronta', 'rejeitada') then raise exception 'Só nota ainda não transmitida pode ser refeita.'; end if;
  if n.tipo = 'nfce' then
    update public.nf_emissoes set status = 'descartada', updated_at = now() where id = n.id;
    return public.nf_gerar_nfce(n.os_id, nullif(n.tomador->>'cpf_cnpj', ''));
  end if;
  update public.nf_emissoes set status = 'descartada', updated_at = now() where os_id = n.os_id and tipo <> 'nfce' and status in ('rascunho', 'pronta', 'rejeitada');
  r := public.nf_gerar_da_os(n.os_id);
  return r;
end $$;

-- 4) e 6) DRE
do $$ declare v text := pg_get_functiondef('public.gerar_dre(date, date, text)'::regprocedure); n text;
begin
  -- 6) caixa: receita = entradas - estornos/devoluções
  n := replace(v, $a$    select coalesce(sum(m.valor), 0) into v_rb from public.movimentacoes_caixa m
     where m.tipo = 'entrada' and m.data_movimentacao >= v_ini and m.data_movimentacao < v_fim;$a$,
               $a$    select coalesce(sum(case when m.tipo = 'entrada' then m.valor else -m.valor end), 0) into v_rb from public.movimentacoes_caixa m
     where (m.tipo = 'entrada' or (m.tipo = 'saida' and m.categoria = 'estorno')) and m.data_movimentacao >= v_ini and m.data_movimentacao < v_fim;$a$);
  -- 4) perda de peças que não voltaram ao estoque (competência e caixa: é custo da oficina no mês da devolução)
  n := replace(n, $a$  v_rl := v_rb - (v_desc + v_iss);$a$,
               $a$  declare v_perda numeric; begin
    select coalesce(sum(d.custo_perda), 0) into v_perda from public.venda_devolucoes d
     where d.filial_id = any (public.get_filiais_permitidas()) and d.custo_perda > 0 and d.created_at >= v_ini and d.created_at < v_fim;
    if v_perda > 0 then
      v_desp := v_desp + v_perda;
      v_cat := v_cat || jsonb_build_object('Perda de peças (devolução)', round(v_perda, 2) + coalesce((v_cat->>'Perda de peças (devolução)')::numeric, 0));
    end if;
  end;
  v_rl := v_rb - (v_desc + v_iss);$a$);
  if n = v or position('Perda de peças' in n) = 0 or position($a$m.categoria = 'estorno'$a$ in n) = 0 then raise exception 'gerar_dre: texto esperado não encontrado.'; end if;
  execute n;
end $$;

-- relatório: "devoluções" conta só as devoluções (o cancelamento sem volta ao estoque também grava, como tipo cancelamento)
do $$ declare v text := pg_get_functiondef('public.relatorio_vendas(date, date, boolean)'::regprocedure); n text;
begin
  n := replace(v, $a$from public.venda_devolucoes d
                                 where d.filial_id = any (public.get_filiais_permitidas())$a$,
                  $a$from public.venda_devolucoes d
                                 where d.tipo = 'devolucao' and d.filial_id = any (public.get_filiais_permitidas())$a$);
  if n = v then raise exception 'relatorio_vendas: texto esperado não encontrado.'; end if;
  execute n;
end $$;
