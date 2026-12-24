-- FEAT-MKT-001 · ajuste da 052: há empresas cadastradas como pessoa física ("... LTDA"); nome com sufixo de empresa
-- (LTDA, ME, EIRELI, EPP, S/A, MEI) também é tratado como empresa na saudação.
create or replace function public.nome_saudacao(p_nome text, p_tipo text) returns text
language sql immutable parallel safe set search_path = public as $$
  select case
    when coalesce(trim(p_nome), '') = '' then ''
    when p_tipo = 'juridica' or trim(p_nome) ~* '\s(LTDA|ME|EIRELI|EPP|S/?A|MEI)\.?$'
      then initcap(trim(regexp_replace(trim(p_nome), '\s+(LTDA|ME|EIRELI|EPP|S/?A|MEI)\.?$', '', 'i')))
    else initcap(split_part(trim(p_nome), ' ', 1)) end
$$;
