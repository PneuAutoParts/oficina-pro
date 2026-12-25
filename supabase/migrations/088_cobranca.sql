-- COBRANCA-001 (2026-12-25) — cobrança das assinaturas: faturas mensais (plano + excedente do mês anterior),
-- modo manual (sem gateway) ou Asaas (boleto, Pix e cartão no mesmo link). Só o administrador da plataforma mexe.
-- * plataforma_config: uma linha só — gateway, ambiente, carência e preço do excedente (decisões do dono, editáveis).
-- * planos_precos: preços aprovados (SITE-003). O site lê de src/lib/planos.ts; a cobrança lê daqui (mudar nos dois).
-- * faturas: uma por oficina e competência (mês). Status: aberta → paga | atrasada | cancelada.
-- * A oficina só LÊ as próprias faturas (tela Meu plano). Chave do Asaas no cofre (Vault).
-- * Nesta versão "atrasada" só avisa a oficina (faixa no sistema); o bloqueio em modo leitura fica para decisão do dono.

create table if not exists public.plataforma_config (
  id boolean primary key default true check (id),
  gateway text not null default 'manual' check (gateway in ('manual', 'asaas')),
  ambiente text not null default 'sandbox' check (ambiente in ('sandbox', 'producao')),
  dias_carencia int not null default 7 check (dias_carencia between 0 and 60),
  dia_vencimento int not null default 10 check (dia_vencimento between 1 and 28),
  excedente_nota numeric(10,2) check (excedente_nota is null or excedente_nota >= 0),       -- null = ainda não cobrado
  excedente_consulta numeric(10,2) check (excedente_consulta is null or excedente_consulta >= 0),
  chave_em timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.plataforma_config (id) values (true) on conflict do nothing;

create table if not exists public.planos_precos (
  plano text primary key check (plano in ('oficina', 'gestao', 'fiscal', 'completo')),
  mensal numeric(10,2) not null check (mensal >= 0),
  meses_pagos_no_anual int not null default 10 check (meses_pagos_no_anual between 1 and 12)
);
insert into public.planos_precos (plano, mensal) values ('oficina', 149), ('gestao', 249), ('fiscal', 349), ('completo', 479)
on conflict (plano) do nothing;

create table if not exists public.faturas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  competencia date not null,                         -- 1º dia do mês cobrado
  plano text not null, periodo text not null,
  valor_plano numeric(10,2) not null default 0,
  excedente_notas int not null default 0, excedente_consultas int not null default 0,
  valor_excedente numeric(10,2) not null default 0,
  valor_total numeric(10,2) not null check (valor_total >= 0),
  descricao text,
  vencimento date not null,
  status text not null default 'aberta' check (status in ('aberta', 'paga', 'atrasada', 'cancelada')),
  gateway text not null default 'manual', gateway_id text, link_pagamento text,
  pago_em timestamptz, forma_pagamento text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (empresa_id, competencia)
);
create index if not exists faturas_status_idx on public.faturas (status, vencimento);
alter table public.assinaturas add column if not exists cobranca_cliente_id text;
alter table public.assinaturas add column if not exists cobranca_email text check (cobranca_email is null or length(cobranca_email) <= 160);

alter table public.plataforma_config enable row level security;
alter table public.planos_precos enable row level security;
alter table public.faturas enable row level security;
revoke all on public.plataforma_config, public.planos_precos, public.faturas from anon, authenticated;
grant select on public.faturas to authenticated;
drop policy if exists faturas_select on public.faturas;
create policy faturas_select on public.faturas for select to authenticated
  using ((empresa_id = public.get_user_empresa() and public.get_user_role() in ('super_admin', 'gerencial', 'gestor', 'financeiro'))
         or public.sou_admin_plataforma());
grant select, insert, update on public.faturas, public.plataforma_config to service_role;
grant select on public.planos_precos to service_role;

