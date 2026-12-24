-- FEAT-CRM-001 · correção da 048: o período das métricas contava o dia em UTC; agora conta pelo horário de Brasília
-- (um contato às 23h de um dia não pode cair no dia seguinte).
create or replace function public.whatsapp_metricas_origem(p_inicio date, p_fim date)
returns table (origem text, origem_id uuid, origem_nome text, contatos bigint, novos bigint, viraram_cliente bigint, com_os bigint,
               resposta_media_min numeric)
language sql stable security invoker set search_path = public as $$
  select c.origem, c.origem_id,
         coalesce(o.nome, case c.origem when 'anuncio' then 'Anúncio (Meta)' when 'cliente_base' then 'Cliente da base'
           when 'indicacao' then 'Indicação' when 'outro' then 'Outro' else 'Não identificado' end),
         count(*), count(*) filter (where not c.ja_era_cliente),
         count(*) filter (where not c.ja_era_cliente and c.cliente_id is not null),
         count(*) filter (where c.cliente_id is not null and exists (
           select 1 from public.ordens_servico os where os.cliente_id = c.cliente_id and os.created_at >= c.primeiro_contato_em)),
         round(avg(extract(epoch from (c.primeira_resposta_em - c.primeiro_contato_em)) / 60) filter (where c.primeira_resposta_em is not null), 1)
    from public.whatsapp_contatos c
    left join public.whatsapp_origens o on o.id = c.origem_id
   where c.primeiro_contato_em >= (p_inicio::timestamp at time zone 'America/Sao_Paulo')
     and c.primeiro_contato_em < ((p_fim + 1)::timestamp at time zone 'America/Sao_Paulo')
   group by 1, 2, 3
$$;
