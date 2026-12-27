-- PDV-002 — a NFC-e guarda o CNPJ fiscal do emitente (Configurações › Fiscal) para a DANFE NFC-e;
-- o CNPJ do cadastro geral da oficina pode estar vazio ou ser outro.
do $$ declare v text := pg_get_functiondef('public.nf_gerar_nfce(uuid, text)'::regprocedure); n text;
begin
  n := replace(v, $a$'emitente_ie', f.inscricao_estadual,$a$, $a$'emitente_ie', f.inscricao_estadual, 'emitente_cnpj', f.cnpj,$a$);
  if n = v then raise exception 'nf_gerar_nfce: texto esperado não encontrado.'; end if;
  execute n;
end $$;
