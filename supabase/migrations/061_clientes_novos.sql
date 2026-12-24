-- FEAT-MKT-005 — clientes novos (visão anual/mensal, "não voltou há 1/3/6 meses", exportar nomes e celulares) e campanha
-- "Cliente novo que não voltou", junto das outras campanhas (mesma fila, mesmos envios e resultados).
-- "Cliente novo" = primeira OS do cliente na empresa dentro do período. Tudo por empresa/filial, com o fuso da empresa.
-- Aditiva: novo valor de tipo, coluna anulável publico (pf/pj; nulo = todos), funções novas/recriadas.

alter table public.marketing_regras drop constraint if exists marketing_regras_tipo_check;
alter table public.marketing_regras add constraint marketing_regras_tipo_check check (tipo = any (array['servico', 'recusado', 'inativo', 'novo']));
alter table public.marketing_regras add column if not exists publico text;
do $$ begin
  alter table public.marketing_regras add constraint marketing_regras_publico_chk check (publico is null or publico in ('pf', 'pj'));
exception when duplicate_object then null; end $$;

-- clientes cuja PRIMEIRA visita (OS) caiu no período, com o que é preciso para decidir a abordagem
create or replace function public.marketing_clientes_novos(p_inicio date, p_fim date)
returns table (cliente_id uuid, nome text, tipo_pessoa text, telefone text, email text, primeira_visita date, ultima_visita date,
               visitas int, gasto numeric, dias_sem_voltar int, primeiro_servico text, placa text, veiculo text,
               ultimo_contato date, nps int)
language plpgsql stable security definer set search_path = public as $$
declare v_fil uuid[] := public.get_filiais_permitidas(); v_f uuid; v_tz text;
begin
  if public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor', 'atendente']) then raise exception 'sem permissão'; end if;
  if p_fim < p_inicio or p_fim - p_inicio > 1830 then raise exception 'período inválido'; end if;
  v_f := v_fil[1];
  v_tz := public.fuso_da_filial(v_f);
  return query
  with v as (
    select o.cliente_id, count(*) n, min((o.data_abertura at time zone v_tz)::date) primeira, max((o.data_abertura at time zone v_tz)::date) ultima,
           sum(o.total_geral) gasto, (array_agg(o.id order by o.data_abertura))[1] os1, (array_agg(o.veiculo_id order by o.data_abertura desc))[1] vei
      from public.ordens_servico o
     where (o.filial_id = v_f or o.filial_id is null) and o.status <> 'cancelada' and o.cliente_id is not null
     group by o.cliente_id
  )
  select c.id, c.nome, c.tipo_pessoa, coalesce(c.telefone, c.telefone2), c.email, v.primeira, v.ultima, v.n::int, round(v.gasto, 2),
         ((now() at time zone v_tz)::date - v.ultima)::int,
         (select string_agg(distinct cs.nome, ', ') from public.os_servicos s join public.catalogo_servicos cs on cs.id = s.servico_id where s.os_id = v.os1),
         ve.placa, btrim(concat_ws(' ', ve.marca, ve.modelo)),
         (select max(e.created_at at time zone v_tz)::date from public.marketing_envios e where e.cliente_id = c.id and e.acao = 'enviado'),
         (select p.nps::int from public.pesquisas_satisfacao p where p.cliente_id = c.id and p.respondida_em is not null order by p.respondida_em desc limit 1)
    from v join public.clientes c on c.id = v.cliente_id left join public.veiculos ve on ve.id = v.vei
   where v.primeira between p_inicio and p_fim
   order by v.primeira desc;
end $$;
revoke all on function public.marketing_clientes_novos(date, date) from public, anon;
grant execute on function public.marketing_clientes_novos(date, date) to authenticated;

-- campanhas: ramo "novo" e público (pf/pj) também no "inativo"
create or replace function public.marketing_candidatos(p_regra uuid, p_limite int default 300)
returns table (cliente_id uuid, cliente text, tipo_pessoa text, telefone text, veiculo_id uuid, placa text, veiculo text,
               referencia_id uuid, referencia_em timestamptz, detalhe text, valor numeric, dias int,
               km_ritmo_mes int, km_estimado int, km_rodados int)
