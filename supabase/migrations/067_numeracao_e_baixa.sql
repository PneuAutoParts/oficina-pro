-- F3 (ANL-FIN-001, 2026-12-24) — numeração única POR EMPRESA e baixa de contas no banco.
-- Antes:
--  * nº de OS / orçamento / conta a receber era único no sistema INTEIRO, mas cada empresa só enxerga os seus:
--    a 2ª empresa a usar o sistema tentaria "OS-2026-0001" e daria erro; o número era calculado no navegador
--    (max + 1), e duas pessoas ao mesmo tempo podiam gerar o mesmo número (CP-2026-0001 e 0002 repetidos);
--  * a baixa era feita no navegador em passos separados: pagamento parcial SUBSTITUÍA o valor pago (não somava),
--    a saída ia sempre como "caixa" mesmo paga no PIX, a descrição mostrava o código interno, e a conta recorrente
--    gerava a próxima a partir da DATA DO PAGAMENTO (não do vencimento) e podia gerar duas vezes.
-- Agora: contador por empresa/tipo/ano com trava de linha; únicos por empresa; função financeiro_baixar.

-- 1) contador por empresa (filial), tipo e ano
create table if not exists public.numeracao_documentos (
  filial_id uuid not null references public.filiais(id),
  tipo text not null check (tipo in ('OS', 'OR', 'CR', 'CP')),
  ano int not null,
  ultimo int not null default 0,
  primary key (filial_id, tipo, ano)
);
alter table public.numeracao_documentos enable row level security;
revoke all on public.numeracao_documentos from anon, authenticated;

-- 2) próximo número (OS-2026-0001, OR-…, CR-…, CP-…): começa do maior número já usado pela empresa
create or replace function public.proximo_numero_doc(p_tipo text, p_filial uuid default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_filial uuid := coalesce(p_filial, public.get_user_filial());
  v_ano int; v_base text; v_max int := 0; v_n int;
begin
  if p_tipo not in ('OS', 'OR', 'CR', 'CP') then raise exception 'Tipo de documento inválido: %', p_tipo; end if;
  if v_filial is null then raise exception 'Usuário sem empresa/filial.'; end if;
  -- chamada pelo usuário: só para a própria empresa (chamadas internas de outras funções passam a filial)
  if p_filial is not null and auth.uid() is not null and not (p_filial = any (public.get_filiais_permitidas())) then
    raise exception 'Filial não permitida.';
  end if;
  v_ano := extract(year from now() at time zone public.fuso_da_filial(v_filial))::int;
  v_base := p_tipo || '-' || v_ano || '-';
  -- maior número já existente (para empresas que já tinham documentos antes do contador)
  if not exists (select 1 from public.numeracao_documentos where filial_id = v_filial and tipo = p_tipo and ano = v_ano) then
    execute format($q$select coalesce(max(nullif(regexp_replace(substr(%1$I, %2$s), '\D', '', 'g'), '')::int), 0)
                        from public.%3$I where filial_id = $1 and %1$I like $2$q$,
                   case p_tipo when 'OS' then 'numero' when 'OR' then 'numero' else 'numero_documento' end,
                   length(v_base) + 1,
                   case p_tipo when 'OS' then 'ordens_servico' when 'OR' then 'orcamentos' when 'CR' then 'contas_receber' else 'contas_pagar' end)
      into v_max using v_filial, v_base || '%';
  end if;
  insert into public.numeracao_documentos as n (filial_id, tipo, ano, ultimo) values (v_filial, p_tipo, v_ano, v_max + 1)
  on conflict (filial_id, tipo, ano) do update set ultimo = n.ultimo + 1
  returning ultimo into v_n;
  return v_base || lpad(v_n::text, 4, '0');
end $$;
revoke all on function public.proximo_numero_doc(text, uuid) from public, anon;
grant execute on function public.proximo_numero_doc(text, uuid) to authenticated;

-- a entrada rápida (abrir_os_rapida) usa proximo_numero_os(): passa a usar o contador da empresa
create or replace function public.proximo_numero_os() returns text
language sql security definer set search_path = public as $$ select public.proximo_numero_doc('OS') $$;

-- 3) únicos por empresa (antes: no sistema inteiro)
alter table public.ordens_servico drop constraint if exists ordens_servico_numero_key;
create unique index if not exists ordens_servico_filial_numero_uk on public.ordens_servico (filial_id, numero);
alter table public.orcamentos drop constraint if exists orcamentos_numero_key;
create unique index if not exists orcamentos_filial_numero_uk on public.orcamentos (filial_id, numero);
alter table public.contas_receber drop constraint if exists contas_receber_numero_documento_key;
create unique index if not exists contas_receber_filial_numero_uk on public.contas_receber (filial_id, numero_documento);

