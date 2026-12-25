-- CFG-LOGO-002 (2026-12-25): como a oficina aparece no menu e nos documentos — só o logo ou só o nome (nunca os dois repetidos).
-- 'logo' só vale se houver logo cadastrado; sem logo, o sistema mostra o nome. A nota fiscal mantém sempre a razão social.
alter table public.config_oficina add column if not exists identidade_modo text not null default 'logo'
  check (identidade_modo in ('logo', 'nome'));
