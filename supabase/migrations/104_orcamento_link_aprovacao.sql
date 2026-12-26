-- FEAT-ORC-OS-001 parte 4b (2026-12-26) — link de aprovação do orçamento para o cliente.
-- O cliente abre um link no celular (sem login) e aprova ou recusa item a item. A decisão grava nos mesmos campos
-- da etapa 4a (orcamento_itens.decisao/decidido_em): o resto do fluxo (lançar aprovados na OS / converter) não muda.
-- Só acrescenta: colunas anuláveis + funções novas. Nada é obrigatório: a oficina pode continuar marcando na tela.

set lock_timeout = '5s';

alter table public.orcamentos
  add column if not exists aprovacao_token text,
  add column if not exists aprovacao_expira_em timestamptz,
  add column if not exists aprovacao_respondida_em timestamptz,
  add column if not exists aprovacao_nome text,
  add column if not exists aprovacao_comentario text;
create unique index if not exists orcamentos_aprovacao_token_uk on public.orcamentos (aprovacao_token) where aprovacao_token is not null;
comment on column public.orcamentos.aprovacao_token is 'FEAT-ORC-OS-001 4b: chave do link público de aprovação (64 hex). Nulo = link ainda não gerado.';

-- gera (ou renova) o link. Roda com as permissões de quem chama (RLS da filial); perfis que mexem em orçamento.
create or replace function public.orcamento_link_gerar(p_orcamento uuid)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare v record; v_token text; v_expira timestamptz;
begin
  if coalesce(public.get_user_role(), '') not in ('super_admin', 'gerencial', 'gestor', 'atendente') then
    raise exception 'Seu perfil não pode enviar orçamento ao cliente.' using errcode = '42501';
  end if;
  select id, status, aprovacao_token, aprovacao_expira_em, data_validade into v
    from public.orcamentos where id = p_orcamento for update;
  if not found then raise exception 'Orçamento não encontrado.'; end if;
  if v.status in ('aprovado', 'convertido') then raise exception 'Este orçamento já foi lançado: não precisa mais de aprovação.'; end if;
  -- validade do link: a validade do orçamento (até o fim do dia), mas nunca menos de 3 dias a partir de agora
  v_expira := greatest(coalesce((v.data_validade + 1)::timestamptz, now() + interval '15 days'), now() + interval '3 days');
  v_token := case when v.aprovacao_token is not null and v.aprovacao_expira_em > now() then v.aprovacao_token
                  else replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '') end;
  update public.orcamentos
     set aprovacao_token = v_token, aprovacao_expira_em = v_expira,
         status = case when status = 'rascunho' then 'enviado' else status end,
         enviado_em = coalesce(enviado_em, now()), updated_at = now()
   where id = p_orcamento;
  return jsonb_build_object('token', v_token, 'expira_em', v_expira);
end $$;

