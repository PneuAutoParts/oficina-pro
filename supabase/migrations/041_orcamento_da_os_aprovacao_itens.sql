-- 041_orcamento_da_os_aprovacao_itens — FEAT-ORC-OS-001, parte 4a (pedido do dono 2026-12-19, etapa 4 do PLANO-OS-001):
-- o orçamento nasce do diagnóstico da OS aberta na entrada; o cliente aprova ou recusa item por item;
-- os aprovados entram na própria OS; os recusados ficam registrados como oportunidade de retorno.
-- Aditiva: colunas novas anuláveis, função nova, gatilho novo; converter_orcamento_em_os passa a ignorar recusados.

alter table public.orcamentos add column if not exists os_id uuid references public.ordens_servico (id);
comment on column public.orcamentos.os_id is
  'FEAT-ORC-OS-001: OS de onde o orçamento nasceu (diagnóstico). Os itens aprovados entram nesta OS (orcamento_aplicar_na_os).';
create index if not exists orcamentos_os_id_idx on public.orcamentos (os_id) where os_id is not null;

alter table public.orcamento_itens
  add column if not exists decisao text default 'pendente',
  add column if not exists decidido_em timestamptz,
  add column if not exists motivo_recusa text;
alter table public.orcamento_itens drop constraint if exists orcamento_itens_decisao_check;
alter table public.orcamento_itens add constraint orcamento_itens_decisao_check
  check (decisao is null or decisao in ('pendente', 'aprovado', 'recusado'));
comment on column public.orcamento_itens.decisao is
  'FEAT-ORC-OS-001: decisão do cliente no item (pendente/aprovado/recusado; nulo = pendente). Recusado = oportunidade de retorno.';

-- orçamento feito a partir de uma OS aberta: a OS passa para "Aguardando aprovação" (aparece assim no pátio)
create or replace function public.orcamento_os_aguardando()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.os_id is not null then
    update public.ordens_servico set status = 'aguardando_aprovacao'
     where id = new.os_id and status = 'aberta';
  end if;
  return null;
end $$;
drop trigger if exists trg_orcamento_os_aguardando on public.orcamentos;
create trigger trg_orcamento_os_aguardando after insert on public.orcamentos
  for each row execute function public.orcamento_os_aguardando();

-- lança os itens APROVADOS do orçamento na OS de origem (uma transação: serviços, peças com baixa de estoque,
-- totais da OS, status do orçamento). Peças: mesma decisão por item da conversão (estoque / avulsa / cadastrar).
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
  if not exists (select 1 from orcamento_itens where orcamento_id = p_orcamento_id and decisao = 'aprovado') then
    raise exception 'Nenhum item aprovado pelo cliente.';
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

-- conversão de orçamento avulso em OS nova: igual à anterior (migration 021), mas itens RECUSADOS ficam fora e os
-- totais da OS passam a ser a soma dos itens que entram (antes copiava os totais do orçamento inteiro).
create or replace function public.converter_orcamento_em_os(p_orcamento_id uuid, p_numero text, p_iniciar boolean default false, p_pecas jsonb default '{}'::jsonb)
returns uuid
language plpgsql
set search_path to 'public'
as $function$
declare
  v_orc      record;
  v_item     record;
  v_os_id    uuid;
  v_agora    timestamptz := now();
  v_ordem    int := 0;
  v_dec      jsonb;
  v_acao     text;
  v_peca_id  uuid;
  v_mov      public.estoque_movimentacoes;
  v_codigo   text;
  v_mo       numeric;
  v_pc       numeric;
  v_tempo    numeric;
