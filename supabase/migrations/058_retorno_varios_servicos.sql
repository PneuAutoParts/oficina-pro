-- FEAT-MKT-002 · ajuste: uma regra de "revisão por serviço" pode juntar VÁRIOS serviços do catálogo
-- (o catálogo costuma ter o mesmo serviço com nomes diferentes, ex.: alinhamento de utilitário, de passeio, de van).
-- Aditiva: coluna anulável servico_ids (nulo = só servico_id, como antes).
alter table public.marketing_regras add column if not exists servico_ids uuid[];
do $$ begin
  alter table public.marketing_regras add constraint marketing_regras_servico_ids_chk
    check (servico_ids is null or (cardinality(servico_ids) between 1 and 50 and servico_id = servico_ids[1]));
exception when duplicate_object then null; end $$;

create or replace function public.marketing_candidatos(p_regra uuid, p_limite int default 300)
returns table (cliente_id uuid, cliente text, tipo_pessoa text, telefone text, veiculo_id uuid, placa text, veiculo text,
               referencia_id uuid, referencia_em timestamptz, detalhe text, valor numeric, dias int)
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
      select o.veiculo_id, o.id os_id, o.data_abertura, s.servico_id
        from public.os_servicos s join public.ordens_servico o on o.id = s.os_id
       where (o.filial_id = r.filial_id or o.filial_id is null)
         and s.servico_id = any (coalesce(r.servico_ids, array[r.servico_id]))
         and o.status <> 'cancelada' and coalesce(s.status, '') <> 'cancelado' and o.veiculo_id is not null
    ), ult as (
      select distinct on (f.veiculo_id) f.veiculo_id, f.os_id, f.data_abertura, f.servico_id from feitas f order by f.veiculo_id, f.data_abertura desc
    )
    select c.id, c.nome, c.tipo_pessoa, coalesce(c.telefone, c.telefone2), v.id, v.placa, btrim(concat_ws(' ', v.marca, v.modelo)),
           u.os_id, u.data_abertura, (select cs.nome from public.catalogo_servicos cs where cs.id = u.servico_id), null::numeric,
           (current_date - (u.data_abertura at time zone v_tz)::date)::int
      from ult u join public.veiculos v on v.id = u.veiculo_id join public.clientes c on c.id = v.cliente_id
     where u.data_abertura < now() - make_interval(days => r.dias) and coalesce(v.ativo, true)
       and not exists (select 1 from public.marketing_envios e where e.regra_id = r.id and e.cliente_id = c.id
                         and coalesce(e.veiculo_id, v.id) = v.id and e.created_at > now() - make_interval(days => r.repetir_dias))
     order by u.data_abertura desc
     limit greatest(1, least(coalesce(p_limite, 300), 2000));

  elsif r.tipo = 'recusado' then
    return query
    select distinct on (i.id) c.id, c.nome, c.tipo_pessoa, coalesce(c.telefone, c.telefone2), v.id, v.placa, btrim(concat_ws(' ', v.marca, v.modelo)),
           i.id, i.decidido_em, i.nome_servico, i.subtotal::numeric, (current_date - (i.decidido_em at time zone v_tz)::date)::int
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

  else -- inativo
    return query
    with ult as (
      select distinct on (o.cliente_id) o.cliente_id, o.id os_id, o.data_abertura, o.veiculo_id
        from public.ordens_servico o
       where (o.filial_id = r.filial_id or o.filial_id is null) and o.status <> 'cancelada' and o.cliente_id is not null
       order by o.cliente_id, o.data_abertura desc
    )
    select c.id, c.nome, c.tipo_pessoa, coalesce(c.telefone, c.telefone2), v.id, v.placa, btrim(concat_ws(' ', v.marca, v.modelo)),
           u.os_id, u.data_abertura, null::text, null::numeric, (current_date - (u.data_abertura at time zone v_tz)::date)::int
      from ult u join public.clientes c on c.id = u.cliente_id left join public.veiculos v on v.id = u.veiculo_id
     where u.data_abertura < now() - make_interval(days => r.dias)
       and not exists (select 1 from public.marketing_envios e where e.regra_id = r.id and e.cliente_id = c.id
                         and e.created_at > now() - make_interval(days => r.repetir_dias))
     order by u.data_abertura desc
     limit greatest(1, least(coalesce(p_limite, 300), 2000));
  end if;
end $$;
