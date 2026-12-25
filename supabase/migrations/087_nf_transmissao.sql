-- NF-EMI-002 (2026-12-25) — transmissão das notas pelo provedor (Edge Functions nf-transmitir e nf-webhook).
-- * Provedor "simulado": testa o fluxo inteiro (transmitir → autorizada → cancelar) SEM valor fiscal e SEM contrato.
--   Só é aceito no ambiente de homologação (regra no banco).
-- * Chave de acesso do provedor: no cofre (Vault), uma por filial; só o servidor (service_role) lê. A tela só sabe se
--   há chave e quando foi enviada (fiscal_config.provedor_token_em).
-- * Uso do mês (USO-001): só conta nota autorizada em PRODUÇÃO (homologação e simulação não entram na cobrança).

alter table public.fiscal_config drop constraint if exists fiscal_config_provedor_check;
alter table public.fiscal_config add constraint fiscal_config_provedor_check
  check (provedor in ('nenhum', 'focus_nfe', 'nfe_io', 'plugnotas', 'outro', 'simulado'));
alter table public.fiscal_config drop constraint if exists fiscal_config_simulado_homologacao;
alter table public.fiscal_config add constraint fiscal_config_simulado_homologacao
  check (provedor is distinct from 'simulado' or coalesce(ambiente, 'homologacao') = 'homologacao');
alter table public.fiscal_config add column if not exists provedor_token_em timestamptz;

create or replace function public.fiscal_salvar_token_provedor(p_filial uuid, p_token text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare v_id uuid; v_nome text := 'nf_provedor_token_' || p_filial::text;
begin
  if length(coalesce(p_token, '')) < 8 then raise exception 'Chave de acesso inválida.'; end if;
  select id into v_id from vault.secrets where name = v_nome;
  if v_id is null then perform vault.create_secret(p_token, v_nome, 'NF-EMI-002 chave do provedor de notas');
  else perform vault.update_secret(v_id, p_token); end if;
  insert into public.fiscal_config (filial_id, provedor_token_em, updated_at) values (p_filial, now(), now())
  on conflict (filial_id) do update set provedor_token_em = now(), updated_at = now();
end $$;

create or replace function public.fiscal_ler_token_provedor(p_filial uuid) returns text
language sql stable security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'nf_provedor_token_' || p_filial::text
$$;

create or replace function public.fiscal_remover_token_provedor(p_filial uuid) returns void
language plpgsql security definer set search_path = public, vault as $$
begin
  delete from vault.secrets where name = 'nf_provedor_token_' || p_filial::text;
  update public.fiscal_config set provedor_token_em = null, updated_at = now() where filial_id = p_filial;
end $$;

revoke all on function public.fiscal_salvar_token_provedor(uuid, text), public.fiscal_ler_token_provedor(uuid), public.fiscal_remover_token_provedor(uuid) from public, anon, authenticated;
grant execute on function public.fiscal_salvar_token_provedor(uuid, text), public.fiscal_ler_token_provedor(uuid), public.fiscal_remover_token_provedor(uuid) to service_role;

-- uso: só produção conta (à prova de falha, como antes)
create or replace function public.uso_nota_autorizada() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'autorizada' and coalesce(new.ambiente, 'homologacao') = 'producao'
     and (tg_op = 'INSERT' or old.status is distinct from 'autorizada') then
    begin
      perform public.uso_registrar((select empresa_id from public.filiais where id = new.filial_id), new.filial_id, 'nota', null, new.id);
    exception when others then
      raise warning 'USO-001: nota % não contada: %', new.id, sqlerrm;
    end;
  end if;
  return new;
end $$;
