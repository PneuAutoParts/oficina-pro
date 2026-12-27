-- PDV-001 (2026-12-27) — venda balcão (PDV) dentro da mesma estrutura da OS.
-- Pedido do dono: venda direta com baixa no estoque, financeiro, histórico do cliente, relatório de produtos mais vendidos e NFC-e.
-- Desenho: cada venda é uma OS com origem = 'balcao' e número próprio (VB-AAAA-NNNN), só com peças, já concluída e faturada
-- numa única transação. Assim ela entra sozinha em tudo o que já existe: baixa de estoque com kardex (os_adicionar_peca),
-- contas a receber em parcelas e caixa (os_faturar), DRE, comissão do vendedor (os_responsaveis), histórico do cliente,
-- NF (nf_emissoes, tipo nfce). Só ACRESCENTA; o que muda em funções existentes:
--   * proximo_numero_doc aceita 'VB';
--   * pesquisa de satisfação não é criada para venda balcão;
--   * nf_pendencias: na NFC-e o consumidor pode ficar sem nome/CPF (consumidor não identificado).
-- Quem vende: super_admin, gerencial, gestor e atendente (os mesmos que movimentam estoque). A venda recebe o pagamento
-- na hora, por isso a função é SECURITY DEFINER com as conferências de perfil e de filial feitas aqui dentro.

-- 1) número próprio da venda
alter table public.numeracao_documentos drop constraint if exists numeracao_documentos_tipo_check;
alter table public.numeracao_documentos add constraint numeracao_documentos_tipo_check check (tipo = any (array['OS', 'OR', 'CR', 'CP', 'VB']));
do $$ declare v text := pg_get_functiondef('public.proximo_numero_doc(text, uuid)'::regprocedure); n text;
begin
  n := replace(v, $a$if p_tipo not in ('OS', 'OR', 'CR', 'CP') then$a$, $a$if p_tipo not in ('OS', 'OR', 'CR', 'CP', 'VB') then$a$);
  n := replace(n, $a$case p_tipo when 'OS' then 'numero' when 'OR' then 'numero' else 'numero_documento' end$a$,
                  $a$case p_tipo when 'OS' then 'numero' when 'OR' then 'numero' when 'VB' then 'numero' else 'numero_documento' end$a$);
  n := replace(n, $a$case p_tipo when 'OS' then 'ordens_servico' when 'OR' then 'orcamentos'$a$,
                  $a$case p_tipo when 'OS' then 'ordens_servico' when 'VB' then 'ordens_servico' when 'OR' then 'orcamentos'$a$);
  if n = v or (length(n) - length(v)) <> length($a$, 'VB'$a$) + length($a$ when 'VB' then 'numero'$a$) + length($a$ when 'VB' then 'ordens_servico'$a$) then
    raise exception 'proximo_numero_doc: texto esperado não encontrado.'; end if;
  execute n;
end $$;

create index if not exists ordens_servico_balcao_idx on public.ordens_servico (filial_id, data_faturamento) where origem = 'balcao';

-- 2) série da NFC-e (o CSC fica no painel do provedor de notas, não no sistema)
alter table public.fiscal_config add column if not exists nfce_serie text default '1';
grant insert (nfce_serie), update (nfce_serie) on public.fiscal_config to authenticated;

-- 3) venda balcão não gera pesquisa de satisfação
do $$ declare v text := pg_get_functiondef('public.pesquisa_criar_na_conclusao()'::regprocedure); n text;
begin
  n := replace(v, $a$coalesce(new.origem, '') = 'historico'$a$, $a$coalesce(new.origem, '') in ('historico', 'balcao')$a$);
  if n = v then raise exception 'pesquisa_criar_na_conclusao: texto esperado não encontrado.'; end if;
  execute n;
end $$;

-- 4) NFC-e aceita consumidor não identificado
do $$ declare v text := pg_get_functiondef('public.nf_pendencias(text, uuid, jsonb, jsonb)'::regprocedure); n text;
begin
  n := replace(v, $a$if coalesce(trim(p_tomador->>'nome'), '') = '' then$a$, $a$if p_tipo <> 'nfce' and coalesce(trim(p_tomador->>'nome'), '') = '' then$a$);
  n := replace(n, $a$if length(v_doc) not in (11, 14) then$a$, $a$if length(v_doc) not in (11, 14) and (p_tipo <> 'nfce' or v_doc <> '') then$a$);
  if (length(n) - length(v)) <> length($a$p_tipo <> 'nfce' and $a$) + length($a$ and (p_tipo <> 'nfce' or v_doc <> '')$a$) then
    raise exception 'nf_pendencias: texto esperado não encontrado.'; end if;
  execute n;
end $$;

-- 4b) venda para consumidor final (sem cadastro): o título a receber pode ficar sem cliente.
--     As telas do financeiro já mostram "—" quando não há cliente; receber_criar_titulo continua exigindo cliente.
alter table public.contas_receber alter column cliente_id drop not null;

