-- NF-EMI-001 (2026-12-25) — emissão de notas fiscais, fase 1 (pré-configurada; a transmissão vem com o provedor contratado).
-- - fiscal_config ganha os dados de emissão (regime, inscrições, município, serviço LC 116, ISS, séries, CFOP/CSOSN, provedor)
-- - nf_emissoes: notas geradas a partir da OS — NFS-e (mão de obra) e NF-e (peças) separadas, com o que falta para emitir
-- - nf_gerar_da_os / nf_revalidar / nf_descartar
-- A tabela antiga notas_fiscais (2 linhas de teste de 12/08/2026, sem tela) fica como está; a nova é nf_emissoes.

alter table public.fiscal_config
  add column if not exists regime_tributario text check (regime_tributario is null or regime_tributario in ('mei', 'simples', 'presumido', 'real')),
  add column if not exists inscricao_estadual text,
  add column if not exists inscricao_municipal text,
  add column if not exists cnae text,
  add column if not exists codigo_municipio text check (codigo_municipio is null or codigo_municipio ~ '^\d{7}$'),
  add column if not exists nfse_item_lista text default '14.01',
  add column if not exists nfse_codigo_municipal text,
  add column if not exists nfse_aliquota_iss numeric(5,2) check (nfse_aliquota_iss is null or (nfse_aliquota_iss >= 0 and nfse_aliquota_iss <= 10)),
  add column if not exists nfse_iss_retido boolean not null default false,
  add column if not exists nfse_serie text default '1',
  add column if not exists nfe_serie text default '1',
  add column if not exists nfe_cfop_padrao text default '5102' check (nfe_cfop_padrao is null or nfe_cfop_padrao ~ '^\d{4}$'),
  add column if not exists nfe_csosn_padrao text default '102',
  add column if not exists provedor text not null default 'nenhum' check (provedor in ('nenhum', 'focus_nfe', 'nfe_io', 'plugnotas', 'outro'));
grant insert (regime_tributario, inscricao_estadual, inscricao_municipal, cnae, codigo_municipio, nfse_item_lista, nfse_codigo_municipal, nfse_aliquota_iss,
              nfse_iss_retido, nfse_serie, nfe_serie, nfe_cfop_padrao, nfe_csosn_padrao, provedor),
      update (regime_tributario, inscricao_estadual, inscricao_municipal, cnae, codigo_municipio, nfse_item_lista, nfse_codigo_municipal, nfse_aliquota_iss,
              nfse_iss_retido, nfse_serie, nfe_serie, nfe_cfop_padrao, nfe_csosn_padrao, provedor)
  on public.fiscal_config to authenticated;

