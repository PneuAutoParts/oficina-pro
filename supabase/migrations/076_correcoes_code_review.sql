-- 076 (2026-12-24) — correções do code-review:
-- painel_dados: transferências no bloco Caixa (− origem, + destino, fora do total), contas com status 'atrasado' contam
-- (not in pago/cancelado, igual à previsão de caixa), período dos blocos top serviços/produtividade/conversão no fuso da empresa;
-- nfe_importar aceita duplicata sem vencimento; conciliacao_importar não junta lançamentos iguais do mesmo arquivo;
-- financeiro_baixar e a mensagem de dia fechado usam o fuso da empresa.

-- 1) painel_dados (substituições pontuais sobre a definição atual; falha se algum trecho não for achado)
do $$
declare v_def text; v_novo text; t text[];
  trocas text[][] := array[
    -- período em timestamps no fuso da empresa
    array[$a$  v_ok text[];$a$,
          $a$  v_ini_ts timestamptz := (p_inicio::timestamp at time zone coalesce(public.fuso_da_filial(public.get_user_filial()), 'America/Sao_Paulo'));
  v_fim_ts timestamptz := ((p_fim + 1)::timestamp at time zone coalesce(public.fuso_da_filial(public.get_user_filial()), 'America/Sao_Paulo'));
  v_ok text[];$a$],
    array[$a$o.data_faturamento >= p_inicio and o.data_faturamento < p_fim + 1$a$, $a$o.data_faturamento >= v_ini_ts and o.data_faturamento < v_fim_ts$a$],
    array[$a$coalesce(o.data_faturamento, o.data_conclusao) >= p_inicio$a$, $a$coalesce(o.data_faturamento, o.data_conclusao) >= v_ini_ts$a$],
    array[$a$coalesce(o.data_faturamento, o.data_conclusao) < p_fim + 1$a$, $a$coalesce(o.data_faturamento, o.data_conclusao) < v_fim_ts$a$],
    array[$a$from public.orcamentos where created_at >= p_inicio and created_at < p_fim + 1$a$, $a$from public.orcamentos where created_at >= v_ini_ts and created_at < v_fim_ts$a$],
    -- caixa: transferência tira da origem e põe no destino; fora do total
    array[$a$'caixa', coalesce(sum(case when origem = 'caixa' then case tipo when 'entrada' then valor else -valor end end), 0),$a$,
          $a$'caixa', coalesce(sum(case when tipo = 'entrada' and origem = 'caixa' then valor when tipo = 'saida' and origem = 'caixa' then -valor
                                 when tipo = 'transferencia' then (case when destino = 'caixa' then valor else 0 end) - (case when origem = 'caixa' then valor else 0 end) else 0 end), 0),$a$],
    array[$a$'banco', coalesce(sum(case when origem in ('banco', 'pix', 'cartao') then case tipo when 'entrada' then valor else -valor end end), 0),$a$,
          $a$'banco', coalesce(sum(case when tipo = 'entrada' and origem in ('banco', 'pix', 'cartao') then valor when tipo = 'saida' and origem in ('banco', 'pix', 'cartao') then -valor
                                 when tipo = 'transferencia' then (case when destino in ('banco', 'pix', 'cartao') then valor else 0 end) - (case when origem in ('banco', 'pix', 'cartao') then valor else 0 end) else 0 end), 0),$a$],
    array[$a$'total', coalesce(sum(case tipo when 'entrada' then valor else -valor end), 0),$a$, $a$'total', coalesce(sum(case tipo when 'entrada' then valor when 'saida' then -valor else 0 end), 0),$a$],
    -- receber/pagar: tudo que não foi pago nem cancelado (inclui 'atrasado'), igual à previsão de caixa
    array[$a$where status in ('pendente', 'parcial', 'vencido') and coalesce(valor_saldo, 0) > 0$a$, $a$where status not in ('pago', 'cancelado') and coalesce(valor_saldo, 0) > 0$a$]
  ];
begin
  v_def := pg_get_functiondef('public.painel_dados(text[], date, date)'::regprocedure);
  v_novo := v_def;
  foreach t slice 1 in array trocas loop
    if position(t[1] in v_novo) = 0 then raise exception 'painel_dados: trecho não encontrado: %', left(t[1], 80); end if;
    v_novo := replace(v_novo, t[1], t[2]);
  end loop;
  execute v_novo;
end $$;