-- chave do Asaas no cofre (só servidor)
create or replace function public.cobranca_salvar_chave(p_chave text) returns void language plpgsql security definer set search_path = public, vault as $$
declare v_id uuid;
begin
  if length(coalesce(p_chave, '')) < 10 then raise exception 'Chave inválida.'; end if;
  select id into v_id from vault.secrets where name = 'cobranca_asaas_chave';
  if v_id is null then perform vault.create_secret(p_chave, 'cobranca_asaas_chave', 'COBRANCA-001 chave Asaas');
  else perform vault.update_secret(v_id, p_chave); end if;
  update public.plataforma_config set chave_em = now(), updated_at = now();
end $$;
create or replace function public.cobranca_ler_chave() returns text language sql stable security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'cobranca_asaas_chave'
$$;
revoke all on function public.cobranca_salvar_chave(text), public.cobranca_ler_chave() from public, anon, authenticated;
grant execute on function public.cobranca_salvar_chave(text), public.cobranca_ler_chave() to service_role;

/** Plataforma: configuração (sem a chave) */
create or replace function public.plataforma_cobranca() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  return (select to_jsonb(c) - 'id' from public.plataforma_config c)
    || jsonb_build_object('precos', (select jsonb_object_agg(plano, mensal) from public.planos_precos),
                          'faturas', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'empresa', e.nome, 'competencia', f.competencia, 'plano', f.plano,
                            'valor_total', f.valor_total, 'valor_excedente', f.valor_excedente, 'vencimento', f.vencimento, 'status', f.status, 'gateway', f.gateway,
                            'link', f.link_pagamento, 'pago_em', f.pago_em) order by f.competencia desc, e.nome)
                          from public.faturas f join public.empresas e on e.id = f.empresa_id where f.competencia >= (current_date - interval '13 months')), '[]'::jsonb));
end $$;

create or replace function public.plataforma_cobranca_salvar(p_gateway text, p_ambiente text, p_dias_carencia int, p_dia_vencimento int,
  p_excedente_nota numeric, p_excedente_consulta numeric) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  update public.plataforma_config set gateway = p_gateway, ambiente = p_ambiente, dias_carencia = p_dias_carencia, dia_vencimento = p_dia_vencimento,
    excedente_nota = p_excedente_nota, excedente_consulta = p_excedente_consulta, updated_at = now();
end $$;

/** gera (sem duplicar) as faturas de uma competência para as oficinas ativas (não cobra quem está em teste ou cancelado).
    Mensal: preço do plano todo mês. Anual: preço × meses pagos, só no mês de aniversário do início.
    Excedente: uso do mês ANTERIOR × preço por unidade (só se o preço estiver definido). Devolve as faturas criadas. */
create or replace function public.plataforma_gerar_faturas(p_competencia date) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_comp date := date_trunc('month', p_competencia)::date; c public.plataforma_config; a record; v_plano numeric; v_exc jsonb;
  v_n int; v_q int; v_vexc numeric; v_ids uuid[] := '{}'; v_id uuid;
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  select * into c from public.plataforma_config;
  for a in select s.*, p.mensal, p.meses_pagos_no_anual from public.assinaturas s join public.empresas e on e.id = s.empresa_id and e.ativo
           join public.planos_precos p on p.plano = s.plano where s.status in ('ativa', 'atrasada') loop
    if exists (select 1 from public.faturas where empresa_id = a.empresa_id and competencia = v_comp) then continue; end if;
    v_plano := case when a.periodo = 'anual' then
                 case when extract(month from a.inicio) = extract(month from v_comp) then a.mensal * a.meses_pagos_no_anual else 0 end
               else a.mensal end;
    v_exc := public.uso_resumo(a.empresa_id, (v_comp - interval '1 month')::date);
    v_n := coalesce((v_exc->>'excedente_notas')::int, 0); v_q := coalesce((v_exc->>'excedente_consultas')::int, 0);
    v_vexc := coalesce(v_n * c.excedente_nota, 0) + coalesce(v_q * c.excedente_consulta, 0);
    if v_plano + v_vexc <= 0 then continue; end if;
    insert into public.faturas (empresa_id, competencia, plano, periodo, valor_plano, excedente_notas, excedente_consultas, valor_excedente, valor_total, descricao, vencimento, gateway)
    values (a.empresa_id, v_comp, a.plano, a.periodo, v_plano, case when c.excedente_nota is null then 0 else v_n end, case when c.excedente_consulta is null then 0 else v_q end,
            v_vexc, v_plano + v_vexc,
            format('Plano %s (%s) — %s', public.plano_nome(a.plano), a.periodo, to_char(v_comp, 'MM/YYYY')) || case when v_vexc > 0 then format(' + excedente (%s notas, %s consultas)', v_n, v_q) else '' end,
            make_date(extract(year from v_comp)::int, extract(month from v_comp)::int, c.dia_vencimento), c.gateway)
    returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;
  return jsonb_build_object('criadas', coalesce(array_length(v_ids, 1), 0), 'ids', to_jsonb(v_ids));