-- 5) registrar a venda: tudo ou nada
create or replace function public.venda_balcao_registrar(p_cliente uuid, p_itens jsonb, p_desconto numeric, p_parcelas jsonb,
  p_vendedor uuid default null, p_obs text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_role text := public.get_user_role(); v_filial uuid := public.get_user_filial();
  v_id uuid; v_numero text; it jsonb; v_peca record; v_nome text; v_qtd numeric; v_unit numeric; v_avulso boolean; v_peca_id uuid;
  v_total numeric; v_desc numeric := round(coalesce(p_desconto, 0), 2); v_fat jsonb;
begin
  if v_role is null or not (v_role = any (array['super_admin', 'gerencial', 'gestor', 'atendente'])) then
    raise exception 'Seu perfil não faz venda no balcão.' using errcode = '42501'; end if;
  if v_filial is null then raise exception 'Usuário sem empresa/filial.'; end if;
  if jsonb_typeof(coalesce(p_itens, 'null'::jsonb)) <> 'array' or jsonb_array_length(p_itens) = 0 then raise exception 'Adicione ao menos um produto.'; end if;
  if jsonb_array_length(p_itens) > 100 then raise exception 'No máximo 100 produtos por venda.'; end if;
  if p_cliente is not null and not exists (select 1 from public.clientes c where c.id = p_cliente and c.filial_id = any (public.get_filiais_permitidas())) then
    raise exception 'Cliente não encontrado.'; end if;
  if p_vendedor is not null and not exists (select 1 from public.colaboradores c where c.id = p_vendedor and c.filial_id = any (public.get_filiais_permitidas())) then
    raise exception 'Vendedor não encontrado.'; end if;
  if v_desc < 0 then raise exception 'Desconto inválido.'; end if;

  v_numero := public.proximo_numero_doc('VB', v_filial);
  insert into public.ordens_servico (numero, cliente_id, status, data_abertura, data_conclusao, origem, tipo_atendimento, observacoes, filial_id, created_by, prioridade)
  values (v_numero, p_cliente, 'concluida', now(), now(), 'balcao', 'VENDA BALCAO', nullif(left(trim(coalesce(p_obs, '')), 1000), ''), v_filial, auth.uid(), 'normal')
  returning id into v_id;

  for it in select * from jsonb_array_elements(p_itens) loop
    v_peca_id := nullif(it->>'peca_id', '')::uuid;
    v_qtd := (it->>'quantidade')::numeric; v_unit := round((it->>'valor_unitario')::numeric, 2);
    v_avulso := coalesce((it->>'avulso')::boolean, false) or v_peca_id is null;
    v_nome := nullif(left(trim(coalesce(it->>'nome', '')), 200), '');
    if v_qtd is null or v_qtd <= 0 then raise exception 'Quantidade inválida em "%".', coalesce(v_nome, 'produto'); end if;
    if v_unit is null or v_unit < 0 then raise exception 'Preço inválido em "%".', coalesce(v_nome, 'produto'); end if;
    if v_peca_id is not null then
      select id, nome, filial_id into v_peca from public.pecas where id = v_peca_id;
      if not found or not (v_peca.filial_id = any (public.get_filiais_permitidas())) then raise exception 'Produto não encontrado.'; end if;
      v_nome := coalesce(v_nome, v_peca.nome);
    end if;
    if v_nome is null then raise exception 'Produto sem descrição.'; end if;
    perform public.os_adicionar_peca(v_id, v_peca_id, v_nome, v_qtd, v_unit, v_avulso);
  end loop;

  select coalesce(total_pecas, 0) into v_total from public.ordens_servico where id = v_id;
  if v_desc > v_total then raise exception 'O desconto (%) é maior que o total (%).', v_desc, v_total; end if;
  update public.ordens_servico set desconto = v_desc, total_geral = round(v_total - v_desc, 2) where id = v_id;

  if p_vendedor is not null then
    insert into public.os_responsaveis (filial_id, os_id, item_tipo, item_id, papel, colaborador_id, rateio)
    values (v_filial, v_id, 'os', null, 'vendedor', p_vendedor, 100);
  end if;

  v_fat := public.os_faturar(v_id, coalesce(p_parcelas, '[]'::jsonb), p_obs);
  return jsonb_build_object('id', v_id, 'numero', v_numero, 'total', round(v_total - v_desc, 2), 'titulos', v_fat->'titulos', 'recebidos', v_fat->'recebidos');
end $$;
revoke all on function public.venda_balcao_registrar(uuid, jsonb, numeric, jsonb, uuid, text) from public, anon;
grant execute on function public.venda_balcao_registrar(uuid, jsonb, numeric, jsonb, uuid, text) to authenticated;

-- 6) NFC-e da venda (consumidor pode ser não identificado ou só "CPF na nota")
create or replace function public.nf_gerar_nfce(p_os uuid, p_cpf text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.ordens_servico%rowtype; c public.clientes%rowtype; f public.fiscal_config%rowtype;
  v_role text := public.get_user_role(); v_doc text := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  v_tom jsonb; v_itens jsonb; v_pc numeric; v_pend jsonb; v_id uuid;
begin
  if v_role is null or not (v_role = any (array['super_admin', 'gerencial', 'gestor', 'financeiro', 'atendente'])) then
    raise exception 'Seu perfil não gera notas.' using errcode = '42501'; end if;
  select * into o from public.ordens_servico where id = p_os;
  if not found or not (o.filial_id = any (public.get_filiais_permitidas())) then raise exception 'Venda não encontrada.'; end if;
  if coalesce(o.origem, '') <> 'balcao' then raise exception 'NFC-e é para venda balcão. Na OS, use as notas da OS.'; end if;
  if o.status <> 'faturada' then raise exception 'A venda precisa estar finalizada.'; end if;
  if exists (select 1 from public.nf_emissoes where os_id = p_os and tipo = 'nfce' and status not in ('cancelada', 'descartada')) then
    raise exception 'Esta venda já tem NFC-e.'; end if;
  if v_doc <> '' and length(v_doc) not in (11, 14) then raise exception 'CPF/CNPJ inválido.'; end if;
  select * into f from public.fiscal_config where filial_id = o.filial_id;
  if o.cliente_id is not null then select * into c from public.clientes where id = o.cliente_id; end if;
  v_tom := jsonb_strip_nulls(jsonb_build_object('nome', c.nome,
             'cpf_cnpj', coalesce(nullif(v_doc, ''), nullif(regexp_replace(coalesce(c.cpf_cnpj, ''), '\D', '', 'g'), '')),
             'email', c.email, 'telefone', c.telefone));
  select coalesce(jsonb_agg(jsonb_build_object('descricao', pe.nome_peca, 'codigo', pc.codigo, 'ncm', pc.ncm, 'unidade', coalesce(pc.unidade, 'UN'),
           'quantidade', pe.quantidade, 'valor_unitario', pe.valor_unitario, 'valor_total', pe.subtotal, 'cfop', f.nfe_cfop_padrao, 'csosn', f.nfe_csosn_padrao) order by pe.created_at), '[]'::jsonb),
         coalesce(sum(pe.subtotal), 0) into v_itens, v_pc
    from public.os_pecas pe left join public.pecas pc on pc.id = pe.peca_id where pe.os_id = p_os;
  v_pend := public.nf_pendencias('nfce', o.filial_id, v_tom, v_itens);
  if coalesce(o.total_geral, 0) >= 10000 and coalesce(v_tom->>'cpf_cnpj', '') = '' then
    v_pend := v_pend || jsonb_build_object('g', 'aviso', 't', 'Venda a partir de R$ 10.000: a SEFAZ costuma exigir o CPF/CNPJ do consumidor.');
  end if;
  if exists (select 1 from jsonb_array_elements(v_itens) x where coalesce(x->>'ncm', '') = '') then
    v_pend := v_pend || jsonb_build_object('g', 'erro', 't', 'Há produto sem NCM no cadastro de peças.');
  end if;
  insert into public.nf_emissoes (filial_id, tipo, os_id, cliente_id, status, ambiente, tomador, itens, totais, pendencias, serie, provedor, created_by)
  values (o.filial_id, 'nfce', p_os, o.cliente_id, case when exists (select 1 from jsonb_array_elements(v_pend) x where x->>'g' = 'erro') then 'rascunho' else 'pronta' end,
          coalesce(f.ambiente, 'homologacao'), v_tom, v_itens,
          jsonb_build_object('valor_produtos', v_pc, 'desconto', coalesce(o.desconto, 0), 'valor_total', o.total_geral, 'cfop', f.nfe_cfop_padrao, 'csosn', f.nfe_csosn_padrao),
          v_pend, coalesce(f.nfce_serie, '1'), nullif(f.provedor, 'nenhum'), auth.uid())
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'pendencias', v_pend);
end $$;
revoke all on function public.nf_gerar_nfce(uuid, text) from public, anon;
grant execute on function public.nf_gerar_nfce(uuid, text) to authenticated;

