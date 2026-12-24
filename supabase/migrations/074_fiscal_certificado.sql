-- F9 / FEAT-NF-002 fase 2a (2026-12-24) — configuração fiscal e certificado digital A1 (pré-configurado).
-- O arquivo .pfx e a senha ficam SÓ no Vault (nunca no navegador nem em tabela); a tabela guarda só o que é público
-- do certificado (titular, CNPJ, emissor, validade) para a tela avisar vencimento e CNPJ diferente.
-- Quem grava: a função do servidor fiscal-certificado (service_role), depois de abrir o .pfx e conferir a senha.

create table if not exists public.fiscal_config (
  filial_id uuid primary key references public.filiais(id),
  cnpj text check (cnpj is null or cnpj ~ '^\d{14}$'),
  uf text check (uf is null or uf ~ '^[A-Z]{2}$'),
  ambiente text not null default 'homologacao' check (ambiente in ('homologacao', 'producao')),
  cert_titular text, cert_cnpj text, cert_emissor text, cert_serial text,
  cert_valido_de timestamptz, cert_valido_ate timestamptz, cert_enviado_em timestamptz, cert_enviado_por uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table public.fiscal_config enable row level security;
revoke all on public.fiscal_config from anon, authenticated;
drop policy if exists fiscal_config_sel on public.fiscal_config;
create policy fiscal_config_sel on public.fiscal_config for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro']));
drop policy if exists fiscal_config_esc on public.fiscal_config;
create policy fiscal_config_esc on public.fiscal_config for all to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial']));
grant select on public.fiscal_config to authenticated;
-- a tela só altera os dados não sensíveis; os campos do certificado são gravados pelo servidor
grant insert (filial_id, cnpj, uf, ambiente, updated_at), update (cnpj, uf, ambiente, updated_at) on public.fiscal_config to authenticated;
drop trigger if exists trg_set_filial_id on public.fiscal_config;
create trigger trg_set_filial_id before insert on public.fiscal_config for each row execute function public.set_filial_id_padrao();

-- contexto de quem chama a função do servidor (filial e papel)
create or replace function public.fiscal_contexto_usuario() returns table (filial_id uuid, papel text)
language sql stable security definer set search_path = public as $$ select public.get_user_filial(), public.get_user_role() $$;
revoke all on function public.fiscal_contexto_usuario() from public, anon;
grant execute on function public.fiscal_contexto_usuario() to authenticated;

-- grava o certificado no Vault + dados públicos (só service_role, chamado pela função do servidor)
create or replace function public.fiscal_salvar_certificado(p_filial uuid, p_pfx_base64 text, p_senha text, p_meta jsonb, p_usuario uuid)
returns void language plpgsql security definer set search_path = public, vault as $$
declare v_id uuid; n text;
begin
  foreach n in array array['pfx', 'senha'] loop
    select id into v_id from vault.secrets where name = 'fiscal_cert_' || n || '_' || p_filial::text;
    if v_id is null then perform vault.create_secret(case n when 'pfx' then p_pfx_base64 else p_senha end, 'fiscal_cert_' || n || '_' || p_filial::text, 'FEAT-NF-002 certificado A1');
    else perform vault.update_secret(v_id, case n when 'pfx' then p_pfx_base64 else p_senha end); end if;
    v_id := null;
  end loop;
  insert into public.fiscal_config (filial_id, cert_titular, cert_cnpj, cert_emissor, cert_serial, cert_valido_de, cert_valido_ate, cert_enviado_em, cert_enviado_por, updated_at)
  values (p_filial, p_meta->>'titular', p_meta->>'cnpj', p_meta->>'emissor', p_meta->>'serial', (p_meta->>'valido_de')::timestamptz, (p_meta->>'valido_ate')::timestamptz, now(), p_usuario, now())
  on conflict (filial_id) do update set cert_titular = excluded.cert_titular, cert_cnpj = excluded.cert_cnpj, cert_emissor = excluded.cert_emissor, cert_serial = excluded.cert_serial,
    cert_valido_de = excluded.cert_valido_de, cert_valido_ate = excluded.cert_valido_ate, cert_enviado_em = now(), cert_enviado_por = p_usuario, updated_at = now();
end $$;
revoke all on function public.fiscal_salvar_certificado(uuid, text, text, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.fiscal_salvar_certificado(uuid, text, text, jsonb, uuid) to service_role;

create or replace function public.fiscal_remover_certificado(p_filial uuid) returns void
language plpgsql security definer set search_path = public, vault as $$
begin
  delete from vault.secrets where name in ('fiscal_cert_pfx_' || p_filial::text, 'fiscal_cert_senha_' || p_filial::text);
  update public.fiscal_config set cert_titular = null, cert_cnpj = null, cert_emissor = null, cert_serial = null, cert_valido_de = null, cert_valido_ate = null,
    cert_enviado_em = null, cert_enviado_por = null, updated_at = now() where filial_id = p_filial;
end $$;
revoke all on function public.fiscal_remover_certificado(uuid) from public, anon, authenticated;
grant execute on function public.fiscal_remover_certificado(uuid) to service_role;

-- leitura do certificado (para a futura consulta à SEFAZ, só no servidor)
create or replace function public.fiscal_ler_certificado(p_filial uuid) returns table (pfx text, senha text)
language sql stable security definer set search_path = public, vault as $$
  select (select decrypted_secret from vault.decrypted_secrets where name = 'fiscal_cert_pfx_' || p_filial::text),
         (select decrypted_secret from vault.decrypted_secrets where name = 'fiscal_cert_senha_' || p_filial::text)
$$;
revoke all on function public.fiscal_ler_certificado(uuid) from public, anon, authenticated;
grant execute on function public.fiscal_ler_certificado(uuid) to service_role;
