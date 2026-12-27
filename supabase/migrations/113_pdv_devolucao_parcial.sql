-- PDV-003 (2026-12-27) — devolução parcial da venda balcão (só alguns itens / parte da quantidade).
-- venda_balcao_devolver faz tudo numa transação:
--   - itens: a quantidade devolvida sai da venda (os_pecas: diminui; item devolvido inteiro sai da venda — o histórico
--     da OS e a tabela venda_devolucao_itens guardam o que era); totais da venda recalculados (desconto proporcional);
--   - estoque: as peças voltam (kardex "estorno"), a não ser que a gestão escolha não devolver;
--   - dinheiro: primeiro abate o que ainda não foi pago (parcelas em aberto, da última para a primeira);
--     o que sobrar é devolvido ao cliente pelo caixa (saída "estorno" na forma escolhida: dinheiro, PIX ou banco);
--   - comissão: estornada e gerada de novo com o novo total (funções que já existem);
--   - NFC-e não transmitida é descartada (gere de novo com os itens certos); NFC-e autorizada: a devolução fiscal
--     (NF-e de devolução) é com o contador/provedor — a função avisa.
-- Para devolver a venda inteira, use venda_balcao_cancelar. Só a gestão; motivo obrigatório.

create table if not exists public.venda_devolucoes (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  os_id uuid not null references public.ordens_servico(id),
  motivo text not null check (length(motivo) between 5 and 300),
  valor numeric(12,2) not null check (valor >= 0),
  abatido_titulos numeric(12,2) not null default 0,
  estornado_caixa numeric(12,2) not null default 0,
  forma_reembolso text,
  devolveu_estoque boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.venda_devolucao_itens (
  id uuid primary key default gen_random_uuid(),
  devolucao_id uuid not null references public.venda_devolucoes(id),
  filial_id uuid not null references public.filiais(id),
  os_peca_id uuid,
  peca_id uuid references public.pecas(id),
  nome text not null,
  quantidade numeric not null check (quantidade > 0),
  valor_unitario numeric(12,2) not null,
  valor_total numeric(12,2) not null
);
create index if not exists venda_devolucoes_os_idx on public.venda_devolucoes (os_id);
create index if not exists venda_devolucoes_filial_idx on public.venda_devolucoes (filial_id, created_at);
create index if not exists venda_devolucao_itens_dev_idx on public.venda_devolucao_itens (devolucao_id);
alter table public.venda_devolucoes enable row level security;
alter table public.venda_devolucao_itens enable row level security;
revoke all on public.venda_devolucoes, public.venda_devolucao_itens from anon, authenticated;
grant select on public.venda_devolucoes, public.venda_devolucao_itens to authenticated;
drop policy if exists vdev_select on public.venda_devolucoes;
create policy vdev_select on public.venda_devolucoes for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'financeiro', 'atendente']));
drop policy if exists vdevi_select on public.venda_devolucao_itens;
create policy vdevi_select on public.venda_devolucao_itens for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'financeiro', 'atendente']));

