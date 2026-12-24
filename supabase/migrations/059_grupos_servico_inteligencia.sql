-- FEAT-MKT-003 — grupos de serviço (as "variáveis") e inteligência "Serviços que voltam".
-- Grupo = nome + itens do catálogo (ex.: "Alinhamento" = 8 variações). Regras e relatórios usam o grupo.
-- Lista de genéricos ignorados na inteligência (ex.: "SERVIÇOS DIVERSOS"). Tudo por empresa/filial.
-- Aditiva: tabelas novas, coluna anulável marketing_regras.grupo_id, funções novas/recriadas.

create table if not exists public.servico_grupos (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  nome text not null check (length(nome) between 1 and 60),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists servico_grupos_nome_uk on public.servico_grupos (filial_id, lower(nome)) where deleted_at is null;

create table if not exists public.servico_grupo_itens (
  grupo_id uuid not null references public.servico_grupos(id),
  filial_id uuid not null references public.filiais(id),
  servico_id uuid not null references public.catalogo_servicos(id),
  created_at timestamptz not null default now(),
  primary key (grupo_id, servico_id)
);
-- um item do catálogo pertence a um grupo só (por empresa)
create unique index if not exists servico_grupo_itens_servico_uk on public.servico_grupo_itens (filial_id, servico_id);

create table if not exists public.servico_inteligencia_ignorar (
  filial_id uuid not null references public.filiais(id),
  servico_id uuid not null references public.catalogo_servicos(id),
  created_at timestamptz not null default now(),
  primary key (filial_id, servico_id)
);

alter table public.marketing_regras add column if not exists grupo_id uuid references public.servico_grupos(id);

alter table public.servico_grupos enable row level security;
alter table public.servico_grupo_itens enable row level security;
alter table public.servico_inteligencia_ignorar enable row level security;
do $$ declare t text; begin
  foreach t in array array['servico_grupos', 'servico_grupo_itens', 'servico_inteligencia_ignorar'] loop
    execute format('drop policy if exists %1$s_select on public.%1$s', t);
    execute format($p$create policy %1$s_select on public.%1$s for select to authenticated
      using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','atendente'])) $p$, t);
    execute format('drop policy if exists %1$s_insert on public.%1$s', t);
    execute format($p$create policy %1$s_insert on public.%1$s for insert to authenticated
      with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor'])) $p$, t);
    execute format('revoke all on public.%1$s from anon', t);
    execute format('revoke update, delete, truncate, references, trigger on public.%1$s from authenticated', t);
    execute format('grant select, insert on public.%1$s to authenticated', t);
  end loop;
end $$;
-- grupo: renomear e desativar (deleted_at); itens e ignorados: a gestão pode tirar (é configuração, não histórico)
drop policy if exists servico_grupos_update on public.servico_grupos;
create policy servico_grupos_update on public.servico_grupos for update to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']));
grant update (nome, deleted_at) on public.servico_grupos to authenticated;
drop policy if exists servico_grupo_itens_delete on public.servico_grupo_itens;
create policy servico_grupo_itens_delete on public.servico_grupo_itens for delete to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']));
drop policy if exists servico_inteligencia_ignorar_delete on public.servico_inteligencia_ignorar;
create policy servico_inteligencia_ignorar_delete on public.servico_inteligencia_ignorar for delete to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor']));
grant delete on public.servico_grupo_itens, public.servico_inteligencia_ignorar to authenticated;

-- inteligência: por grupo (ou serviço solto), execuções, veículos, % que repetem, intervalo típico (P25/mediana/P75),
-- amostras, veículos vencidos agora (última vez há mais que a mediana), ticket médio, regra existente.
-- Ignora genéricos, OS canceladas e de garantia/retorno, e intervalos curtos (< 15 dias = retrabalho, não ciclo).
create or replace function public.servico_inteligencia(p_meses int default 24, p_limite int default 40)
returns table (chave text, grupo_id uuid, servico_id uuid, nome text, variacoes int, execucoes bigint, veiculos bigint,
               veiculos_repetem bigint, pct_repetem numeric, p25 numeric, mediana numeric, p75 numeric, amostras bigint,
               vencidos_agora bigint, ticket_medio numeric, regra_id uuid, regra_dias int, generico boolean)
language plpgsql stable security definer set search_path = public as $$
declare v_fil uuid[] := public.get_filiais_permitidas(); v_f uuid;
begin
  if public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor', 'atendente']) then raise exception 'sem permissão'; end if;
  v_f := v_fil[1];
  return query
  with feitos as materialized (
    select coalesce('g:' || gi.grupo_id::text, 's:' || s.servico_id::text) k, gi.grupo_id gid, s.servico_id sid,
           o.veiculo_id, o.data_abertura::date d, s.subtotal
      from public.os_servicos s
      join public.ordens_servico o on o.id = s.os_id
      left join public.servico_grupo_itens gi on gi.servico_id = s.servico_id and gi.filial_id = v_f
             and exists (select 1 from public.servico_grupos sg0 where sg0.id = gi.grupo_id and sg0.deleted_at is null)
     where (o.filial_id = v_f or o.filial_id is null) and s.servico_id is not null and o.veiculo_id is not null
       and o.status <> 'cancelada' and coalesce(s.status, '') <> 'cancelado'
       and upper(coalesce(o.tipo_atendimento, '')) !~ '(GARANTIA|RETORNO)'
       and o.data_abertura >= now() - make_interval(months => greatest(3, least(coalesce(p_meses, 24), 120)))
       and not exists (select 1 from public.servico_inteligencia_ignorar ig where ig.filial_id = v_f and ig.servico_id = s.servico_id)
  ), dia as (
    select distinct k, veiculo_id, d from feitos
  ), gaps as (
    select k, veiculo_id, d - lag(d) over (partition by k, veiculo_id order by d) gap from dia
  ), ult as (
    select k, veiculo_id, max(d) ultima from dia group by k, veiculo_id
  ), base as (
    select f.k, max(f.gid::text)::uuid gid, case when max(f.gid::text) is null then max(f.sid::text)::uuid end sid,
           count(distinct f.sid) nvar, count(*) exec, count(distinct f.veiculo_id) veic, avg(f.subtotal) ticket
      from feitos f group by f.k
  ), est as (
    select g.k, count(distinct g.veiculo_id) rep, count(*) amo,
           percentile_cont(0.25) within group (order by g.gap) p25, percentile_cont(0.5) within group (order by g.gap) med,
           percentile_cont(0.75) within group (order by g.gap) p75
      from gaps g where g.gap >= 15 group by g.k
  )
  select b.k, b.gid, b.sid,
         coalesce((select sg.nome from public.servico_grupos sg where sg.id = b.gid), (select cs.nome from public.catalogo_servicos cs where cs.id = b.sid)),
         b.nvar::int, b.exec, b.veic, coalesce(e.rep, 0), round(100.0 * coalesce(e.rep, 0) / nullif(b.veic, 0), 1),
         round(e.p25::numeric), round(e.med::numeric), round(e.p75::numeric), coalesce(e.amo, 0),
         (select count(*) from ult u where u.k = b.k and e.med is not null and u.ultima < current_date - e.med::int),
         round(b.ticket, 2),
         r.id, r.dias,
         (b.gid is null and exists (select 1 from public.catalogo_servicos cs where cs.id = b.sid
            and lower(translate(cs.nome, 'ÁÀÂÃÉÊÍÓÔÕÚÇáàâãéêíóôõúç', 'AAAAEEIOOOUCaaaaeeiooouc')) ~ '(diversos|geral|outros|mao de obra|avulso)'))
    from base b
    left join est e on e.k = b.k
    left join lateral (
      select mr.id, mr.dias from public.marketing_regras mr
       where mr.filial_id = v_f and mr.deleted_at is null and mr.tipo = 'servico'
         and ((b.gid is not null and mr.grupo_id = b.gid)
           or (b.gid is null and mr.grupo_id is null and b.sid = any (coalesce(mr.servico_ids, array[mr.servico_id]))))
       order by mr.ativo desc, mr.created_at limit 1) r on true
   order by b.exec desc
   limit greatest(1, least(coalesce(p_limite, 40), 200));
end $$;
revoke all on function public.servico_inteligencia(int, int) from public, anon;
grant execute on function public.servico_inteligencia(int, int) to authenticated;

-- sugestão de grupos: serviços soltos (usados 5+ vezes, não ignorados) com a mesma palavra principal
-- (1ª palavra significativa do nome, sem acento e sem plural: "PASTILHAS"/"PASTILHA" → PASTILHA). A gestão confirma.
create or replace function public.servico_sugestao_grupos()
returns table (palavra text, servicos jsonb, usos bigint)
language plpgsql stable security definer set search_path = public as $$
declare v_f uuid := (public.get_filiais_permitidas())[1];
begin
  if public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor']) then raise exception 'sem permissão'; end if;
  return query
  with uso as (
    select s.servico_id, count(*) n from public.os_servicos s join public.ordens_servico o on o.id = s.os_id
     where (o.filial_id = v_f or o.filial_id is null) and o.status <> 'cancelada' and s.servico_id is not null
     group by s.servico_id having count(*) >= 5
  ), cand as (
    select cs.id, cs.nome, u.n,
           (select regexp_replace(w, 'S$', '') from unnest(regexp_split_to_array(
              upper(translate(cs.nome, 'ÁÀÂÃÉÊÍÓÔÕÚÇáàâãéêíóôõúç', 'AAAAEEIOOOUCaaaaeeiooouc')), '[^A-Z0-9]+')) with ordinality t(w, i)
             where length(w) >= 4 and w not in ('TROCA', 'TROCAR', 'SERVICO', 'SERVICOS', 'CONSERTO', 'REPARO', 'INSTALACAO', 'MONTAGEM', 'VERIFICAR', 'REVISAO', 'COMPLETA', 'COMPLETO')
             order by i limit 1) palavra
      from uso u join public.catalogo_servicos cs on cs.id = u.servico_id
     where not exists (select 1 from public.servico_grupo_itens gi join public.servico_grupos sg on sg.id = gi.grupo_id and sg.deleted_at is null
                        where gi.filial_id = v_f and gi.servico_id = cs.id)
       and not exists (select 1 from public.servico_inteligencia_ignorar ig where ig.filial_id = v_f and ig.servico_id = cs.id)
  )
  select c.palavra, jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'usos', c.n) order by c.n desc), sum(c.n)::bigint
    from cand c where c.palavra is not null
   group by c.palavra having count(*) >= 2
   order by sum(c.n) desc limit 30;
end $$;
revoke all on function public.servico_sugestao_grupos() from public, anon;
grant execute on function public.servico_sugestao_grupos() to authenticated;

-- candidatos: regra com grupo usa os itens do grupo (senão, servico_ids / servico_id como antes)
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
         and s.servico_id = any (coalesce((select array_agg(gi.servico_id) from public.servico_grupo_itens gi join public.servico_grupos sg on sg.id = gi.grupo_id and sg.deleted_at is null where gi.grupo_id = r.grupo_id), r.servico_ids, array[r.servico_id]))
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
