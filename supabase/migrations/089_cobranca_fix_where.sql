-- COBRANCA-001 (correção, 2026-12-25): o banco exige WHERE em UPDATE (pg_safeupdate). A tabela tem uma linha só (id = true).
create or replace function public.plataforma_cobranca_salvar(p_gateway text, p_ambiente text, p_dias_carencia int, p_dia_vencimento int,
  p_excedente_nota numeric, p_excedente_consulta numeric) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  update public.plataforma_config set gateway = p_gateway, ambiente = p_ambiente, dias_carencia = p_dias_carencia, dia_vencimento = p_dia_vencimento,
    excedente_nota = p_excedente_nota, excedente_consulta = p_excedente_consulta, updated_at = now() where id;
end $$;
create or replace function public.cobranca_salvar_chave(p_chave text) returns void language plpgsql security definer set search_path = public, vault as $$
declare v_id uuid;
begin
  if length(coalesce(p_chave, '')) < 10 then raise exception 'Chave inválida.'; end if;
  select id into v_id from vault.secrets where name = 'cobranca_asaas_chave';
  if v_id is null then perform vault.create_secret(p_chave, 'cobranca_asaas_chave', 'COBRANCA-001 chave Asaas');
  else perform vault.update_secret(v_id, p_chave); end if;
  update public.plataforma_config set chave_em = now(), updated_at = now() where id;
end $$;
