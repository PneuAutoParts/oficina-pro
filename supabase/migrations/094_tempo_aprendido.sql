-- TEMPO-001 (2026-12-25) — tempo de execução dos serviços: estimado pelo preço cobrado, informado, ou aprendido nas OS.
-- Aprovado pelo dono. Só acrescenta colunas e uma função de leitura; nenhum tempo ou preço muda sozinho.
--   catalogo_servicos.tempo_origem: de onde veio o tempo padrão ('informado' | 'preco' | 'real')
--   os_servicos.tempo_real_origem: 'cronometro' | 'informado' (perguntado ao concluir o serviço)
--   servicos_estatisticas(): por serviço e por tipo de veículo (e o total, tipo = 'todos'):
--     preço mais cobrado (mediana, últimos 24 meses) e tempo real mediano (entre 3 min e 24 h).
alter table public.catalogo_servicos add column if not exists tempo_origem text;
alter table public.catalogo_servicos drop constraint if exists catalogo_servicos_tempo_origem_check;
alter table public.catalogo_servicos add constraint catalogo_servicos_tempo_origem_check check (tempo_origem in ('informado', 'preco', 'real'));
update public.catalogo_servicos set tempo_origem = 'informado' where tempo_padrao > 0 and tempo_origem is null;

alter table public.os_servicos add column if not exists tempo_real_origem text;
alter table public.os_servicos drop constraint if exists os_servicos_tempo_real_origem_check;
alter table public.os_servicos add constraint os_servicos_tempo_real_origem_check check (tempo_real_origem in ('cronometro', 'informado'));
update public.os_servicos set tempo_real_origem = 'cronometro' where coalesce(tempo_acumulado_segundos, 0) > 0 and tempo_real_origem is null;

create or replace function public.servicos_estatisticas()
returns table (servico_id uuid, tipo_veiculo text, n_preco int, preco_mediano numeric, n_real int, tempo_real_mediano numeric)
language sql stable security invoker set search_path = public as $$
  with base as (
    select o.servico_id, v.tipo_veiculo, o.valor_unitario, o.tempo_real, coalesce(os.data_abertura, os.created_at) quando
    from os_servicos o
    join ordens_servico os on os.id = o.os_id
    left join veiculos v on v.id = os.veiculo_id
    where o.servico_id is not null
  )
  select servico_id, case when grouping(tipo_veiculo) = 1 then 'todos' else tipo_veiculo end,
    count(*) filter (where valor_unitario > 0 and quando > now() - interval '24 months')::int,
    round((percentile_cont(0.5) within group (order by valor_unitario) filter (where valor_unitario > 0 and quando > now() - interval '24 months'))::numeric, 2),
    count(*) filter (where tempo_real between 0.05 and 24)::int,
    round((percentile_cont(0.5) within group (order by tempo_real) filter (where tempo_real between 0.05 and 24))::numeric, 2)
  from base
  group by grouping sets ((servico_id, tipo_veiculo), (servico_id))
$$;
revoke all on function public.servicos_estatisticas() from public, anon;
grant execute on function public.servicos_estatisticas() to authenticated;
