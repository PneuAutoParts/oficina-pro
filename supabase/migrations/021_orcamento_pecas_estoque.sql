-- 021_orcamento_pecas_estoque — peças do orçamento dão baixa no estoque ao virar OS
-- Aditiva: 2 colunas opcionais em orcamento_itens + função de conversão transacional.

alter table public.orcamento_itens
  add column if not exists peca_id uuid references public.pecas(id) on delete set null,
  add column if not exists codigo_peca text;

comment on column public.orcamento_itens.peca_id is 'Peça do estoque (quando escolhida do estoque). Nulo = peça não cadastrada/avulsa.';
comment on column public.orcamento_itens.codigo_peca is 'Código informado para peça não cadastrada (usado para casar com o estoque na conversão).';

-- Converte o orçamento em OS numa única transação (tudo ou nada).
-- p_pecas: objeto { "<orcamento_item_id>": { "acao": "estoque" | "avulsa" | "cadastrar",
--                                            "peca_id": uuid (estoque), "codigo": text, "valor_custo": numeric (cadastrar) } }
-- Peças sem decisão viram avulsas. SECURITY INVOKER: valem as policies do usuário que chama.
create or replace function public.converter_orcamento_em_os(
  p_orcamento_id uuid,
  p_numero text,
  p_iniciar boolean default false,
  p_pecas jsonb default '{}'::jsonb
) returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_orc      record;
  v_item     record;
  v_os_id    uuid;
  v_agora    timestamptz := now();
  v_ordem    int := 0;
  v_dec      jsonb;
  v_acao     text;
  v_peca_id  uuid;
  v_custo    numeric;
  v_codigo   text;
begin
  select * into v_orc from orcamentos where id = p_orcamento_id for update;
  if not found then raise exception 'Orçamento não encontrado.'; end if;
  if v_orc.status in ('aprovado', 'convertido') then
    raise exception 'Este orçamento já foi convertido em OS.';
  end if;

  insert into ordens_servico (numero, orcamento_id, cliente_id, veiculo_id, status,
                              total_mao_obra, total_pecas, desconto, total_geral,
                              tempo_total_estimado, observacoes)
  values (p_numero, v_orc.id, v_orc.cliente_id, v_orc.veiculo_id,
          case when p_iniciar then 'em_execucao' else 'aberta' end,
          v_orc.total_mao_obra, v_orc.total_pecas, v_orc.desconto, v_orc.total_geral,
          v_orc.tempo_total_estimado, v_orc.observacoes)
  returning id into v_os_id;

  -- Serviços (o 1º já com timer rodando quando p_iniciar)
  for v_item in
    select * from orcamento_itens
    where orcamento_id = p_orcamento_id and coalesce(tipo, 'servico') <> 'peca'
    order by ordem nulls last, created_at
  loop
    insert into os_servicos (os_id, servico_id, nome_servico, tempo_estimado, valor_unitario, quantidade,
                             subtotal, status, timer_iniciado_em, fator_complexidade, tempo_acumulado_segundos, ordem)
    values (v_os_id, v_item.servico_id, v_item.nome_servico, v_item.tempo_estimado, v_item.valor_unitario,
            v_item.quantidade, v_item.subtotal,
            case when p_iniciar and v_ordem = 0 then 'em_execucao' else 'pendente' end,
            case when p_iniciar and v_ordem = 0 then v_agora else null end,
            v_item.fator_aplicado, 0, v_ordem);
    v_ordem := v_ordem + 1;
  end loop;

  -- Peças
  for v_item in
    select * from orcamento_itens
    where orcamento_id = p_orcamento_id and tipo = 'peca'
    order by ordem nulls last, created_at
  loop
    v_dec    := coalesce(p_pecas -> v_item.id::text, '{}'::jsonb);
    v_acao   := coalesce(v_dec ->> 'acao', 'avulsa');
    v_peca_id := nullif(v_dec ->> 'peca_id', '')::uuid;
    v_custo  := null;

    if v_acao = 'cadastrar' then
      v_codigo := nullif(trim(coalesce(v_dec ->> 'codigo', v_item.codigo_peca, '')), '');
      if v_codigo is null then
        raise exception 'Informe o código para cadastrar "%".', v_item.nome_servico;
      end if;
      -- Entra com a quantidade usada e sai em seguida (saldo final 0)
      insert into pecas (codigo, nome, valor_venda, valor_custo, quantidade_estoque, quantidade_minima, ativo)
      values (v_codigo, v_item.nome_servico, v_item.valor_unitario,
              coalesce((v_dec ->> 'valor_custo')::numeric, 0), coalesce(v_item.quantidade, 1), 0, true)
      returning id into v_peca_id;
      v_acao := 'estoque';
    end if;

    if v_acao = 'estoque' then
      if v_peca_id is null then
        raise exception 'Peça "%" sem vínculo com o estoque.', v_item.nome_servico;
      end if;
      -- Baixa atômica: só baixa se houver saldo (constraint também impede negativo)
      update pecas
         set quantidade_estoque = quantidade_estoque - coalesce(v_item.quantidade, 1)
       where id = v_peca_id and ativo and quantidade_estoque >= coalesce(v_item.quantidade, 1)
      returning valor_custo into v_custo;
      if not found then
        raise exception 'Estoque insuficiente (ou peça inativa) para "%".', v_item.nome_servico;
      end if;
      insert into os_pecas (os_id, peca_id, nome_peca, quantidade, valor_unitario, valor_custo, subtotal, avulso)
      values (v_os_id, v_peca_id, v_item.nome_servico, coalesce(v_item.quantidade, 1), v_item.valor_unitario,
              coalesce(v_custo, 0), v_item.subtotal, false);
      update orcamento_itens set peca_id = v_peca_id where id = v_item.id and peca_id is distinct from v_peca_id;
    else
      insert into os_pecas (os_id, peca_id, nome_peca, quantidade, valor_unitario, subtotal, avulso)
      values (v_os_id, null, v_item.nome_servico, coalesce(v_item.quantidade, 1), v_item.valor_unitario,
              v_item.subtotal, true);
    end if;
  end loop;

  update orcamentos set status = 'aprovado', convertido_em = v_agora where id = p_orcamento_id;
  return v_os_id;
end $$;

revoke all on function public.converter_orcamento_em_os(uuid, text, boolean, jsonb) from public, anon;
grant execute on function public.converter_orcamento_em_os(uuid, text, boolean, jsonb) to authenticated;
