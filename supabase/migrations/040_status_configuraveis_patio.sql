-- 040_status_configuraveis_patio — FEAT-OS-STATUS-001 (pedido do dono 2026-12-19):
-- "em vez de status fixo, opção para ir adicionando quantos status forem necessários — status da OS e status dos
-- tipos de serviço — na configuração" + "acompanhar o pátio pelo status".
--
-- Regra: cada status configurado pertence a uma FASE, que é um dos status fixos que já existem no banco
-- (ordens_servico.status / os_servicos.status). O financeiro, os relatórios, o faturamento e o cronômetro continuam
-- olhando a fase; o status configurado é a "etapa" dentro da fase (ex.: fase em_execucao → "Na retífica").
-- Aditiva: tabela nova, 2 colunas novas anuláveis, gatilhos novos. Nenhum dado existente é alterado
-- (status_config_id nulo = status padrão da fase).

create table if not exists public.os_status_config (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('os', 'servico')),
  nome text not null check (length(btrim(nome)) between 1 and 40),
  cor text not null default '#64748b' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  fase text not null,
  ordem integer not null default 100,
  ativo boolean not null default true,
  padrao boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint os_status_config_fase_valida check (
    (tipo = 'os' and fase in ('aberta', 'em_execucao', 'aguardando_peca', 'aguardando_aprovacao', 'concluida', 'faturada', 'cancelada'))
    or (tipo = 'servico' and fase in ('pendente', 'em_execucao', 'pausado', 'concluido', 'cancelado'))
  ),
  constraint os_status_config_padrao_ativo check (not padrao or ativo)
);
comment on table public.os_status_config is
  'FEAT-OS-STATUS-001: status configuráveis da OS (tipo os) e dos serviços da OS (tipo servico). fase = status fixo do sistema ao qual o status pertence; padrao = o status que representa a fase (não pode ser desativado).';
create unique index if not exists os_status_config_nome_uniq on public.os_status_config (tipo, lower(btrim(nome)));
create unique index if not exists os_status_config_padrao_uniq on public.os_status_config (tipo, fase) where padrao;

alter table public.os_status_config enable row level security;
drop policy if exists os_status_config_select on public.os_status_config;
create policy os_status_config_select on public.os_status_config for select to authenticated using (true);
drop policy if exists os_status_config_insert on public.os_status_config;
create policy os_status_config_insert on public.os_status_config for insert to authenticated
  with check (public.get_user_role() in ('super_admin', 'gerencial', 'gestor') and not padrao);
drop policy if exists os_status_config_update on public.os_status_config;
create policy os_status_config_update on public.os_status_config for update to authenticated
  using (public.get_user_role() in ('super_admin', 'gerencial', 'gestor'))
  with check (public.get_user_role() in ('super_admin', 'gerencial', 'gestor'));
-- sem policy de delete: status sai de uso com ativo = false

-- o padrão de cada fase não muda de fase nem deixa de ser padrão
create or replace function public.os_status_config_proteger()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.padrao and (new.fase <> old.fase or new.tipo <> old.tipo or not new.padrao) then
    raise exception 'O status padrão de uma fase não pode mudar de fase nem deixar de ser padrão (só nome, cor e ordem).';
  end if;
  if not old.padrao and new.padrao then
    raise exception 'Não é possível tornar um status padrão.';
  end if;
  if new.tipo <> old.tipo then
    raise exception 'Não é possível mudar o tipo do status.';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists trg_os_status_config_proteger on public.os_status_config;
create trigger trg_os_status_config_proteger before update on public.os_status_config
  for each row execute function public.os_status_config_proteger();

insert into public.os_status_config (tipo, nome, cor, fase, ordem, padrao) values
  ('os', 'Aberta', '#64748b', 'aberta', 10, true),
  ('os', 'Aguardando aprovação', '#f97316', 'aguardando_aprovacao', 20, true),
  ('os', 'Em execução', '#3b82f6', 'em_execucao', 30, true),
  ('os', 'Aguardando peça', '#f59e0b', 'aguardando_peca', 40, true),
  ('os', 'Concluída', '#10b981', 'concluida', 50, true),
  ('os', 'Faturada', '#8b5cf6', 'faturada', 60, true),
  ('os', 'Cancelada', '#ef4444', 'cancelada', 70, true),
  ('servico', 'Pendente', '#64748b', 'pendente', 10, true),
  ('servico', 'Em execução', '#3b82f6', 'em_execucao', 20, true),
  ('servico', 'Pausado', '#f59e0b', 'pausado', 30, true),
  ('servico', 'Concluído', '#10b981', 'concluido', 40, true),
  ('servico', 'Cancelado', '#ef4444', 'cancelado', 50, true)