language plpgsql stable security definer set search_path = public as $$
declare r public.marketing_regras%rowtype; v_fil uuid[] := public.get_filiais_permitidas(); v_tz text;
begin
  if public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor', 'atendente']) then raise exception 'sem permissão'; end if;
  select * into r from public.marketing_regras where id = p_regra and deleted_at is null and filial_id = any (v_fil);
  if not found then return; end if;
  v_tz := public.fuso_da_filial(r.filial_id);

  if r.tipo = 'servico' then
    return query
    with feitas as (
      select o.veiculo_id, o.id os_id, o.data_abertura, s.servico_id, nullif(o.km_entrada, 0) km_os
        from public.os_servicos s join public.ordens_servico o on o.id = s.os_id
       where (o.filial_id = r.filial_id or o.filial_id is null)
         and s.servico_id = any (coalesce((select array_agg(gi.servico_id) from public.servico_grupo_itens gi join public.servico_grupos sg on sg.id = gi.grupo_id and sg.deleted_at is null where gi.grupo_id = r.grupo_id), r.servico_ids, array[r.servico_id]))
         and o.status <> 'cancelada' and coalesce(s.status, '') <> 'cancelado' and o.veiculo_id is not null
    ), ult as (
      select distinct on (f.veiculo_id) f.veiculo_id, f.os_id, f.data_abertura, f.servico_id, f.km_os from feitas f order by f.veiculo_id, f.data_abertura desc
    ), est as (
      select u.*, rk.km_dia,
             case when rk.km_dia is not null then round(rk.km_ref + rk.km_dia * (current_date - rk.d_ref))::int end km_est,
             -- km rodado desde o serviço = ritmo do veículo × dias (não depende do km digitado naquela OS, que pode estar errado)
             -- só dentro do prazo máximo: além dele o veículo entra pelos dias e a estimativa de km de um período longo não é confiável
             case when rk.km_dia is not null and u.data_abertura >= now() - make_interval(days => r.dias)
                  then round(rk.km_dia * (current_date - u.data_abertura::date))::int end km_rod
        from ult u left join lateral (select * from public.veiculo_ritmo_km(r.filial_id, u.veiculo_id) where r.km_intervalo is not null) rk on true
    )
    select c.id, c.nome, c.tipo_pessoa, coalesce(c.telefone, c.telefone2), v.id, v.placa, btrim(concat_ws(' ', v.marca, v.modelo)),
           e.os_id, e.data_abertura, (select cs.nome from public.catalogo_servicos cs where cs.id = e.servico_id), null::numeric,
           (current_date - (e.data_abertura at time zone v_tz)::date)::int,
           round(e.km_dia * 30)::int, e.km_est, e.km_rod
      from est e join public.veiculos v on v.id = e.veiculo_id join public.clientes c on c.id = v.cliente_id
     where coalesce(v.ativo, true)
       and (
         -- por km: veículo com ritmo conhecido → chama quando rodou o intervalo desde o serviço
         (r.km_intervalo is not null and e.km_rod is not null and e.km_rod >= r.km_intervalo and e.data_abertura < now() - interval '15 days')
         -- por dias: limite máximo (e regra sem km, ou veículo sem histórico de km)
         or e.data_abertura < now() - make_interval(days => r.dias))
       and not exists (select 1 from public.marketing_envios en where en.regra_id = r.id and en.cliente_id = c.id
                         and coalesce(en.veiculo_id, v.id) = v.id and en.created_at > now() - make_interval(days => r.repetir_dias))
     order by case when r.km_intervalo is not null and e.km_rod is not null then e.km_rod::numeric / r.km_intervalo end desc nulls last, e.data_abertura desc
     limit greatest(1, least(coalesce(p_limite, 300), 2000));

  elsif r.tipo = 'recusado' then
    return query
    select distinct on (i.id) c.id, c.nome, c.tipo_pessoa, coalesce(c.telefone, c.telefone2), v.id, v.placa, btrim(concat_ws(' ', v.marca, v.modelo)),
           i.id, i.decidido_em, i.nome_servico, i.subtotal::numeric, (current_date - (i.decidido_em at time zone v_tz)::date)::int,
           null::int, null::int, null::int
      from public.orcamento_itens i
      join public.orcamentos o on o.id = i.orcamento_id
      join public.clientes c on c.id = o.cliente_id
      left join public.veiculos v on v.id = o.veiculo_id
     where (o.filial_id = r.filial_id or o.filial_id is null) and i.decisao = 'recusado' and i.decidido_em is not null
       and i.decidido_em < now() - make_interval(days => r.dias)
       and i.decidido_em > now() - make_interval(days => r.dias + 365)
       and not exists (select 1 from public.ordens_servico os2 where os2.status <> 'cancelada' and os2.created_at > i.decidido_em
                         and (os2.veiculo_id = o.veiculo_id or (o.veiculo_id is null and os2.cliente_id = c.id)))
       and not exists (select 1 from public.marketing_envios e where e.regra_id = r.id and e.cliente_id = c.id
                         and e.created_at > now() - make_interval(days => r.repetir_dias))
     order by i.id, i.decidido_em desc
     limit greatest(1, least(coalesce(p_limite, 300), 2000));

  elsif r.tipo = 'novo' then
    -- cliente novo que não voltou: veio UMA vez (1ª visita nos últimos 12 meses + o prazo) e não voltou há X dias
    return query
    with v as (
      select o.cliente_id, count(*) n, min(o.data_abertura) primeira, max(o.data_abertura) ultima, sum(o.total_geral) gasto,
             (array_agg(o.id order by o.data_abertura))[1] os1, (array_agg(o.veiculo_id order by o.data_abertura desc))[1] vei
        from public.ordens_servico o
       where (o.filial_id = r.filial_id or o.filial_id is null) and o.status <> 'cancelada' and o.cliente_id is not null
       group by o.cliente_id
    )
    select c.id, c.nome, c.tipo_pessoa, coalesce(c.telefone, c.telefone2), ve.id, ve.placa, btrim(concat_ws(' ', ve.marca, ve.modelo)),
           v.os1, v.primeira,
           (select string_agg(distinct cs.nome, ', ') from public.os_servicos s join public.catalogo_servicos cs on cs.id = s.servico_id where s.os_id = v.os1),
           v.gasto::numeric, (current_date - (v.ultima at time zone v_tz)::date)::int,
           null::int, null::int, null::int
      from v join public.clientes c on c.id = v.cliente_id left join public.veiculos ve on ve.id = v.vei
     where v.n = 1 and v.ultima < now() - make_interval(days => r.dias)
       and v.primeira > now() - make_interval(days => r.dias + 365)
       and (r.publico is null or (r.publico = 'pj') = (c.tipo_pessoa = 'juridica'))
       and not exists (select 1 from public.marketing_envios e where e.regra_id = r.id and e.cliente_id = c.id
                         and e.created_at > now() - make_interval(days => r.repetir_dias))
     order by v.gasto desc nulls last, v.ultima desc
     limit greatest(1, least(coalesce(p_limite, 300), 2000));

  else -- inativo
    return query
    with ult as (
      select distinct on (o.cliente_id) o.cliente_id, o.id os_id, o.data_abertura, o.veiculo_id
        from public.ordens_servico o
       where (o.filial_id = r.filial_id or o.filial_id is null) and o.status <> 'cancelada' and o.cliente_id is not null
       order by o.cliente_id, o.data_abertura desc
    )
    select c.id, c.nome, c.tipo_pessoa, coalesce(c.telefone, c.telefone2), v.id, v.placa, btrim(concat_ws(' ', v.marca, v.modelo)),
           u.os_id, u.data_abertura, null::text, null::numeric, (current_date - (u.data_abertura at time zone v_tz)::date)::int,
           null::int, null::int, null::int
      from ult u join public.clientes c on c.id = u.cliente_id left join public.veiculos v on v.id = u.veiculo_id
     where u.data_abertura < now() - make_interval(days => r.dias)
       and (r.publico is null or (r.publico = 'pj') = (c.tipo_pessoa = 'juridica'))
       and not exists (select 1 from public.marketing_envios e where e.regra_id = r.id and e.cliente_id = c.id
                         and e.created_at > now() - make_interval(days => r.repetir_dias))
     order by u.data_abertura desc
     limit greatest(1, least(coalesce(p_limite, 300), 2000));
  end if;
end $$;

