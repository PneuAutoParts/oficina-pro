-- F9 / FEAT-NF-002 fase 1 (2026-12-24) — importação de NF-e pelo XML (sem certificado).
-- O navegador lê e valida o XML (layout 4.00); o banco grava tudo numa transação:
--  fornecedor (cadastro pelo CNPJ) → nota (chave, série, impostos, XML) → contas a pagar (uma por duplicata) →
--  entrada no estoque dos itens ligados a peças → memória do vínculo "código do fornecedor → peça".
-- Também: "nota já lançada" era único no sistema inteiro → por empresa; chave de acesso única por empresa.

create table if not exists public.fornecedores (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  cnpj text not null check (cnpj ~ '^\d{11}$|^\d{14}$'),
  razao_social text not null,
  nome_fantasia text,
  ie text, uf text, municipio text, telefone text, email text,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists fornecedores_filial_cnpj_uk on public.fornecedores (filial_id, cnpj);

create table if not exists public.nfe_vinculos (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  fornecedor_id uuid not null references public.fornecedores(id),
  codigo_fornecedor text not null,
  ean text,
  peca_id uuid not null references public.pecas(id),
  updated_at timestamptz not null default now()
);
create unique index if not exists nfe_vinculos_uk on public.nfe_vinculos (filial_id, fornecedor_id, codigo_fornecedor);

alter table public.entrada_notas add column if not exists chave text check (chave is null or chave ~ '^\d{44}$');
alter table public.entrada_notas add column if not exists serie text;
alter table public.entrada_notas add column if not exists fornecedor_id uuid references public.fornecedores(id);
alter table public.entrada_notas add column if not exists cnpj_emitente text;
alter table public.entrada_notas add column if not exists natureza_operacao text;
alter table public.entrada_notas add column if not exists protocolo text;
alter table public.entrada_notas add column if not exists totais jsonb;
alter table public.entrada_notas add column if not exists origem text not null default 'manual' check (origem in ('manual', 'xml', 'sefaz'));
alter table public.entrada_notas add column if not exists xml text;
alter table public.contas_pagar add column if not exists entrada_nota_id uuid references public.entrada_notas(id);

drop index if exists public.entrada_notas_fornecedor_nf_uniq;
create unique index if not exists entrada_notas_filial_fornecedor_nf_uk on public.entrada_notas (filial_id, lower(fornecedor), numero_nf) where ativo;
create unique index if not exists entrada_notas_filial_chave_uk on public.entrada_notas (filial_id, chave) where ativo and chave is not null;

-- RLS: mesma regra da entrada de notas (gestão, financeiro e atendimento leem; gestão e financeiro gravam)
do $$ declare t text; begin
  foreach t in array array['fornecedores', 'nfe_vinculos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists %1$s_sel on public.%1$I', t);
    execute format($p$create policy %1$s_sel on public.%1$I for select to authenticated
      using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro','atendente'])) $p$, t);
    execute format('drop policy if exists %1$s_esc on public.%1$I', t);
    execute format($p$create policy %1$s_esc on public.%1$I for all to authenticated
      using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro']))
      with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro'])) $p$, t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('drop trigger if exists trg_set_filial_id on public.%I', t);
    execute format('create trigger trg_set_filial_id before insert on public.%I for each row execute function public.set_filial_id_padrao()', t);
  end loop;
end $$;

-- importa a NF-e já lida e validada no navegador (p = objeto da nota; ver src/lib/nfe.ts)
create or replace function public.nfe_importar(p jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_chave text := nullif(p->>'chave', '');
  v_emit jsonb := p->'emitente'; v_cnpj text := regexp_replace(coalesce(p->'emitente'->>'cnpj', ''), '\D', '', 'g');
  v_forn uuid; v_nota uuid; v_conta uuid; v_primeira uuid; it jsonb; d jsonb; v_itens jsonb := '[]'::jsonb;
  v_n int; v_i int := 0; v_vinc int := 0; v_est int := 0; v_nome text; v_existe record; v_total numeric := round((p->'totais'->>'vNF')::numeric, 2);
begin
  if public.get_user_role() is null or public.get_user_role() <> all (array['super_admin', 'gerencial', 'gestor', 'financeiro']) then
    raise exception 'Só a gestão e o financeiro importam notas.';
  end if;
  if v_chave is null or v_chave !~ '^\d{44}$' then raise exception 'Chave de acesso inválida.'; end if;
  if v_cnpj !~ '^\d{11}$|^\d{14}$' then raise exception 'CNPJ/CPF do emitente inválido.'; end if;
  if coalesce(v_total, 0) <= 0 then raise exception 'Valor total da nota inválido.'; end if;
  select n.numero_nf, n.created_at into v_existe from public.entrada_notas n where n.chave = v_chave and n.ativo limit 1;
  if found then raise exception 'Esta NF-e (nº %) já foi importada em %.', v_existe.numero_nf, to_char(v_existe.created_at, 'DD/MM/YYYY'); end if;

  -- fornecedor pelo CNPJ (cria ou atualiza os dados)
  v_nome := coalesce(nullif(trim(v_emit->>'razao_social'), ''), 'Fornecedor ' || v_cnpj);
  insert into public.fornecedores as f (cnpj, razao_social, nome_fantasia, ie, uf, municipio, telefone)
  values (v_cnpj, v_nome, nullif(trim(v_emit->>'nome_fantasia'), ''), nullif(v_emit->>'ie', ''), nullif(v_emit->>'uf', ''), nullif(v_emit->>'municipio', ''), nullif(v_emit->>'telefone', ''))
  on conflict (filial_id, cnpj) do update set razao_social = excluded.razao_social, nome_fantasia = coalesce(excluded.nome_fantasia, f.nome_fantasia),
     ie = coalesce(excluded.ie, f.ie), uf = coalesce(excluded.uf, f.uf), municipio = coalesce(excluded.municipio, f.municipio), telefone = coalesce(excluded.telefone, f.telefone), updated_at = now()
  returning id into v_forn;

  -- itens (no formato da entrada de notas: descricao, quantidade, valor_unitario, peca_id, codigo) + dados fiscais
  for it in select * from jsonb_array_elements(coalesce(p->'itens', '[]'::jsonb)) loop
    if nullif(it->>'peca_id', '') is not null and not exists (select 1 from public.pecas where id = (it->>'peca_id')::uuid) then
      raise exception 'Peça ligada ao item "%" não existe.', it->>'descricao';
    end if;
    v_itens := v_itens || jsonb_strip_nulls(jsonb_build_object(
      'descricao', left(it->>'descricao', 200), 'quantidade', (it->>'quantidade')::numeric, 'valor_unitario', round((it->>'valor_unitario')::numeric, 4),
      'peca_id', nullif(it->>'peca_id', ''), 'codigo', nullif(it->>'codigo', ''), 'ean', nullif(it->>'ean', ''), 'ncm', nullif(it->>'ncm', ''),
      'cfop', nullif(it->>'cfop', ''), 'unidade', nullif(it->>'unidade', ''), 'valor_total', round((it->>'valor_total')::numeric, 2)));
  end loop;

  insert into public.entrada_notas (fornecedor, numero_nf, data_emissao, data_vencimento, valor_total, status, itens, observacoes, chave, serie, fornecedor_id,
                                    cnpj_emitente, natureza_operacao, protocolo, totais, origem, xml)
  values (v_nome, p->>'numero', (p->>'emissao')::date,
          coalesce((select min((x->>'vencimento')::date) from jsonb_array_elements(coalesce(p->'duplicatas', '[]'::jsonb)) x), (p->>'vencimento_padrao')::date, (p->>'emissao')::date),
          v_total, 'lancada', v_itens, nullif(trim(p->>'observacoes'), ''), v_chave, p->>'serie', v_forn, v_cnpj, p->>'natureza', p->>'protocolo', p->'totais', 'xml', p->>'xml')
  returning id into v_nota;

  -- contas a pagar: uma por duplicata (ou uma só com o vencimento informado)
  v_n := jsonb_array_length(coalesce(p->'duplicatas', '[]'::jsonb));
  if v_n > 0 then
    if abs((select sum((x->>'valor')::numeric) from jsonb_array_elements(p->'duplicatas') x) - v_total) > 0.05 then
      raise exception 'A soma das duplicatas é diferente do total da nota.';
    end if;
    for d in select * from jsonb_array_elements(p->'duplicatas') loop
      v_i := v_i + 1;
      insert into public.contas_pagar (numero_documento, descricao, categoria, favorecido, valor_original, valor_pago, valor_desconto, valor_juros, valor_multa,
                                       data_emissao, data_vencimento, status, observacoes, entrada_nota_id)
      values ('NF ' || (p->>'numero') || '/' || coalesce(nullif(d->>'numero', ''), lpad(v_i::text, 3, '0')),
              'NF ' || (p->>'numero') || ' — ' || v_nome || case when v_n > 1 then ' (parcela ' || v_i || '/' || v_n || ')' else '' end,
              'fornecedor', v_nome, round((d->>'valor')::numeric, 2), 0, 0, 0, 0, (p->>'emissao')::date, (d->>'vencimento')::date, 'pendente',
              'Gerada pela importação do XML da NF-e ' || v_chave, v_nota)
      returning id into v_conta;
      if v_primeira is null then v_primeira := v_conta; end if;
    end loop;
  else
    insert into public.contas_pagar (numero_documento, descricao, categoria, favorecido, valor_original, valor_pago, valor_desconto, valor_juros, valor_multa,
                                     data_emissao, data_vencimento, status, observacoes, entrada_nota_id)
    values ('NF ' || (p->>'numero'), 'NF ' || (p->>'numero') || ' — ' || v_nome, 'fornecedor', v_nome, v_total, 0, 0, 0, 0, (p->>'emissao')::date,
            coalesce((p->>'vencimento_padrao')::date, (p->>'emissao')::date), 'pendente', 'Gerada pela importação do XML da NF-e ' || v_chave, v_nota)
    returning id into v_primeira;
  end if;
  update public.entrada_notas set conta_pagar_id = v_primeira where id = v_nota;

  -- lembra "código do fornecedor → peça" para a próxima nota
  for it in select * from jsonb_array_elements(coalesce(p->'itens', '[]'::jsonb)) loop
    if nullif(it->>'peca_id', '') is not null and nullif(it->>'codigo', '') is not null and coalesce((it->>'lembrar')::boolean, true) then
      insert into public.nfe_vinculos as v (fornecedor_id, codigo_fornecedor, ean, peca_id)
      values (v_forn, it->>'codigo', nullif(it->>'ean', ''), (it->>'peca_id')::uuid)
      on conflict (filial_id, fornecedor_id, codigo_fornecedor) do update set peca_id = excluded.peca_id, ean = coalesce(excluded.ean, v.ean), updated_at = now();
      v_vinc := v_vinc + 1;
    end if;
  end loop;

  if exists (select 1 from jsonb_array_elements(v_itens) x where x ? 'peca_id') then
    v_est := public.entrada_nota_estoque(v_nota);
  end if;
  return jsonb_build_object('nota', v_nota, 'fornecedor', v_forn, 'contas', greatest(v_n, 1), 'estoque', v_est, 'vinculos', v_vinc);
end $$;
revoke all on function public.nfe_importar(jsonb) from public, anon;
grant execute on function public.nfe_importar(jsonb) to authenticated;

-- DRE e relatório: parcelas de nota importada (contas_pagar.entrada_nota_id) também são compra de estoque, não despesa
do $$ declare f text; v_def text; begin
  foreach f in array array['public.gerar_dre(date,date,text)', 'public.financeiro_mensal(date,date)'] loop
    v_def := pg_get_functiondef(f::regprocedure);
    v_def := replace(v_def, 'not exists (select 1 from public.entrada_notas n where n.conta_pagar_id = cp.id and n.status <> ''cancelada'')',
                            '(cp.entrada_nota_id is null and not exists (select 1 from public.entrada_notas n where n.conta_pagar_id = cp.id and n.status <> ''cancelada''))');
    execute v_def;
  end loop;
end $$;