-- contas a pagar: as repetidas recebem número novo (só o número muda; valores e datas ficam iguais)
do $$ declare r record; begin
  for r in
    select id, filial_id from (
      select id, filial_id, row_number() over (partition by filial_id, numero_documento order by created_at, id) rn
        from public.contas_pagar where numero_documento ~ '^CP-\d{4}-\d+$') x
     where rn > 1
  loop
    update public.contas_pagar set numero_documento = public.proximo_numero_doc('CP', r.filial_id), updated_at = now() where id = r.id;
  end loop;
end $$;
-- só os números gerados pelo sistema (CP-…) são únicos; "NF 123" de fornecedores diferentes podem repetir
create unique index if not exists contas_pagar_filial_numero_cp_uk on public.contas_pagar (filial_id, numero_documento) where numero_documento ~ '^CP-';

-- 4) baixa (receber ou pagar) — security invoker: vale a RLS de quem está baixando
create or replace function public.financeiro_baixar(p_tipo text, p_id uuid, p_valor numeric, p_forma text, p_data date default null, p_obs text default null)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  v_data date := coalesce(p_data, (now() at time zone 'America/Sao_Paulo')::date);
  v_quando timestamptz; v_origem text; v_desc text; v_saldo numeric; v_status text; v_prox uuid := null;
  cr public.contas_receber%rowtype; cp public.contas_pagar%rowtype;
  v_meses int;
