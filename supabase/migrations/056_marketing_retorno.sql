-- FEAT-MKT-002 — ações de marketing de retorno: regras configuráveis por empresa, fila de clientes a contatar
-- (um por vez pelo WhatsApp), registro dos envios e resultado (o cliente voltou? quanto gerou?).
-- Tipos de regra:
--   servico   — o veículo fez um serviço do catálogo há X dias e não voltou para repetir (ex.: troca de óleo a cada 180 dias)
--   recusado  — item recusado no orçamento há X dias, sem OS do veículo depois
--   inativo   — cliente sem nenhuma OS há X dias
-- Aditiva: tabelas novas e funções. Nada é criado de exemplo: cada empresa monta as suas regras (modelos sugeridos na tela).

create table if not exists public.marketing_regras (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  tipo text not null check (tipo in ('servico', 'recusado', 'inativo')),
  nome text not null check (length(nome) between 1 and 80),
  servico_id uuid references public.catalogo_servicos(id),
  dias integer not null check (dias between 1 and 3650),
  repetir_dias integer not null default 90 check (repetir_dias between 1 and 3650),
  mensagem text not null check (length(mensagem) between 10 and 800),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint marketing_regras_servico_chk check (tipo <> 'servico' or servico_id is not null)
);
create index if not exists marketing_regras_filial_idx on public.marketing_regras (filial_id) where deleted_at is null;

create table if not exists public.marketing_envios (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  regra_id uuid not null references public.marketing_regras(id),
  cliente_id uuid not null references public.clientes(id),
  veiculo_id uuid references public.veiculos(id),
  -- o que motivou (OS do serviço, item recusado ou última OS) — para conferência
  referencia_id uuid,
  acao text not null check (acao in ('enviado', 'descartado')),
  usuario_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists marketing_envios_regra_cliente_idx on public.marketing_envios (regra_id, cliente_id, created_at desc);
create index if not exists marketing_envios_filial_idx on public.marketing_envios (filial_id, created_at desc);

alter table public.marketing_regras enable row level security;
alter table public.marketing_envios enable row level security;
drop policy if exists mkt_regras_select on public.marketing_regras;
create policy mkt_regras_select on public.marketing_regras for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente']));
drop policy if exists mkt_regras_insert on public.marketing_regras;
create policy mkt_regras_insert on public.marketing_regras for insert to authenticated
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor']));
drop policy if exists mkt_regras_update on public.marketing_regras;
create policy mkt_regras_update on public.marketing_regras for update to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor']));
drop policy if exists mkt_envios_select on public.marketing_envios;
create policy mkt_envios_select on public.marketing_envios for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente']));
drop policy if exists mkt_envios_insert on public.marketing_envios;
create policy mkt_envios_insert on public.marketing_envios for insert to authenticated
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente'])
              and exists (select 1 from public.marketing_regras r where r.id = marketing_envios.regra_id and r.filial_id = marketing_envios.filial_id));
revoke all on public.marketing_regras, public.marketing_envios from anon;
revoke delete, truncate, references, trigger on public.marketing_regras from authenticated;
revoke update, delete, truncate, references, trigger on public.marketing_envios from authenticated;
grant select, insert, update on public.marketing_regras to authenticated;
grant select, insert on public.marketing_envios to authenticated;

-- candidatos de uma regra: quem deve ser contatado agora (não mostra quem já recebeu/foi descartado nesta regra
-- dentro de repetir_dias). Definer + filtro de filial/papel aqui dentro (mesmo padrão dos relatórios).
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
      select o.veiculo_id, o.id os_id, o.data_abertura
        from public.os_servicos s join public.ordens_servico o on o.id = s.os_id
       where (o.filial_id = r.filial_id or o.filial_id is null) and s.servico_id = r.servico_id
         and o.status <> 'cancelada' and coalesce(s.status, '') <> 'cancelado' and o.veiculo_id is not null
    ), ult as (
      select distinct on (f.veiculo_id) f.veiculo_id, f.os_id, f.data_abertura from feitas f order by f.veiculo_id, f.data_abertura desc
    )
    select c.id, c.nome, c.tipo_pessoa, coalesce(c.telefone, c.telefone2), v.id, v.placa, btrim(concat_ws(' ', v.marca, v.modelo)),
           u.os_id, u.data_abertura, (select cs.nome from public.catalogo_servicos cs where cs.id = r.servico_id), null::numeric,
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
revoke all on function public.marketing_candidatos(uuid, int) from public, anon;
grant execute on function public.marketing_candidatos(uuid, int) to authenticated;

-- resultado: dos enviados no período, quantos clientes voltaram (OS aberta até N dias depois do envio) e quanto geraram
create or replace function public.marketing_resultados_retorno(p_inicio date, p_fim date, p_janela_dias int default 60)
returns table (regra_id uuid, regra text, tipo text, enviados bigint, descartados bigint, voltaram bigint, receita numeric)
language plpgsql stable security definer set search_path = public as $$
declare v_fil uuid[] := public.get_filiais_permitidas(); v_tz text;
begin
  if public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor', 'atendente']) then raise exception 'sem permissão'; end if;
  v_tz := public.fuso_da_filial(v_fil[1]);
  return query
  with env as (
    select e.* from public.marketing_envios e
     where e.filial_id = any (v_fil)
       and e.created_at >= (p_inicio::timestamp at time zone v_tz) and e.created_at < ((p_fim + 1)::timestamp at time zone v_tz)
  ), volta as (
    select e.id, (select o.total_geral from public.ordens_servico o
                   where o.cliente_id = e.cliente_id and o.status <> 'cancelada'
                     and o.created_at > e.created_at and o.created_at <= e.created_at + make_interval(days => greatest(1, least(coalesce(p_janela_dias, 60), 365)))
                   order by o.created_at limit 1) total
      from env e where e.acao = 'enviado'
  )
  select r.id, r.nome, r.tipo,
         count(*) filter (where e.acao = 'enviado'), count(*) filter (where e.acao = 'descartado'),
         count(vo.total) filter (where e.acao = 'enviado'), coalesce(sum(vo.total), 0)::numeric
    from env e join public.marketing_regras r on r.id = e.regra_id left join volta vo on vo.id = e.id
   group by r.id, r.nome, r.tipo
   order by 4 desc;
end $$;
revoke all on function public.marketing_resultados_retorno(date, date, int) from public, anon;
grant execute on function public.marketing_resultados_retorno(date, date, int) to authenticated;