end $$;

/** baixa manual / cancelamento pela Plataforma (modo manual ou acerto) */
create or replace function public.plataforma_fatura_status(p_id uuid, p_status text, p_forma text default null) returns void language plpgsql security definer set search_path = public as $$
declare f public.faturas;
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  if p_status not in ('aberta', 'paga', 'cancelada') then raise exception 'Situação inválida.'; end if;
  update public.faturas set status = p_status, pago_em = case when p_status = 'paga' then now() else null end,
    forma_pagamento = case when p_status = 'paga' then coalesce(p_forma, 'manual') else null end, updated_at = now()
  where id = p_id returning * into f;
  if f.id is null then raise exception 'Fatura não encontrada.'; end if;
  perform public.cobranca_atualizar_assinatura(f.empresa_id);
end $$;

/** situação da assinatura segue as faturas: alguma vencida há mais que a carência e não paga → atrasada; senão ativa (não mexe em teste/cancelada) */
create or replace function public.cobranca_atualizar_assinatura(p_empresa uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_car int := (select dias_carencia from public.plataforma_config); v_atraso boolean;
begin
  update public.faturas set status = 'atrasada', updated_at = now() where empresa_id = p_empresa and status = 'aberta' and vencimento < current_date;
  v_atraso := exists (select 1 from public.faturas where empresa_id = p_empresa and status = 'atrasada' and vencimento + v_car < current_date);
  update public.assinaturas set status = case when v_atraso then 'atrasada' else 'ativa' end, updated_at = now()
  where empresa_id = p_empresa and status in ('ativa', 'atrasada');
end $$;

/** faturas da oficina logada (tela Meu plano) */
create or replace function public.minhas_faturas() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'competencia', competencia, 'descricao', descricao, 'valor_total', valor_total, 'vencimento', vencimento,
    'status', status, 'link', link_pagamento, 'pago_em', pago_em) order by competencia desc), '[]'::jsonb)
  from public.faturas where empresa_id = public.get_user_empresa()
    and public.get_user_role() in ('super_admin', 'gerencial', 'gestor', 'financeiro') and status <> 'cancelada'
$$;

revoke all on function public.plataforma_cobranca(), public.plataforma_cobranca_salvar(text, text, int, int, numeric, numeric), public.plataforma_gerar_faturas(date),
  public.plataforma_fatura_status(uuid, text, text), public.minhas_faturas() from public, anon;
grant execute on function public.plataforma_cobranca(), public.plataforma_cobranca_salvar(text, text, int, int, numeric, numeric), public.plataforma_gerar_faturas(date),
  public.plataforma_fatura_status(uuid, text, text), public.minhas_faturas() to authenticated;
revoke all on function public.cobranca_atualizar_assinatura(uuid) from public, anon, authenticated;
grant execute on function public.cobranca_atualizar_assinatura(uuid) to service_role;