begin
  if p_tipo not in ('receber', 'pagar') then raise exception 'Tipo inválido.'; end if;
  if p_valor is null or p_valor <= 0 then raise exception 'Informe um valor maior que zero.'; end if;
  v_origem := case when p_forma = 'pix' then 'pix' when p_forma in ('transferencia', 'boleto', 'debito', 'credito', 'parcelado') then 'banco' else 'caixa' end;

  if p_tipo = 'receber' then
    select * into cr from public.contas_receber where id = p_id for update;
    if not found then raise exception 'Título não encontrado.'; end if;
    if cr.status in ('pago', 'cancelado') then raise exception 'Este título já está %.', cr.status; end if;
    if p_valor > cr.valor_saldo + 0.009 then raise exception 'Valor maior que o saldo (%).', cr.valor_saldo; end if;
    v_quando := case when v_data = (now() at time zone public.fuso_da_filial(cr.filial_id))::date then now()
                     else (v_data::timestamp + time '12:00') at time zone public.fuso_da_filial(cr.filial_id) end;
    v_saldo := round(cr.valor_saldo - p_valor, 2);
    v_status := case when v_saldo <= 0.009 then 'pago' else 'parcial' end;
    update public.contas_receber
       set valor_pago = valor_pago + p_valor, forma_pagamento = p_forma, data_pagamento = v_data, status = v_status,
           observacoes = coalesce(nullif(trim(p_obs), ''), observacoes), updated_at = now()
     where id = p_id;
    select 'Recebimento ' || cr.numero_documento
           || coalesce(' · ' || (select o.numero from public.ordens_servico o where o.id = cr.os_id), '')
           || coalesce(' · ' || (select c.nome from public.clientes c where c.id = cr.cliente_id), '')
      into v_desc;
    insert into public.movimentacoes_caixa (tipo, categoria, descricao, valor, origem, conta_receber_id, os_id, data_movimentacao, observacoes, filial_id)
    values ('entrada', 'servicos', v_desc, p_valor, v_origem, p_id, cr.os_id, v_quando, nullif(trim(p_obs), ''), cr.filial_id);
  else
    select * into cp from public.contas_pagar where id = p_id for update;
    if not found then raise exception 'Conta não encontrada.'; end if;
    if cp.status in ('pago', 'cancelado') then raise exception 'Esta conta já está %.', cp.status; end if;
    if p_valor > cp.valor_saldo + 0.009 then raise exception 'Valor maior que o saldo (%).', cp.valor_saldo; end if;
    v_quando := case when v_data = (now() at time zone public.fuso_da_filial(cp.filial_id))::date then now()
                     else (v_data::timestamp + time '12:00') at time zone public.fuso_da_filial(cp.filial_id) end;
    v_saldo := round(cp.valor_saldo - p_valor, 2);
    v_status := case when v_saldo <= 0.009 then 'pago' else 'parcial' end;
    update public.contas_pagar
       set valor_pago = valor_pago + p_valor, forma_pagamento = p_forma, data_pagamento = v_data, status = v_status,
           observacoes = coalesce(nullif(trim(p_obs), ''), observacoes), updated_at = now()
     where id = p_id;
    v_desc := 'Pagamento ' || coalesce(cp.numero_documento || ' · ', '') || cp.descricao || coalesce(' · ' || nullif(cp.favorecido, ''), '');
    insert into public.movimentacoes_caixa (tipo, categoria, descricao, valor, origem, conta_pagar_id, data_movimentacao, observacoes, filial_id)
    values ('saida', cp.categoria, v_desc, p_valor, v_origem, p_id, v_quando, nullif(trim(p_obs), ''), cp.filial_id);
    -- recorrente quitada: gera a próxima UMA vez, a partir do VENCIMENTO
    if v_status = 'pago' and cp.recorrente and cp.periodicidade is not null
       and not exists (select 1 from public.contas_pagar f where f.conta_pai_id = cp.id) then
      v_meses := case cp.periodicidade when 'bimestral' then 2 when 'trimestral' then 3 when 'semestral' then 6 when 'anual' then 12 else 1 end;
      insert into public.contas_pagar (numero_documento, descricao, categoria, favorecido, valor_original, valor_pago, valor_desconto, valor_juros, valor_multa,
                                       data_emissao, data_vencimento, status, recorrente, periodicidade, conta_pai_id, filial_id)
      values (public.proximo_numero_doc('CP', cp.filial_id), cp.descricao, cp.categoria, cp.favorecido, cp.valor_original, 0, 0, 0, 0,
              v_data, (cp.data_vencimento + make_interval(months => v_meses))::date, 'pendente', true, cp.periodicidade, cp.id, cp.filial_id)
      returning id into v_prox;
    end if;
  end if;
  return jsonb_build_object('status', v_status, 'saldo', greatest(v_saldo, 0), 'proxima', v_prox);
end $$;
revoke all on function public.financeiro_baixar(text, uuid, numeric, text, date, text) from public, anon;
grant execute on function public.financeiro_baixar(text, uuid, numeric, text, date, text) to authenticated;

-- 5) descrições antigas com o código interno ("Recebimento — <uuid>") ficam legíveis (só o texto muda)
update public.movimentacoes_caixa m
   set descricao = 'Recebimento ' || cr.numero_documento
                   || coalesce(' · ' || (select o.numero from public.ordens_servico o where o.id = cr.os_id), '')
                   || coalesce(' · ' || (select c.nome from public.clientes c where c.id = cr.cliente_id), '')
  from public.contas_receber cr
 where m.conta_receber_id = cr.id and m.descricao ~ '^Recebimento — [0-9a-f-]{36}$';