begin
  select * into v_orc from orcamentos where id = p_orcamento_id for update;
  if not found then raise exception 'Orçamento não encontrado.'; end if;
  if v_orc.status in ('aprovado', 'convertido') then
    raise exception 'Este orçamento já foi convertido em OS.';
  end if;
  if v_orc.os_id is not null then
    raise exception 'Este orçamento veio de uma OS: use "Lançar aprovados na OS".';
  end if;

  select coalesce(sum(subtotal) filter (where coalesce(tipo, 'servico') <> 'peca'), 0),
         coalesce(sum(subtotal) filter (where tipo = 'peca'), 0),
         coalesce(sum(coalesce(tempo_estimado, 0) * coalesce(quantidade, 1)) filter (where coalesce(tipo, 'servico') <> 'peca'), 0)
    into v_mo, v_pc, v_tempo
    from orcamento_itens
   where orcamento_id = p_orcamento_id and coalesce(decisao, 'pendente') <> 'recusado';
  if not exists (select 1 from orcamento_itens where orcamento_id = p_orcamento_id and coalesce(decisao, 'pendente') <> 'recusado') then
    raise exception 'Todos os itens foram recusados: não há o que converter.';
  end if;
  -- sem recusados: mantém exatamente os totais do orçamento, como antes
  if not exists (select 1 from orcamento_itens where orcamento_id = p_orcamento_id and decisao = 'recusado') then
    v_mo := coalesce(v_orc.total_mao_obra, 0);
    v_pc := coalesce(v_orc.total_pecas, 0);
    v_tempo := coalesce(v_orc.tempo_total_estimado, 0);
  end if;

  insert into ordens_servico (numero, orcamento_id, cliente_id, veiculo_id, status,
                              total_mao_obra, total_pecas, desconto, total_geral,
                              tempo_total_estimado, observacoes, data_prevista)
  values (p_numero, v_orc.id, v_orc.cliente_id, v_orc.veiculo_id,
          case when p_iniciar then 'em_execucao' else 'aberta' end,
          v_mo, v_pc, coalesce(v_orc.desconto, 0),
          case when exists (select 1 from orcamento_itens where orcamento_id = p_orcamento_id and decisao = 'recusado')
               then greatest(v_mo + v_pc - coalesce(v_orc.desconto, 0), 0) else v_orc.total_geral end,
          v_tempo, v_orc.observacoes,
          v_agora + make_interval(days => ceil(coalesce(v_tempo, 0) / 8.0 * 1.4)::int))
  returning id into v_os_id;

  for v_item in
    select * from orcamento_itens
    where orcamento_id = p_orcamento_id and coalesce(tipo, 'servico') <> 'peca' and coalesce(decisao, 'pendente') <> 'recusado'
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

  for v_item in
    select * from orcamento_itens
    where orcamento_id = p_orcamento_id and tipo = 'peca' and coalesce(decisao, 'pendente') <> 'recusado'
    order by ordem nulls last, created_at
  loop
    v_dec    := coalesce(p_pecas -> v_item.id::text, '{}'::jsonb);
    v_acao   := coalesce(v_dec ->> 'acao', 'avulsa');
    v_peca_id := nullif(v_dec ->> 'peca_id', '')::uuid;

    if v_acao = 'cadastrar' then
      v_codigo := nullif(trim(coalesce(v_dec ->> 'codigo', v_item.codigo_peca, '')), '');
      if v_codigo is null then
        raise exception 'Informe o código para cadastrar "%".', v_item.nome_servico;
      end if;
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
      v_mov := private.estoque_aplicar(v_peca_id, -coalesce(v_item.quantidade, 1), 'saida_os', null, 'os', v_os_id);
      insert into os_pecas (os_id, peca_id, nome_peca, quantidade, valor_unitario, valor_custo, subtotal, avulso)
      values (v_os_id, v_peca_id, v_item.nome_servico, coalesce(v_item.quantidade, 1), v_item.valor_unitario,
              coalesce(v_mov.valor_custo_unitario, 0), v_item.subtotal, false);
      update orcamento_itens set peca_id = v_peca_id where id = v_item.id and peca_id is distinct from v_peca_id;
    else
      insert into os_pecas (os_id, peca_id, nome_peca, quantidade, valor_unitario, subtotal, avulso)
      values (v_os_id, null, v_item.nome_servico, coalesce(v_item.quantidade, 1), v_item.valor_unitario,
              v_item.subtotal, true);
    end if;
  end loop;

  update orcamentos set status = 'aprovado', convertido_em = v_agora where id = p_orcamento_id;
  return v_os_id;
end $function$;