create table if not exists public.nf_emissoes (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  tipo text not null check (tipo in ('nfse', 'nfe', 'nfce')),
  os_id uuid references public.ordens_servico(id),
  cliente_id uuid references public.clientes(id),
  status text not null default 'rascunho' check (status in ('rascunho', 'pronta', 'enviando', 'autorizada', 'rejeitada', 'cancelada', 'descartada')),
  ambiente text not null default 'homologacao' check (ambiente in ('homologacao', 'producao')),
  tomador jsonb not null default '{}'::jsonb,
  itens jsonb not null default '[]'::jsonb,
  totais jsonb not null default '{}'::jsonb,
  pendencias jsonb not null default '[]'::jsonb,
  numero text, serie text, chave text, protocolo text, codigo_verificacao text,
  provedor text, provedor_ref text, xml_url text, pdf_url text, mensagem text,
  emitida_em timestamptz, cancelada_em timestamptz,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists nf_emissoes_filial_idx on public.nf_emissoes (filial_id, created_at desc);
create unique index if not exists nf_emissoes_os_tipo_uk on public.nf_emissoes (os_id, tipo) where status not in ('cancelada', 'descartada');
alter table public.nf_emissoes enable row level security;
revoke all on public.nf_emissoes from anon, authenticated;
drop policy if exists nf_emissoes_sel on public.nf_emissoes;
create policy nf_emissoes_sel on public.nf_emissoes for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro']));
drop policy if exists nf_emissoes_esc on public.nf_emissoes;
create policy nf_emissoes_esc on public.nf_emissoes for all to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro']));
grant select, insert, update on public.nf_emissoes to authenticated;
drop trigger if exists trg_set_filial_id on public.nf_emissoes;
create trigger trg_set_filial_id before insert on public.nf_emissoes for each row execute function public.set_filial_id_padrao();

-- o que falta para a nota poder ser emitida (erro = impede; aviso = não impede)
create or replace function public.nf_pendencias(p_tipo text, p_filial uuid, p_tomador jsonb, p_itens jsonb)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare f public.fiscal_config%rowtype; r jsonb := '[]'::jsonb; v_doc text := regexp_replace(coalesce(p_tomador->>'cpf_cnpj', ''), '\D', '', 'g');
begin
  select * into f from public.fiscal_config where filial_id = p_filial;
  -- emitente (Configurações → Fiscal)
  if f.filial_id is null or f.cnpj is null then r := r || jsonb_build_object('g', 'erro', 't', 'Empresa: CNPJ fiscal não informado (Configurações → Fiscal).'); end if;
  if f.regime_tributario is null then r := r || jsonb_build_object('g', 'erro', 't', 'Empresa: regime tributário não informado.'); end if;
  if f.codigo_municipio is null then r := r || jsonb_build_object('g', 'erro', 't', 'Empresa: código IBGE do município não informado.'); end if;
  if p_tipo = 'nfse' then
    if f.inscricao_municipal is null then r := r || jsonb_build_object('g', 'erro', 't', 'Empresa: inscrição municipal não informada.'); end if;
    if f.nfse_item_lista is null then r := r || jsonb_build_object('g', 'erro', 't', 'Empresa: item da lista de serviços (LC 116) não informado.'); end if;
    if f.nfse_aliquota_iss is null and coalesce(f.regime_tributario, '') <> 'mei' then r := r || jsonb_build_object('g', 'erro', 't', 'Empresa: alíquota de ISS não informada.'); end if;
  else
    if f.inscricao_estadual is null then r := r || jsonb_build_object('g', 'erro', 't', 'Empresa: inscrição estadual não informada.'); end if;
    if f.nfe_cfop_padrao is null then r := r || jsonb_build_object('g', 'erro', 't', 'Empresa: CFOP padrão não informado.'); end if;
  end if;
  -- tomador / destinatário (cadastro do cliente)
  if coalesce(trim(p_tomador->>'nome'), '') = '' then r := r || jsonb_build_object('g', 'erro', 't', 'Cliente sem nome.'); end if;
  if length(v_doc) not in (11, 14) then
    r := r || jsonb_build_object('g', case when p_tipo = 'nfe' then 'erro' else 'aviso' end, 't', 'Cliente sem CPF/CNPJ válido no cadastro.');
  end if;
  if p_tipo = 'nfe' and (coalesce(p_tomador->>'endereco', '') = '' or coalesce(p_tomador->>'cidade', '') = '' or coalesce(p_tomador->>'uf', '') = '' or coalesce(p_tomador->>'cep', '') = '') then
    r := r || jsonb_build_object('g', 'erro', 't', 'Cliente com endereço incompleto (rua, cidade, UF e CEP são obrigatórios na NF-e).');
  elsif p_tipo = 'nfse' and length(v_doc) = 14 and coalesce(p_tomador->>'cidade', '') = '' then
    r := r || jsonb_build_object('g', 'aviso', 't', 'Cliente empresa sem cidade no cadastro (algumas prefeituras exigem).');
  end if;
  -- itens
  if jsonb_array_length(coalesce(p_itens, '[]'::jsonb)) = 0 then r := r || jsonb_build_object('g', 'erro', 't', 'Nota sem itens.'); end if;
  if p_tipo = 'nfe' then
    r := r || coalesce((select jsonb_agg(jsonb_build_object('g', 'erro', 't', 'Peça sem NCM válido (8 dígitos): ' || (i->>'descricao')))
                          from jsonb_array_elements(p_itens) i where coalesce(i->>'ncm', '') !~ '^\d{8}$'), '[]'::jsonb);
  end if;
  if f.provedor is null or f.provedor = 'nenhum' then r := r || jsonb_build_object('g', 'aviso', 't', 'Provedor de notas ainda não contratado: a nota fica pronta, mas só é transmitida depois.'); end if;
  return r;
end $$;
grant execute on function public.nf_pendencias(text, uuid, jsonb, jsonb) to authenticated;

-- gera as notas de uma OS: NFS-e com a mão de obra e NF-e com as peças (o que tiver valor)
create or replace function public.nf_gerar_da_os(p_os uuid) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare o public.ordens_servico%rowtype; c public.clientes%rowtype; f public.fiscal_config%rowtype;
  v_tom jsonb; v_serv jsonb; v_pec jsonb; v_mo numeric; v_pc numeric; v_desc_s numeric; v_desc_p numeric; v_base numeric; v_pend jsonb; v_id uuid; v_ids jsonb := '[]'::jsonb;
begin
  if public.get_user_role() is null or not (public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro'])) then
    raise exception 'Só a gestão e o financeiro geram notas.'; end if;
  select * into o from public.ordens_servico where id = p_os;
  if not found then raise exception 'OS não encontrada.'; end if;
  if o.status not in ('concluida', 'faturada') then raise exception 'Só OS concluída ou faturada gera nota.'; end if;
  select * into c from public.clientes where id = o.cliente_id;
  select * into f from public.fiscal_config where filial_id = o.filial_id;
  v_tom := jsonb_strip_nulls(jsonb_build_object('nome', c.nome, 'cpf_cnpj', regexp_replace(coalesce(c.cpf_cnpj, ''), '\D', '', 'g'), 'tipo_pessoa', c.tipo_pessoa,
             'email', c.email, 'telefone', c.telefone, 'endereco', c.endereco, 'numero', c.numero, 'complemento', c.complemento, 'bairro', c.bairro,
             'cidade', c.cidade, 'uf', c.uf, 'cep', regexp_replace(coalesce(c.cep, ''), '\D', '', 'g')));
  select coalesce(jsonb_agg(jsonb_build_object('descricao', s.nome_servico, 'quantidade', coalesce(s.quantidade, 1), 'valor_unitario', s.valor_unitario, 'valor_total', s.subtotal) order by s.ordem), '[]'::jsonb),
         coalesce(sum(s.subtotal), 0) into v_serv, v_mo
    from public.os_servicos s where s.os_id = p_os and coalesce(s.status, '') <> 'cancelado';
  select coalesce(jsonb_agg(jsonb_build_object('descricao', pe.nome_peca, 'codigo', pc.codigo, 'ncm', pc.ncm, 'unidade', coalesce(pc.unidade, 'UN'),
           'quantidade', pe.quantidade, 'valor_unitario', pe.valor_unitario, 'valor_total', pe.subtotal, 'cfop', f.nfe_cfop_padrao, 'csosn', f.nfe_csosn_padrao) order by pe.created_at), '[]'::jsonb),
         coalesce(sum(pe.subtotal), 0) into v_pec, v_pc
    from public.os_pecas pe left join public.pecas pc on pc.id = pe.peca_id where pe.os_id = p_os;
  -- desconto da OS rateado entre serviços e peças
  v_desc_s := case when v_mo + v_pc > 0 then round(coalesce(o.desconto, 0) * v_mo / (v_mo + v_pc), 2) else 0 end;
  v_desc_p := round(coalesce(o.desconto, 0) - v_desc_s, 2);

  if v_mo > 0 then
    if exists (select 1 from public.nf_emissoes where os_id = p_os and tipo = 'nfse' and status not in ('cancelada', 'descartada')) then
      raise exception 'Esta OS já tem NFS-e gerada.'; end if;
    v_base := round(v_mo - v_desc_s, 2);
    v_pend := public.nf_pendencias('nfse', o.filial_id, v_tom, v_serv);
    insert into public.nf_emissoes (filial_id, tipo, os_id, cliente_id, status, ambiente, tomador, itens, totais, pendencias, serie, provedor)
    values (o.filial_id, 'nfse', p_os, o.cliente_id, case when exists (select 1 from jsonb_array_elements(v_pend) x where x->>'g' = 'erro') then 'rascunho' else 'pronta' end,
            coalesce(f.ambiente, 'homologacao'), v_tom, v_serv,
            jsonb_build_object('valor_servicos', v_mo, 'desconto', v_desc_s, 'base_iss', v_base, 'aliquota_iss', f.nfse_aliquota_iss,
                               'valor_iss', round(v_base * coalesce(f.nfse_aliquota_iss, 0) / 100, 2), 'iss_retido', coalesce(f.nfse_iss_retido, false),
                               'item_lista', f.nfse_item_lista, 'codigo_municipal', f.nfse_codigo_municipal, 'valor_liquido', v_base),
            v_pend, f.nfse_serie, nullif(f.provedor, 'nenhum'))
    returning id into v_id;
    v_ids := v_ids || jsonb_build_object('tipo', 'nfse', 'id', v_id);
  end if;
  if v_pc > 0 then
    if exists (select 1 from public.nf_emissoes where os_id = p_os and tipo = 'nfe' and status not in ('cancelada', 'descartada')) then
      raise exception 'Esta OS já tem NF-e de peças gerada.'; end if;
    v_pend := public.nf_pendencias('nfe', o.filial_id, v_tom, v_pec);
    insert into public.nf_emissoes (filial_id, tipo, os_id, cliente_id, status, ambiente, tomador, itens, totais, pendencias, serie, provedor)
    values (o.filial_id, 'nfe', p_os, o.cliente_id, case when exists (select 1 from jsonb_array_elements(v_pend) x where x->>'g' = 'erro') then 'rascunho' else 'pronta' end,
            coalesce(f.ambiente, 'homologacao'), v_tom, v_pec,
            jsonb_build_object('valor_produtos', v_pc, 'desconto', v_desc_p, 'valor_total', round(v_pc - v_desc_p, 2), 'cfop', f.nfe_cfop_padrao, 'csosn', f.nfe_csosn_padrao),
            v_pend, f.nfe_serie, nullif(f.provedor, 'nenhum'))
    returning id into v_id;
    v_ids := v_ids || jsonb_build_object('tipo', 'nfe', 'id', v_id);
  end if;
  if jsonb_array_length(v_ids) = 0 then raise exception 'A OS não tem serviços nem peças com valor.'; end if;
  return jsonb_build_object('notas', v_ids, 'os', o.numero);
end $$;
grant execute on function public.nf_gerar_da_os(uuid) to authenticated;

-- refaz a nota a partir do cadastro atual (depois de corrigir cliente, peças ou dados fiscais)
create or replace function public.nf_revalidar(p_id uuid) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare n public.nf_emissoes%rowtype; v_os uuid; r jsonb;
begin
  select * into n from public.nf_emissoes where id = p_id;
  if not found then raise exception 'Nota não encontrada.'; end if;
  if n.status not in ('rascunho', 'pronta', 'rejeitada') then raise exception 'Só nota ainda não transmitida pode ser refeita.'; end if;
  update public.nf_emissoes set status = 'descartada', updated_at = now() where os_id = n.os_id and status in ('rascunho', 'pronta', 'rejeitada');
  r := public.nf_gerar_da_os(n.os_id);
  return r;
end $$;
grant execute on function public.nf_revalidar(uuid) to authenticated;

create or replace function public.nf_descartar(p_id uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update public.nf_emissoes set status = 'descartada', updated_at = now() where id = p_id and status in ('rascunho', 'pronta', 'rejeitada');
  if not found then raise exception 'Só nota ainda não transmitida pode ser descartada.'; end if;
end $$;
grant execute on function public.nf_descartar(uuid) to authenticated;
