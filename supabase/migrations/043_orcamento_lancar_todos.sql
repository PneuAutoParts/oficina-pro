-- 043_orcamento_lancar_todos — FEAT-ORC-OS-001 (ajuste pedido pelo dono 2026-12-19):
-- "não pode ficar limitado a subir só os itens aprovados ... deixa na configuração: subir somente itens aprovados,
-- ou subir os itens e a gente aprova lá na hora".
-- Nova opção config_oficina.orcamento_somente_aprovados (padrão: falso = lança todos os itens não recusados; os
-- pendentes são marcados como aprovados no lançamento). Verdadeiro = regra anterior (só aprovados).
-- Itens recusados explicitamente nunca sobem. Aditiva: coluna anulável + função atualizada.

alter table public.config_oficina add column if not exists orcamento_somente_aprovados boolean default false;
comment on column public.config_oficina.orcamento_somente_aprovados is
  'FEAT-ORC-OS-001: true = "Lançar na OS" leva só itens aprovados; false (padrão) = leva todos os não recusados e aprova os pendentes na hora.';

create or replace function public.orcamento_aplicar_na_os(p_orcamento_id uuid, p_pecas jsonb default '{}'::jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_orc     record;
  v_os      record;
  v_item    record;
  v_ordem   int;
  v_mo      numeric := 0;
  v_pc      numeric := 0;
  v_tempo   numeric := 0;
  v_dec     jsonb;
  v_acao    text;
  v_peca_id uuid;
  v_mov     public.estoque_movimentacoes;
  v_codigo  text;
  v_agora   timestamptz := now();
  v_somente boolean;
begin
  if public.get_user_role() not in ('super_admin', 'gerencial', 'gestor', 'atendente') then
    raise exception 'Seu perfil não pode lançar orçamento na OS.' using errcode = '42501';
  end if;
  select * into v_orc from orcamentos where id = p_orcamento_id for update;
  if not found then raise exception 'Orçamento não encontrado.'; end if;
  if v_orc.os_id is null then raise exception 'Este orçamento não veio de uma OS: use "Converter em OS".'; end if;
  if v_orc.status in ('aprovado', 'convertido') then raise exception 'Este orçamento já foi lançado na OS.'; end if;

  select * into v_os from ordens_servico where id = v_orc.os_id for update;
  if not found then raise exception 'OS de origem não encontrada.'; end if;
  if v_os.status in ('concluida', 'faturada', 'cancelada') then
    raise exception 'A OS % está %: não recebe mais itens.', v_os.numero, v_os.status;
  end if;
  -- regra da oficina (Configurações > Oficina): somente aprovados, ou todos os itens que não foram recusados
  select coalesce(c.orcamento_somente_aprovados, false) into v_somente from config_oficina c limit 1;
  v_somente := coalesce(v_somente, false);
  if v_somente then
    if not exists (select 1 from orcamento_itens where orcamento_id = p_orcamento_id and decisao = 'aprovado') then
      raise exception 'Nenhum item aprovado pelo cliente (a oficina lança somente itens aprovados).';
    end if;
  else
    if not exists (select 1 from orcamento_itens where orcamento_id = p_orcamento_id and coalesce(decisao, 'pendente') <> 'recusado') then
      raise exception 'Todos os itens foram recusados: não há o que lançar.';
    end if;
    -- pendentes são aprovados na hora do lançamento
    update orcamento_itens set decisao = 'aprovado', decidido_em = v_agora
     where orcamento_id = p_orcamento_id and coalesce(decisao, 'pendente') = 'pendente';
  end if;

  select coalesce(max(ordem), -1) + 1 into v_ordem from os_servicos where os_id = v_os.id;

  for v_item in
    select * from orcamento_itens
     where orcamento_id = p_orcamento_id and decisao = 'aprovado' and coalesce(tipo, 'servico') <> 'peca'
     order by ordem nulls last, created_at
  loop
    insert into os_servicos (os_id, servico_id, nome_servico, tempo_estimado, valor_unitario, quantidade,
                             subtotal, status, fator_complexidade, tempo_acumulado_segundos, ordem)
    values (v_os.id, v_item.servico_id, v_item.nome_servico, v_item.tempo_estimado, v_item.valor_unitario,
            v_item.quantidade, v_item.subtotal, 'pendente', v_item.fator_aplicado, 0, v_ordem);
    v_ordem := v_ordem + 1;
    v_mo := v_mo + coalesce(v_item.subtotal, 0);
    v_tempo := v_tempo + coalesce(v_item.tempo_estimado, 0) * coalesce(v_item.quantidade, 1);
  end loop;

  for v_item in
    select * from orcamento_itens
     where orcamento_id = p_orcamento_id and decisao = 'aprovado' and tipo = 'peca'
     order by ordem nulls last, created_at
  loop
    v_dec     := coalesce(p_pecas -> v_item.id::text, '{}'::jsonb);
    v_acao    := coalesce(v_dec ->> 'acao', 'avulsa');
    v_peca_id := nullif(v_dec ->> 'peca_id', '')::uuid;

    if v_acao = 'cadastrar' then
      v_codigo := nullif(trim(coalesce(v_dec ->> 'codigo', v_item.codigo_peca, '')), '');
      if v_codigo is null then raise exception 'Informe o código para cadastrar "%".', v_item.nome_servico; end if;
      insert into pecas (codigo, nome, valor_venda, valor_custo, quantidade_estoque, quantidade_minima, ativo)
      values (v_codigo, v_item.nome_servico, v_item.valor_unitario,
              coalesce((v_dec ->> 'valor_custo')::numeric, 0), coalesce(v_item.quantidade, 1), 0, true)
      returning id into v_peca_id;
      v_acao := 'estoque';
    end if;

    if v_acao = 'estoque' then
      if v_peca_id is null then raise exception 'Peça "%" sem vínculo com o estoque.', v_item.nome_servico; end if;
      v_mov := private.estoque_aplicar(v_peca_id, -coalesce(v_item.quantidade, 1), 'saida_os', null, 'os', v_os.id);
      insert into os_pecas (os_id, peca_id, nome_peca, quantidade, valor_unitario, valor_custo, subtotal, avulso)
      values (v_os.id, v_peca_id, v_item.nome_servico, coalesce(v_item.quantidade, 1), v_item.valor_unitario,
              coalesce(v_mov.valor_custo_unitario, 0), v_item.subtotal, false);
      update orcamento_itens set peca_id = v_peca_id where id = v_item.id and peca_id is distinct from v_peca_id;
    else
      insert into os_pecas (os_id, peca_id, nome_peca, quantidade, valor_unitario, subtotal, avulso)
      values (v_os.id, null, v_item.nome_servico, coalesce(v_item.quantidade, 1), v_item.valor_unitario, v_item.subtotal, true);
    end if;
    v_pc := v_pc + coalesce(v_item.subtotal, 0);
  end loop;

  update ordens_servico
     set total_mao_obra = coalesce(total_mao_obra, 0) + v_mo,
         total_pecas = coalesce(total_pecas, 0) + v_pc,
         total_geral = coalesce(total_mao_obra, 0) + v_mo + coalesce(total_pecas, 0) + v_pc - coalesce(desconto, 0),
         tempo_total_estimado = coalesce(tempo_total_estimado, 0) + v_tempo,
         orcamento_id = coalesce(orcamento_id, v_orc.id),
         status = case when status = 'aguardando_aprovacao' then 'aberta' else status end,
         updated_at = v_agora
   where id = v_os.id;

  update orcamentos set status = 'aprovado', aprovado_em = coalesce(aprovado_em, v_agora), convertido_em = v_agora
   where id = p_orcamento_id;
  return v_os.id;
end $$;
revoke all on function public.orcamento_aplicar_na_os(uuid, jsonb) from public, anon;
grant execute on function public.orcamento_aplicar_na_os(uuid, jsonb) to authenticated;