-- página pública: lê só o mínimo pelo link (sem custo, sem observação interna, sem dado de outros clientes)
create or replace function public.orcamento_publico_obter(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('erro', 'link inválido'); end if;
  select o.*, c.nome as cliente_nome, v.placa, v.marca, v.modelo,
         cfg.nome_oficina, cfg.logo_url, cfg.telefone as oficina_telefone, cfg.ddi_padrao
    into r
    from public.orcamentos o
    left join public.clientes c on c.id = o.cliente_id
    left join public.veiculos v on v.id = o.veiculo_id
    left join public.config_oficina cfg on cfg.filial_id = o.filial_id
   where o.aprovacao_token = p_token;
  if not found then return jsonb_build_object('erro', 'link inválido'); end if;
  return jsonb_build_object(
    'oficina', coalesce(r.nome_oficina, 'Oficina'), 'logo', r.logo_url,
    'oficina_telefone', r.oficina_telefone, 'ddi', r.ddi_padrao,
    'primeiro_nome', split_part(coalesce(r.cliente_nome, ''), ' ', 1),
    'veiculo', nullif(trim(concat_ws(' ', r.marca, r.modelo)), ''), 'placa', r.placa,
    'numero', r.numero, 'validade', r.data_validade, 'condicao_pagamento', r.condicao_pagamento, 'observacoes', r.observacoes,
    'desconto', coalesce(r.desconto, 0), 'total_geral', coalesce(r.total_geral, 0),
    'respondido_em', r.aprovacao_respondida_em, 'nome', r.aprovacao_nome, 'comentario', r.aprovacao_comentario,
    'expirado', r.aprovacao_expira_em < now(),
    'fechado', r.status in ('aprovado', 'convertido'),
    'itens', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id, 'tipo', coalesce(i.tipo, 'servico'), 'descricao', i.nome_servico,
               'quantidade', coalesce(i.quantidade, 1), 'valor_unitario', coalesce(i.valor_unitario, 0),
               'desconto', coalesce(i.desconto_item, 0), 'subtotal', coalesce(i.subtotal, 0),
               'decisao', coalesce(i.decisao, 'pendente'))
             order by i.ordem nulls last, i.created_at)
        from public.orcamento_itens i where i.orcamento_id = r.id), '[]'::jsonb));
end $$;

-- resposta do cliente: só itens deste orçamento, só aprovado/recusado; pode mudar até a oficina lançar
create or replace function public.orcamento_publico_responder(p_token text, p_decisoes jsonb, p_nome text default null, p_comentario text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v record; n int := 0; d jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('erro', 'link inválido'); end if;
  if p_decisoes is null or jsonb_typeof(p_decisoes) <> 'array' or jsonb_array_length(p_decisoes) = 0 or jsonb_array_length(p_decisoes) > 300 then
    return jsonb_build_object('erro', 'Escolha aprovar ou recusar os itens.');
  end if;
  select id, status, aprovacao_expira_em into v from public.orcamentos where aprovacao_token = p_token for update;
  if not found then return jsonb_build_object('erro', 'link inválido'); end if;
  if v.status in ('aprovado', 'convertido') then return jsonb_build_object('erro', 'A oficina já deu andamento a este orçamento. Fale com a oficina para mudar.'); end if;
  if v.aprovacao_expira_em < now() then return jsonb_build_object('erro', 'Este link venceu. Peça um novo link à oficina.'); end if;

  for d in select * from jsonb_array_elements(p_decisoes) loop
    if coalesce(d ->> 'decisao', '') not in ('aprovado', 'recusado') or coalesce(d ->> 'id', '') !~ '^[0-9a-f-]{36}$' then continue; end if;
    update public.orcamento_itens set decisao = d ->> 'decisao', decidido_em = now()
     where id = (d ->> 'id')::uuid and orcamento_id = v.id;
    if found then n := n + 1; end if;
  end loop;
  if n = 0 then return jsonb_build_object('erro', 'Nenhum item válido foi respondido.'); end if;

  update public.orcamentos
     set aprovacao_respondida_em = now(),
         aprovacao_nome = nullif(left(trim(coalesce(p_nome, '')), 120), ''),
         aprovacao_comentario = nullif(left(trim(coalesce(p_comentario, '')), 1000), ''),
         updated_at = now()
   where id = v.id;
  return jsonb_build_object('ok', true, 'itens', n);
end $$;

alter function public.orcamento_link_gerar(uuid) set search_path = public;
revoke all on function public.orcamento_link_gerar(uuid) from public, anon;
grant execute on function public.orcamento_link_gerar(uuid) to authenticated;
revoke all on function public.orcamento_publico_obter(text) from public;
revoke all on function public.orcamento_publico_responder(text, jsonb, text, text) from public;
grant execute on function public.orcamento_publico_obter(text) to anon, authenticated;
grant execute on function public.orcamento_publico_responder(text, jsonb, text, text) to anon, authenticated;
