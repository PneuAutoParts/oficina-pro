-- FEAT-OS-ORC-CLI-001 — cadastrar e escolher o cliente sem sair da Nova OS / do Orçamento.
-- 1) cliente_buscar_duplicado: antes de cadastrar, avisa se já existe cliente com o mesmo celular (com ou sem o 9,
--    pelo código do país da empresa) ou com o mesmo CPF/CNPJ (só os dígitos). Segue a RLS de quem chama.
-- 2) cliente_resumo: visitas, total gasto, última visita, OS em aberto e orçamentos pendentes do cliente — para a
--    tela mostrar o histórico e evitar OS/orçamento duplicado. Segue a RLS de quem chama.
-- Aditiva: só funções novas.

create or replace function public.cliente_buscar_duplicado(p_telefone text default null, p_documento text default null)
returns table (id uuid, nome text, telefone text, cpf_cnpj text, motivo text)
language sql stable security invoker set search_path = public as $$
  with p as (
    select public.ddi_da_filial((public.get_filiais_permitidas())[1]) ddi,
           nullif(regexp_replace(coalesce(p_documento, ''), '\D', '', 'g'), '') doc
  ), t as (
    select public.tel_local(p_telefone, p.ddi) tel, p.ddi, p.doc from p
  ), t9 as (
    select t.*, case when t.ddi = '55' and length(t.tel) = 10 and substr(t.tel, 3, 1) in ('6', '7', '8', '9')
                     then left(t.tel, 2) || '9' || right(t.tel, 8)
                     when t.ddi = '55' and length(t.tel) = 11 and substr(t.tel, 3, 1) = '9'
                     then left(t.tel, 2) || right(t.tel, 8) end alt
      from t
  )
  select c.id, c.nome, c.telefone, c.cpf_cnpj,
         case when t9.doc is not null and length(t9.doc) >= 11 and regexp_replace(coalesce(c.cpf_cnpj, ''), '\D', '', 'g') = t9.doc then 'documento' else 'telefone' end
    from public.clientes c, t9
   where c.ativo is not false
     and ((t9.tel is not null and length(t9.tel) >= 8 and (public.tel_local(c.telefone, t9.ddi) in (t9.tel, t9.alt) or public.tel_local(c.telefone2, t9.ddi) in (t9.tel, t9.alt)))
       or (t9.doc is not null and length(t9.doc) >= 11 and regexp_replace(coalesce(c.cpf_cnpj, ''), '\D', '', 'g') = t9.doc))
   order by 5, c.created_at desc
   limit 5
$$;
revoke all on function public.cliente_buscar_duplicado(text, text) from public, anon;
grant execute on function public.cliente_buscar_duplicado(text, text) to authenticated;

create or replace function public.cliente_resumo(p_cliente uuid)
returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'visitas', (select count(*) from public.ordens_servico o where o.cliente_id = p_cliente and o.status <> 'cancelada'),
    'total_gasto', (select coalesce(round(sum(o.total_geral)::numeric, 2), 0) from public.ordens_servico o where o.cliente_id = p_cliente and o.status <> 'cancelada'),
    'ultima_visita', (select max(o.data_abertura) from public.ordens_servico o where o.cliente_id = p_cliente and o.status <> 'cancelada'),
    'os_abertas', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'numero', o.numero, 'status', o.status, 'veiculo_id', o.veiculo_id, 'data_abertura', o.data_abertura) order by o.data_abertura desc)
                              from public.ordens_servico o where o.cliente_id = p_cliente and o.status not in ('faturada', 'cancelada', 'concluida')), '[]'::jsonb),
    'orcamentos_pendentes', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'numero', r.numero, 'status', r.status, 'veiculo_id', r.veiculo_id, 'total', r.total_geral, 'criado', r.created_at) order by r.created_at desc)
                              from public.orcamentos r where r.cliente_id = p_cliente and r.status in ('rascunho', 'enviado', 'aprovado')
                               and r.os_id is null and r.convertido_em is null
                               and not exists (select 1 from public.ordens_servico o2 where o2.orcamento_id = r.id)), '[]'::jsonb)
  )
$$;
revoke all on function public.cliente_resumo(uuid) from public, anon;
grant execute on function public.cliente_resumo(uuid) to authenticated;