create or replace function public.venda_balcao_devolver(p_os uuid, p_itens jsonb, p_motivo text, p_devolver_estoque boolean default true, p_forma text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_role text := public.get_user_role(); o public.ordens_servico%rowtype; v_motivo text := left(trim(coalesce(p_motivo, '')), 300);
  it jsonb; pe public.os_pecas%rowtype; v_q numeric; v_bruto numeric := 0; v_desc numeric; v_valor numeric; v_dev uuid; v_nota text;
  v_rest numeric; v_abat numeric := 0; v_caixa numeric := 0; cr record; v_a numeric; v_forma text; v_novo_pecas numeric; v_novo_desc numeric;
  v_ids uuid[] := '{}';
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
    insert into public.venda_devolucao_itens (devolucao_id, filial_id, os_peca_id, peca_id, nome, quantidade, valor_unitario, valor_total)
    values (v_dev, o.filial_id, pe.id, pe.peca_id, pe.nome_peca, v_q, pe.valor_unitario, round(v_q * pe.valor_unitario, 2));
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
  v_rest := v_valor;
  for cr in select * from public.contas_receber where os_id = p_os and status in ('pendente', 'parcial', 'atrasado') and valor_saldo > 0
             order by numero_parcela desc nulls last, data_vencimento desc for update loop
    exit when v_rest <= 0;
    v_a := least(cr.valor_saldo, v_rest);
    update public.contas_receber set valor_original = valor_original - v_a,
           status = case when cr.valor_saldo - v_a > 0.009 then cr.status when coalesce(cr.valor_pago, 0) > 0 then 'pago' else 'cancelado' end,
           observacoes = left(coalesce(observacoes || ' · ', '') || 'Devolução: -' || to_char(v_a, 'FM999G999G990D00'), 1000), updated_at = now()
     where id = cr.id;
    v_rest := round(v_rest - v_a, 2); v_abat := v_abat + v_a;
  end loop;
  if v_rest > 0 then
    v_forma := coalesce(p_forma, (select forma_pagamento from public.contas_receber where os_id = p_os and coalesce(valor_pago, 0) > 0 order by numero_parcela limit 1), 'dinheiro');
    insert into public.movimentacoes_caixa (tipo, categoria, descricao, valor, origem, os_id, data_movimentacao, observacoes, filial_id, created_by)
    values ('saida', 'estorno', 'Devolução · ' || o.numero, v_rest,
            case when v_forma = 'pix' then 'pix' when v_forma in ('transferencia', 'boleto', 'debito', 'credito', 'parcelado') then 'banco' else 'caixa' end,
            p_os, now(), v_motivo, o.filial_id, auth.uid());
    v_caixa := v_rest;
  end if;
  update public.venda_devolucoes set abatido_titulos = v_abat, estornado_caixa = v_caixa, forma_reembolso = coalesce(v_forma, p_forma) where id = v_dev;

  -- comissão com o novo total
  perform public.comissao_estornar(p_os);
  if public.comissao_gerar(p_os) > 0 then perform public.comissao_fechar_centavos(p_os); end if;

  -- NFC-e: a não transmitida é descartada (gere de novo); a autorizada fica, com aviso
  update public.nf_emissoes set status = 'descartada', mensagem = 'Venda alterada por devolução: gere a NFC-e de novo.', updated_at = now()
   where os_id = p_os and tipo = 'nfce' and status in ('rascunho', 'pronta', 'rejeitada');
  return jsonb_build_object('id', v_dev, 'numero', o.numero, 'valor', v_valor, 'abatido_titulos', v_abat, 'estornado_caixa', v_caixa, 'novo_total', round(coalesce(o.total_mao_obra, 0) + v_novo_pecas - v_novo_desc, 2),
    'aviso', case when v_nota = 'autorizada' then 'A NFC-e desta venda já está autorizada: a nota de devolução (NF-e de entrada) é emitida pelo contador ou pelo provedor de notas.'
                  when v_nota in ('rascunho', 'pronta', 'rejeitada') then 'A NFC-e que ainda não tinha sido transmitida foi descartada: gere de novo, já com os itens que ficaram.' end);
end $$;
revoke all on function public.venda_balcao_devolver(uuid, jsonb, text, boolean, text) from public, anon;
grant execute on function public.venda_balcao_devolver(uuid, jsonb, text, boolean, text) to authenticated;

-- relatório: devoluções do período
do $$ declare v text := pg_get_functiondef('public.relatorio_vendas(date, date, boolean)'::regprocedure); n text;
begin
  n := replace(v, $a$c.data_faturamento < ((p_ate + 1)::timestamp at time zone v_fuso))) from balcao),$a$,
                  $a$c.data_faturamento < ((p_ate + 1)::timestamp at time zone v_fuso)),
                 'devolucoes', (select jsonb_build_object('quantidade', count(*), 'valor', coalesce(sum(d.valor), 0)) from public.venda_devolucoes d
                                 where d.filial_id = any (public.get_filiais_permitidas())
                                   and d.created_at >= (p_de::timestamp at time zone v_fuso) and d.created_at < ((p_ate + 1)::timestamp at time zone v_fuso))) from balcao),$a$);
  if n = v then raise exception 'relatorio_vendas: texto esperado não encontrado.'; end if;
  execute n;
end $$;
