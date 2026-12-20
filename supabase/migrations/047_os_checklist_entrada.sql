-- FEAT-OS-CHECKLIST-001 — checklist de entrada (vistoria) da OS.
-- Aditiva: coluna nova anulável em config_oficina, tabela nova, bucket privado de fotos.
-- Modelo do checklist: config_oficina.checklist_modelo (cada empresa/filial configura o seu; nulo = padrão do app).
-- Preenchimento: os_checklists (1 por OS e tipo), com cópia do modelo usado, respostas, fotos e ciência do cliente.

-- 1) modelo por empresa
alter table public.config_oficina add column if not exists checklist_modelo jsonb;
do $$ begin
  alter table public.config_oficina add constraint config_oficina_checklist_modelo_chk
    check (checklist_modelo is null or (jsonb_typeof(checklist_modelo) = 'object' and pg_column_size(checklist_modelo) <= 30000));
exception when duplicate_object then null; end $$;

-- 2) checklist preenchido
create table if not exists public.os_checklists (
  id uuid primary key default gen_random_uuid(),
  os_id uuid not null references public.ordens_servico(id),
  filial_id uuid references public.filiais(id),
  tipo text not null default 'entrada' check (tipo in ('entrada', 'saida')),
  modelo jsonb not null check (jsonb_typeof(modelo) = 'object' and pg_column_size(modelo) <= 30000),
  respostas jsonb not null default '{}'::jsonb check (jsonb_typeof(respostas) = 'object' and pg_column_size(respostas) <= 100000),
  fotos jsonb not null default '[]'::jsonb check (jsonb_typeof(fotos) = 'array' and jsonb_array_length(fotos) <= 30),
  ciencia_nome text check (ciencia_nome is null or length(ciencia_nome) <= 120),
  ciencia_assinatura text check (ciencia_assinatura is null or (ciencia_assinatura like 'data:image/png;base64,%' and length(ciencia_assinatura) <= 250000)),
  ciencia_em timestamptz,
  concluido boolean not null default false,
  concluido_em timestamptz,
  preenchido_por uuid default auth.uid(),
  atualizado_por uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists os_checklists_os_tipo_uk on public.os_checklists (os_id, tipo) where deleted_at is null;
create index if not exists os_checklists_filial_idx on public.os_checklists (filial_id);

-- filial vem da OS; datas e autor automáticos; checklist concluído (cliente deu ciência) só a gestão altera
create or replace function public.os_checklists_bi() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  select os.filial_id into new.filial_id from public.ordens_servico os where os.id = new.os_id;
  if tg_op = 'UPDATE' then
    if new.os_id <> old.os_id or new.tipo <> old.tipo then
      raise exception 'Não é permitido mudar a OS ou o tipo do checklist.';
    end if;
    if old.concluido and public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor']) then
      raise exception 'Checklist já concluído com ciência do cliente: só a gestão pode alterar.';
    end if;
    new.created_at := old.created_at;
    new.preenchido_por := old.preenchido_por;
  end if;
  if new.concluido and (tg_op = 'INSERT' or not old.concluido) then
    new.concluido_em := now();
  elsif not new.concluido then
    new.concluido_em := null;
  end if;
  new.updated_at := now();
  new.atualizado_por := auth.uid();
  return new;
end $$;
drop trigger if exists os_checklists_bi on public.os_checklists;
create trigger os_checklists_bi before insert or update on public.os_checklists
  for each row execute function public.os_checklists_bi();

alter table public.os_checklists enable row level security;
-- mesmas regras dos serviços da OS: vê quem vê a OS; grava gestão, atendente e mecânico; sem DELETE (soft delete)
drop policy if exists os_checklists_select on public.os_checklists;
create policy os_checklists_select on public.os_checklists for select to authenticated
  using (exists (select 1 from public.ordens_servico os where os.id = os_checklists.os_id));
drop policy if exists os_checklists_insert on public.os_checklists;
create policy os_checklists_insert on public.os_checklists for insert to authenticated
  with check (public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente', 'mecanico'])
              and exists (select 1 from public.ordens_servico os where os.id = os_checklists.os_id));
drop policy if exists os_checklists_update on public.os_checklists;
create policy os_checklists_update on public.os_checklists for update to authenticated
  using (public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente', 'mecanico'])
         and exists (select 1 from public.ordens_servico os where os.id = os_checklists.os_id))
  with check (public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente', 'mecanico'])
              and exists (select 1 from public.ordens_servico os where os.id = os_checklists.os_id));
grant select, insert, update on public.os_checklists to authenticated;

-- 3) fotos: bucket privado; caminho "<os_id>/<arquivo>"; vê e envia quem vê a OS (envio: mesmos papéis); sem apagar
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('os-checklist', 'os-checklist', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists os_checklist_fotos_select on storage.objects;
create policy os_checklist_fotos_select on storage.objects for select to authenticated
  using (bucket_id = 'os-checklist'
         and exists (select 1 from public.ordens_servico os where os.id::text = (storage.foldername(name))[1]));
drop policy if exists os_checklist_fotos_insert on storage.objects;
create policy os_checklist_fotos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'os-checklist'
              and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente', 'mecanico'])
              and exists (select 1 from public.ordens_servico os where os.id::text = (storage.foldername(name))[1]));
