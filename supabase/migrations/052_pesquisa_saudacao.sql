-- FEAT-MKT-001 · ajuste da 051: saudação da página pública — pessoa física: primeiro nome; empresa: nome sem LTDA/ME/EIRELI;
-- sempre com iniciais maiúsculas (o cadastro tem muitos nomes em CAIXA ALTA).
create or replace function public.nome_saudacao(p_nome text, p_tipo text) returns text
language sql immutable parallel safe set search_path = public as $$
  select case
    when coalesce(trim(p_nome), '') = '' then ''
    when p_tipo = 'juridica' then initcap(trim(regexp_replace(trim(p_nome), '\s+(LTDA|ME|EIRELI|EPP|S/?A|MEI)\.?$', '', 'i')))
    else initcap(split_part(trim(p_nome), ' ', 1)) end
$$;

create or replace function public.pesquisa_publica_obter(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r record; v_cfg jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('erro', 'link inválido'); end if;
  select p.*, os.numero, c.nome as cliente_nome, c.tipo_pessoa, v.placa, v.marca, v.modelo, cfg.nome_oficina, cfg.logo_url
    into r
    from public.pesquisas_satisfacao p
    join public.ordens_servico os on os.id = p.os_id
    left join public.clientes c on c.id = p.cliente_id
    left join public.veiculos v on v.id = os.veiculo_id
    left join public.config_oficina cfg on cfg.filial_id = p.filial_id
   where p.token = p_token;
  if not found or r.status = 'descartada' then return jsonb_build_object('erro', 'link inválido'); end if;
  v_cfg := public.marketing_pesquisa_cfg(r.filial_id);
  return jsonb_build_object(
    'oficina', coalesce(r.nome_oficina, 'Oficina'), 'logo', r.logo_url,
    'primeiro_nome', public.nome_saudacao(r.cliente_nome, r.tipo_pessoa),
    'veiculo', nullif(trim(concat_ws(' ', initcap(r.marca), initcap(r.modelo))), ''), 'placa', r.placa, 'os', r.numero,
    'respondida', r.status = 'respondida', 'expirada', r.status <> 'respondida' and r.expira_em < now(),
    'perguntar_ces', coalesce((v_cfg ->> 'perguntar_ces')::boolean, true),
    'perguntar_aspectos', coalesce((v_cfg ->> 'perguntar_aspectos')::boolean, true),
    'link_google', v_cfg ->> 'link_google', 'link_site', v_cfg ->> 'link_site');
end $$;
