-- SITE-001 (2026-12-25) — contatos ("leads") do formulário do site de apresentação (/site).
-- Visitante sem login só ENVIA, por uma função que confere os dados; ninguém lê pela API, a não ser o administrador
-- da plataforma (tela Plataforma). Sem acesso direto à tabela para anon/authenticated.
create table if not exists public.site_leads (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(nome) between 2 and 120),
  oficina text check (oficina is null or length(oficina) <= 120),
  telefone text check (telefone is null or length(telefone) <= 30),
  email text check (email is null or length(email) <= 160),
  cidade text check (cidade is null or length(cidade) <= 80),
  mensagem text check (mensagem is null or length(mensagem) <= 1000),
  origem text check (origem is null or length(origem) <= 60),
  atendido boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.site_leads enable row level security;
revoke all on public.site_leads from anon, authenticated;
drop policy if exists site_leads_plataforma on public.site_leads;
create policy site_leads_plataforma on public.site_leads for select to authenticated
  using (exists (select 1 from public.plataforma_admins a where a.user_id = auth.uid()));
drop policy if exists site_leads_plataforma_upd on public.site_leads;
create policy site_leads_plataforma_upd on public.site_leads for update to authenticated
  using (exists (select 1 from public.plataforma_admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.plataforma_admins a where a.user_id = auth.uid()));
grant select, update (atendido) on public.site_leads to authenticated;

create or replace function public.site_lead_registrar(p_nome text, p_oficina text, p_telefone text, p_email text, p_cidade text, p_mensagem text, p_origem text, p_site text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_tel text := nullif(regexp_replace(coalesce(p_telefone, ''), '[^0-9+() -]', '', 'g'), ''); v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  -- campo escondido do formulário: robô preenche, pessoa não vê
  if coalesce(p_site, '') <> '' then return jsonb_build_object('ok', true); end if;
  if length(trim(coalesce(p_nome, ''))) < 2 then raise exception 'Informe seu nome.'; end if;
  if v_tel is null and v_email is null then raise exception 'Informe um telefone ou e-mail para contato.'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido.'; end if;
  if v_tel is not null and length(regexp_replace(v_tel, '\D', '', 'g')) < 10 then raise exception 'Telefone inválido (com DDD).'; end if;
  -- limite simples contra repetição
  if (select count(*) from public.site_leads where created_at > now() - interval '1 hour'
        and ((v_tel is not null and telefone = v_tel) or (v_email is not null and email = v_email))) >= 3 then
    return jsonb_build_object('ok', true);
  end if;
  insert into public.site_leads (nome, oficina, telefone, email, cidade, mensagem, origem)
  values (left(trim(p_nome), 120), nullif(left(trim(coalesce(p_oficina, '')), 120), ''), left(v_tel, 30), left(v_email, 160),
          nullif(left(trim(coalesce(p_cidade, '')), 80), ''), nullif(left(trim(coalesce(p_mensagem, '')), 1000), ''), left(coalesce(p_origem, 'site'), 60));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.site_lead_registrar(text, text, text, text, text, text, text, text) from public;
grant execute on function public.site_lead_registrar(text, text, text, text, text, text, text, text) to anon, authenticated;