on conflict do nothing;

alter table public.ordens_servico add column if not exists status_config_id uuid references public.os_status_config (id);
alter table public.os_servicos add column if not exists status_config_id uuid references public.os_status_config (id);
comment on column public.ordens_servico.status_config_id is 'FEAT-OS-STATUS-001: etapa configurada dentro da fase (status). Nulo = status padrão da fase.';
comment on column public.os_servicos.status_config_id is 'FEAT-OS-STATUS-001: etapa configurada dentro da fase (status). Nulo = status padrão da fase.';

-- coerência status (fase) × status configurado:
-- * mudou só a fase (código antigo, cronômetro, botões da OS) → etapa volta ao padrão (nulo)
-- * escolheu uma etapa → ela tem de ser do mesmo tipo e da mesma fase do status gravado
create or replace function public.os_status_coerencia()
returns trigger language plpgsql set search_path = public as $$
declare
  v_tipo text := case when tg_table_name = 'ordens_servico' then 'os' else 'servico' end;
  v_fase text;
  v_ativo boolean;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status
     and new.status_config_id is not distinct from old.status_config_id then
    new.status_config_id := null;
  end if;
  if new.status_config_id is not null
     and (tg_op = 'INSERT' or new.status_config_id is distinct from old.status_config_id or new.status is distinct from old.status) then
    select fase, ativo into v_fase, v_ativo from public.os_status_config where id = new.status_config_id and tipo = v_tipo;
    if v_fase is null then
      raise exception 'Status configurado inválido para %.', case when v_tipo = 'os' then 'a OS' else 'o serviço' end;
    end if;
    if not v_ativo then
      raise exception 'Este status está desativado.';
    end if;
    if v_fase <> coalesce(new.status, '') then
      raise exception 'O status escolhido pertence à fase "%", mas a % está em "%".', v_fase,
        case when v_tipo = 'os' then 'OS' else 'execução do serviço' end, new.status;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_os_status_coerencia on public.ordens_servico;
create trigger trg_os_status_coerencia before insert or update of status, status_config_id on public.ordens_servico
  for each row execute function public.os_status_coerencia();
drop trigger if exists trg_os_status_coerencia on public.os_servicos;
create trigger trg_os_status_coerencia before insert or update of status, status_config_id on public.os_servicos
  for each row execute function public.os_status_coerencia();

-- histórico de status da OS (tempo no pátio por status)
create table if not exists public.os_status_historico (
  id bigint generated always as identity primary key,
  os_id uuid not null references public.ordens_servico (id) on delete cascade,
  status text not null,
  status_config_id uuid references public.os_status_config (id),
  usuario_id uuid,
  entrou_em timestamptz not null default now(),
  origem text not null default 'sistema'
);
create index if not exists os_status_historico_os_idx on public.os_status_historico (os_id, entrou_em desc);
comment on table public.os_status_historico is
  'FEAT-OS-STATUS-001: cada mudança de status (fase ou etapa) da OS. Gravada só pelo gatilho; leitura segue a visibilidade da OS.';
alter table public.os_status_historico enable row level security;
drop policy if exists os_status_historico_select on public.os_status_historico;
create policy os_status_historico_select on public.os_status_historico for select to authenticated
  using (exists (select 1 from public.ordens_servico o where o.id = os_status_historico.os_id));

create or replace function public.os_status_registrar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status or new.status_config_id is distinct from old.status_config_id then
    insert into public.os_status_historico (os_id, status, status_config_id, usuario_id)
    values (new.id, new.status, new.status_config_id, auth.uid());
  end if;
  return null;
end $$;
revoke all on function public.os_status_registrar() from public, anon, authenticated;
drop trigger if exists trg_os_status_registrar on public.ordens_servico;
create trigger trg_os_status_registrar after insert or update of status, status_config_id on public.ordens_servico
  for each row execute function public.os_status_registrar();

-- OS que já estão no pátio (criadas no sistema, não faturadas/canceladas): ponto de partida do histórico
insert into public.os_status_historico (os_id, status, status_config_id, entrou_em, origem)
select o.id, o.status, o.status_config_id, coalesce(o.updated_at, o.data_abertura, now()), 'migracao_040'
  from public.ordens_servico o
 where o.origem is null and o.status not in ('faturada', 'cancelada')
   and not exists (select 1 from public.os_status_historico h where h.os_id = o.id);