-- 7) relatório de vendas (balcão; opcionalmente também as peças vendidas nas OS)
create or replace function public.relatorio_vendas(p_de date, p_ate date, p_incluir_os boolean default false)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare v_role text := public.get_user_role(); v_fuso text; r jsonb;
begin
  if v_role is null or not (v_role = any (array['super_admin', 'gerencial', 'gestor', 'financeiro'])) then
    raise exception 'Só a gestão e o financeiro veem o relatório de vendas.' using errcode = '42501'; end if;
  if p_de is null or p_ate is null or p_ate < p_de then raise exception 'Período inválido.'; end if;
  if p_ate - p_de > 731 then raise exception 'Período máximo: 2 anos.'; end if;
  v_fuso := public.fuso_da_filial(public.get_user_filial());
  with vendas as (
    select o.id, o.numero, o.cliente_id, o.total_geral, o.desconto, o.origem, (o.data_faturamento at time zone v_fuso)::date dia
      from public.ordens_servico o
     where o.filial_id = any (public.get_filiais_permitidas()) and o.status = 'faturada'
       and (o.origem = 'balcao' or (p_incluir_os and coalesce(o.origem, '') <> 'historico'))
       and o.data_faturamento >= (p_de::timestamp at time zone v_fuso) and o.data_faturamento < ((p_ate + 1)::timestamp at time zone v_fuso)
  ), itens as (
    select pe.*, v.origem from public.os_pecas pe join vendas v on v.id = pe.os_id
  ), balcao as (select * from vendas where origem = 'balcao')
  select jsonb_build_object(
    'resumo', (select jsonb_build_object('vendas', count(*), 'faturamento', coalesce(sum(total_geral), 0), 'descontos', coalesce(sum(desconto), 0),
                 'ticket_medio', case when count(*) > 0 then round(sum(total_geral) / count(*), 2) else 0 end,
                 'itens', (select coalesce(sum(quantidade), 0) from itens where origem = 'balcao'),
                 'custo', (select coalesce(sum(coalesce(valor_custo, 0) * quantidade), 0) from itens where origem = 'balcao'),
                 'sem_custo', (select count(*) from itens where origem = 'balcao' and valor_custo is null),
                 'consumidor_final', count(*) filter (where cliente_id is null)) from balcao),
    'por_forma', (select coalesce(jsonb_agg(x order by x.valor desc), '[]'::jsonb) from (
        select coalesce(cr.forma_pagamento, 'outro') forma, count(distinct cr.os_id) vendas, sum(cr.valor_original) valor
          from public.contas_receber cr join balcao b on b.id = cr.os_id where cr.status <> 'cancelado' group by 1) x),
    'produtos', (select coalesce(jsonb_agg(x order by x.quantidade desc, x.valor desc), '[]'::jsonb) from (
        select i.peca_id, max(pc.codigo) codigo, max(i.nome_peca) nome, max(pc.marca) marca, sum(i.quantidade) quantidade, sum(i.subtotal) valor,
               sum(coalesce(i.valor_custo, 0) * i.quantidade) custo, count(distinct i.os_id) vendas,
               count(*) filter (where i.origem = 'balcao') no_balcao, max(pc.quantidade_estoque) estoque
          from itens i left join public.pecas pc on pc.id = i.peca_id
         group by i.peca_id, case when i.peca_id is null then upper(trim(i.nome_peca)) end
         order by sum(i.quantidade) desc, sum(i.subtotal) desc limit 50) x),
    'por_vendedor', (select coalesce(jsonb_agg(x order by x.valor desc), '[]'::jsonb) from (
        select coalesce(c.nome, 'Sem vendedor') nome, count(*) vendas, sum(b.total_geral) valor
          from balcao b left join public.os_responsaveis r on r.os_id = b.id and r.papel = 'vendedor' and r.item_tipo = 'os'
          left join public.colaboradores c on c.id = r.colaborador_id group by 1) x),
    'por_dia', (select coalesce(jsonb_agg(x order by x.dia), '[]'::jsonb) from (select dia, count(*) vendas, sum(total_geral) valor from balcao group by dia) x),
    'clientes', (select coalesce(jsonb_agg(x order by x.valor desc), '[]'::jsonb) from (
        select b.cliente_id, coalesce(cl.nome, 'Consumidor final') nome, count(*) vendas, sum(b.total_geral) valor
          from balcao b left join public.clientes cl on cl.id = b.cliente_id group by 1, 2 order by 4 desc limit 15) x),
    'ultimas', (select coalesce(jsonb_agg(x order by x.quando desc), '[]'::jsonb) from (
        select o.id, o.numero, o.data_faturamento quando, o.total_geral total, coalesce(cl.nome, 'Consumidor final') cliente,
               (select n.status from public.nf_emissoes n where n.os_id = o.id and n.tipo = 'nfce' and n.status not in ('cancelada', 'descartada') limit 1) nfce
          from public.ordens_servico o join balcao b on b.id = o.id left join public.clientes cl on cl.id = o.cliente_id
         order by o.data_faturamento desc limit 30) x)
  ) into r;
  return r;
end $$;
revoke all on function public.relatorio_vendas(date, date, boolean) from public, anon;
grant execute on function public.relatorio_vendas(date, date, boolean) to authenticated;
