-- FE-012 / REL (2026-12-26) — produtividade por mecânico.
-- Usa o que a oficina JÁ marca na OS (equipe por serviço com rateio — os_responsaveis, papel mecânico); sem equipe
-- marcada no serviço, vale quem usou o cronômetro (mesma regra da comissão). Só leitura, sem tabela nova.
-- OS concluídas ou faturadas no período (data de conclusão; se não houver, faturamento; se não, abertura).
-- OS do histórico importado ficam de fora (não têm mecânico). Nada novo é obrigatório.
set lock_timeout = '5s';

create or replace function public.relatorio_produtividade_mecanicos(p_inicio date, p_fim date)
returns table (
  colaborador_id uuid, nome text, os integer, servicos numeric, valor numeric,
  horas_estimadas numeric, horas_reais numeric, servicos_com_tempo integer, horas_estimadas_com_tempo numeric)
language sql stable security invoker set search_path = public as $$
  with os_periodo as (
    select o.id, o.filial_id
      from public.ordens_servico o
     where o.status in ('concluida', 'faturada')
       and coalesce(o.origem, '') <> 'historico'
       and o.filial_id = any (public.get_filiais_permitidas())
       and coalesce(o.data_conclusao, o.data_faturamento, o.data_abertura)::date between p_inicio and p_fim
  ),
  servicos as (
    select s.*, op.filial_id as fil
      from public.os_servicos s join os_periodo op on op.id = s.os_id
     where coalesce(s.status, '') <> 'cancelado'
  ),
  marcados as (  -- equipe marcada no serviço (rateio em %)
    select s.id as servico_id, r.colaborador_id, r.rateio / 100.0 as parte
      from servicos s join public.os_responsaveis r
        on r.os_id = s.os_id and r.item_tipo = 'servico' and r.item_id = s.id and r.papel = 'mecanico'
  ),
  pelo_cronometro as (  -- sem equipe marcada: quem usou o cronômetro
    select s.id as servico_id, c.id as colaborador_id, 1.0 as parte
      from servicos s
      join public.colaboradores c on c.user_id = s.mecanico_timer_id and c.filial_id = s.fil and c.deleted_at is null
     where s.mecanico_timer_id is not null and not exists (select 1 from marcados m where m.servico_id = s.id)
  ),
  atrib as (
    select * from marcados union all select * from pelo_cronometro
    union all  -- sem ninguém: aparece como "Sem mecânico marcado"
    select s.id, null::uuid, 1.0 from servicos s
     where not exists (select 1 from marcados m where m.servico_id = s.id)
       and not exists (select 1 from pelo_cronometro p where p.servico_id = s.id)
  )
  select a.colaborador_id, coalesce(c.nome, 'Sem mecânico marcado'),
         count(distinct s.os_id)::integer,
         round(sum(a.parte), 1),
         round(sum(coalesce(s.subtotal, 0) * a.parte), 2),
         round(sum(coalesce(s.tempo_estimado, 0) * a.parte), 1),
         round(sum(case when s.tempo_real > 0 then s.tempo_real * a.parte else 0 end), 1),
         count(*) filter (where s.tempo_real > 0)::integer,
         round(sum(case when s.tempo_real > 0 then coalesce(s.tempo_estimado, 0) * a.parte else 0 end), 1)
    from atrib a
    join servicos s on s.id = a.servico_id
    left join public.colaboradores c on c.id = a.colaborador_id
   group by a.colaborador_id, c.nome
   order by (a.colaborador_id is null), sum(coalesce(s.subtotal, 0) * a.parte) desc
$$;

revoke all on function public.relatorio_produtividade_mecanicos(date, date) from public, anon;
grant execute on function public.relatorio_produtividade_mecanicos(date, date) to authenticated;