-- 2) correções pontuais nas funções já existentes (sobre a definição atual do banco; falha se o trecho não for achado)
do $$
declare v_def text; v_novo text;
begin
  -- nfe_importar: duplicata sem dVenc (opcional no layout 4.00) não pode abortar a importação
  v_def := pg_get_functiondef('public.nfe_importar(jsonb)'::regprocedure);
  v_novo := replace(v_def, $a$(p->>'vencimento_padrao')::date$a$, $a$nullif(p->>'vencimento_padrao', '')::date$a$);
  v_novo := replace(v_novo, $a$min((x->>'vencimento')::date)$a$, $a$min(nullif(x->>'vencimento', '')::date)$a$);
  v_novo := replace(v_novo, $a$(p->>'emissao')::date, (d->>'vencimento')::date, 'pendente'$a$,
                            $a$(p->>'emissao')::date, coalesce(nullif(d->>'vencimento', '')::date, nullif(p->>'vencimento_padrao', '')::date, (p->>'emissao')::date), 'pendente'$a$);
  if v_novo = v_def or position($a$nullif(d->>'vencimento', '')$a$ in v_novo) = 0 or position($a$min(nullif(x->>'vencimento'$a$ in v_novo) = 0 then
    raise exception 'nfe_importar: trecho não encontrado'; end if;
  execute v_novo;

  -- conciliacao_importar: lançamentos iguais no mesmo arquivo (2 tarifas iguais no dia) não podem virar um só
  v_def := pg_get_functiondef('public.conciliacao_importar(text, text, text, jsonb, numeric)'::regprocedure);
  v_novo := replace(v_def, $a$declare v_ext uuid;$a$, $a$declare v_cont jsonb := '{}'::jsonb; v_base text; v_occ int; v_ext uuid;$a$);
  v_novo := replace(v_novo,
    $a$    v_chave := coalesce(nullif(trim(l->>'id'), ''), md5((l->>'data') || '|' || round((l->>'valor')::numeric, 2)::text || '|' || lower(trim(coalesce(l->>'descricao', '')))));$a$,
    $a$    -- sem id do banco: data|valor|descrição + nº da ocorrência no arquivo (a 1ª mantém a chave antiga; reimportar continua sem duplicar)
    v_base := md5((l->>'data') || '|' || round((l->>'valor')::numeric, 2)::text || '|' || lower(trim(coalesce(l->>'descricao', ''))));
    v_occ := coalesce((v_cont->>v_base)::int, 0) + 1;
    v_cont := v_cont || jsonb_build_object(v_base, v_occ);
    v_chave := coalesce(nullif(trim(l->>'id'), ''), case when v_occ = 1 then v_base else v_base || '#' || v_occ end);$a$);
  if position('v_occ' in v_novo) = 0 or position('v_cont jsonb' in v_novo) = 0 then raise exception 'conciliacao_importar: trecho não encontrado'; end if;
  execute v_novo;

  -- financeiro_baixar: data padrão no fuso da empresa do título (não fixo em São Paulo)
  v_def := pg_get_functiondef('public.financeiro_baixar(text, uuid, numeric, text, date, text)'::regprocedure);
  v_novo := replace(v_def, $a$v_data date := coalesce(p_data, (now() at time zone 'America/Sao_Paulo')::date);$a$, $a$v_data date := p_data;$a$);
  v_novo := replace(v_novo, $a$    v_quando := case when v_data = (now() at time zone public.fuso_da_filial(cr.filial_id))::date then now()$a$,
    $a$    v_data := coalesce(v_data, (now() at time zone public.fuso_da_filial(cr.filial_id))::date);
    v_quando := case when v_data = (now() at time zone public.fuso_da_filial(cr.filial_id))::date then now()$a$);
  v_novo := replace(v_novo, $a$    v_quando := case when v_data = (now() at time zone public.fuso_da_filial(cp.filial_id))::date then now()$a$,
    $a$    v_data := coalesce(v_data, (now() at time zone public.fuso_da_filial(cp.filial_id))::date);
    v_quando := case when v_data = (now() at time zone public.fuso_da_filial(cp.filial_id))::date then now()$a$);
  if position('Sao_Paulo' in v_novo) > 0 or (length(v_novo) - length(replace(v_novo, 'v_data := coalesce(v_data', ''))) / length('v_data := coalesce(v_data') <> 2 then
    raise exception 'financeiro_baixar: trecho não encontrado'; end if;
  execute v_novo;

  -- caixa_bloqueia_dia_fechado: data da mensagem no fuso da empresa
  v_def := pg_get_functiondef('public.caixa_bloqueia_dia_fechado()'::regprocedure);
  v_novo := replace(v_def, $a$old.data_movimentacao at time zone 'America/Sao_Paulo'$a$, $a$old.data_movimentacao at time zone public.fuso_da_filial(old.filial_id)$a$);
  v_novo := replace(v_novo, $a$new.data_movimentacao at time zone 'America/Sao_Paulo'$a$, $a$new.data_movimentacao at time zone public.fuso_da_filial(new.filial_id)$a$);
  if position('Sao_Paulo' in v_novo) > 0 then raise exception 'caixa_bloqueia_dia_fechado: trecho não encontrado'; end if;
  execute v_novo;
end $$;
