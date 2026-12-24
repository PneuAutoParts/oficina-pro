-- F8 (ANL-FIN-001, 2026-12-24) — conciliação bancária.
-- Importa o extrato (OFX ou CSV, lido no navegador) e casa cada linha com os lançamentos do caixa/banco/PIX do sistema
-- (mesma conta, mesmo valor, data próxima). Linha sem par: cria o lançamento que faltava (tarifa, rendimento…) ou ignora.
-- Importar o mesmo extrato de novo não duplica (chave = id da transação do banco, ou data+valor+descrição).

create table if not exists public.extratos_bancarios (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  conta text not null check (conta in ('banco', 'pix', 'caixa')),
  banco text,
  arquivo text,
  periodo_de date,
  periodo_ate date,
  saldo_final numeric(14,2),
  importado_por uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.extrato_lancamentos (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  extrato_id uuid not null references public.extratos_bancarios(id),
  conta text not null,
  data date not null,
  descricao text not null,
  valor numeric(14,2) not null check (valor <> 0),
  chave text not null,
  status text not null default 'pendente' check (status in ('pendente', 'conciliado', 'ignorado')),
  movimentacao_id uuid references public.movimentacoes_caixa(id),
  motivo text,
  conciliado_por uuid references auth.users(id),
  conciliado_em timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists extrato_lanc_chave_uk on public.extrato_lancamentos (filial_id, conta, chave);
create unique index if not exists extrato_lanc_mov_uk on public.extrato_lancamentos (movimentacao_id) where movimentacao_id is not null;
create index if not exists extrato_lanc_extrato_idx on public.extrato_lancamentos (extrato_id, status);

do $$ declare t text; begin
  foreach t in array array['extratos_bancarios', 'extrato_lancamentos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists %1$s_fin on public.%1$I', t);
    execute format($p$create policy %1$s_fin on public.%1$I for all to authenticated
      using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro']))
      with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro'])) $p$, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop trigger if exists trg_set_filial_id on public.%I', t);
    execute format('create trigger trg_set_filial_id before insert on public.%I for each row execute function public.set_filial_id_padrao()', t);
  end loop;
end $$;

-- importar: p_linhas = [{data, descricao, valor, id}] (id = FITID do OFX, opcional)
create or replace function public.conciliacao_importar(p_conta text, p_banco text, p_arquivo text, p_linhas jsonb, p_saldo_final numeric default null)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare v_ext uuid; v_ins int := 0; v_dup int := 0; l jsonb; v_chave text; v_n int;
begin
  if p_conta not in ('banco', 'pix', 'caixa') then raise exception 'Conta inválida.'; end if;
  if jsonb_typeof(p_linhas) <> 'array' or jsonb_array_length(p_linhas) = 0 then raise exception 'Extrato sem lançamentos.'; end if;
  if jsonb_array_length(p_linhas) > 5000 then raise exception 'No máximo 5.000 lançamentos por arquivo.'; end if;
  insert into public.extratos_bancarios (conta, banco, arquivo, periodo_de, periodo_ate, saldo_final)
  values (p_conta, nullif(trim(p_banco), ''), nullif(trim(p_arquivo), ''),
          (select min((x->>'data')::date) from jsonb_array_elements(p_linhas) x), (select max((x->>'data')::date) from jsonb_array_elements(p_linhas) x), p_saldo_final)
  returning id into v_ext;
  for l in select * from jsonb_array_elements(p_linhas) loop
    if (l->>'data') is null or coalesce((l->>'valor')::numeric, 0) = 0 then continue; end if;
    v_chave := coalesce(nullif(trim(l->>'id'), ''), md5((l->>'data') || '|' || round((l->>'valor')::numeric, 2)::text || '|' || lower(trim(coalesce(l->>'descricao', '')))));
    insert into public.extrato_lancamentos (extrato_id, conta, data, descricao, valor, chave)
    values (v_ext, p_conta, (l->>'data')::date, left(coalesce(nullif(trim(l->>'descricao'), ''), '(sem descrição)'), 250), round((l->>'valor')::numeric, 2), v_chave)
    on conflict (filial_id, conta, chave) do nothing;
    get diagnostics v_n = row_count;
    if v_n > 0 then v_ins := v_ins + 1; else v_dup := v_dup + 1; end if;
  end loop;
  -- arquivo já importado inteiro: não guarda um extrato vazio
  if v_ins = 0 then
    delete from public.extratos_bancarios where id = v_ext;
    v_ext := (select e.extrato_id from public.extrato_lancamentos e where e.conta = p_conta order by e.created_at desc limit 1);
  end if;
  return jsonb_build_object('extrato', v_ext, 'novos', v_ins, 'repetidos', v_dup);
end $$;

-- sugestões: lançamentos do sistema na mesma conta, mesmo valor (entrada +, saída −), até 3 dias de diferença, ainda não conciliados
create or replace function public.conciliacao_sugestoes(p_extrato uuid)
returns table (lancamento_id uuid, movimentacao_id uuid, data_mov timestamptz, descricao_mov text, dias int, qtd_candidatos int)
language sql stable security invoker set search_path = public as $$
  with l as (select * from public.extrato_lancamentos where extrato_id = p_extrato and status = 'pendente'),
  c as (
    select l.id lancamento_id, m.id movimentacao_id, m.data_movimentacao, m.descricao,
           abs(((m.data_movimentacao at time zone public.fuso_da_filial(l.filial_id))::date - l.data))::int dias
      from l join public.movimentacoes_caixa m
        on m.filial_id = l.filial_id
       and ((m.tipo = 'entrada' and m.origem = l.conta and l.valor > 0 and round(m.valor, 2) = l.valor)
         or (m.tipo = 'saida' and m.origem = l.conta and l.valor < 0 and round(m.valor, 2) = -l.valor)
         or (m.tipo = 'transferencia' and m.destino = l.conta and l.valor > 0 and round(m.valor, 2) = l.valor)
         or (m.tipo = 'transferencia' and m.origem = l.conta and l.valor < 0 and round(m.valor, 2) = -l.valor))
       and abs(((m.data_movimentacao at time zone public.fuso_da_filial(l.filial_id))::date - l.data)) <= 3
       and not exists (select 1 from public.extrato_lancamentos e where e.movimentacao_id = m.id)
  )
  select distinct on (lancamento_id) lancamento_id, movimentacao_id, data_movimentacao, descricao, dias,
         (count(*) over (partition by lancamento_id))::int
    from c order by lancamento_id, dias, data_movimentacao
$$;

create or replace function public.conciliacao_conciliar(p_lancamento uuid, p_movimentacao uuid) returns void
language plpgsql security invoker set search_path = public as $$
declare l public.extrato_lancamentos%rowtype; m public.movimentacoes_caixa%rowtype;
begin
  select * into l from public.extrato_lancamentos where id = p_lancamento for update;
  if not found then raise exception 'Lançamento do extrato não encontrado.'; end if;
  if l.status <> 'pendente' then raise exception 'Este lançamento já foi tratado.'; end if;
  select * into m from public.movimentacoes_caixa where id = p_movimentacao;
  if not found then raise exception 'Lançamento do sistema não encontrado.'; end if;
  if m.origem <> l.conta and coalesce(m.destino, '') <> l.conta then raise exception 'O lançamento do sistema é de outra conta (%).', m.origem; end if;
  if round(m.valor, 2) <> abs(l.valor) then raise exception 'Valores diferentes (extrato % × sistema %).', l.valor, m.valor; end if;
  if exists (select 1 from public.extrato_lancamentos e where e.movimentacao_id = p_movimentacao) then raise exception 'Este lançamento do sistema já está conciliado.'; end if;
  update public.extrato_lancamentos set status = 'conciliado', movimentacao_id = p_movimentacao, conciliado_por = auth.uid(), conciliado_em = now(), motivo = null where id = p_lancamento;
end $$;

-- linha do extrato sem par: cria o lançamento no sistema (tarifa, rendimento, depósito não registrado…) já conciliado
create or replace function public.conciliacao_criar_lancamento(p_lancamento uuid, p_categoria text, p_descricao text default null) returns uuid
language plpgsql security invoker set search_path = public as $$
declare l public.extrato_lancamentos%rowtype; v_mov uuid;
begin
  select * into l from public.extrato_lancamentos where id = p_lancamento for update;
  if not found then raise exception 'Lançamento do extrato não encontrado.'; end if;
  if l.status <> 'pendente' then raise exception 'Este lançamento já foi tratado.'; end if;
  insert into public.movimentacoes_caixa (tipo, categoria, descricao, valor, origem, data_movimentacao, observacoes, filial_id)
  values (case when l.valor > 0 then 'entrada' else 'saida' end, coalesce(nullif(trim(p_categoria), ''), 'outros'),
          coalesce(nullif(trim(p_descricao), ''), l.descricao), abs(l.valor), l.conta,
          (l.data::timestamp + time '12:00') at time zone public.fuso_da_filial(l.filial_id), 'Criado pela conciliação bancária', l.filial_id)
  returning id into v_mov;
  update public.extrato_lancamentos set status = 'conciliado', movimentacao_id = v_mov, conciliado_por = auth.uid(), conciliado_em = now() where id = p_lancamento;
  return v_mov;
end $$;

create or replace function public.conciliacao_ignorar(p_lancamento uuid, p_motivo text) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Informe o motivo.'; end if;
  update public.extrato_lancamentos set status = 'ignorado', motivo = trim(p_motivo), conciliado_por = auth.uid(), conciliado_em = now()
   where id = p_lancamento and status = 'pendente';
  if not found then raise exception 'Este lançamento já foi tratado.'; end if;
end $$;

-- desfazer (volta a pendente; o lançamento criado pela conciliação continua no caixa — apague lá se não quiser)
create or replace function public.conciliacao_desfazer(p_lancamento uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update public.extrato_lancamentos set status = 'pendente', movimentacao_id = null, motivo = null, conciliado_por = null, conciliado_em = null
   where id = p_lancamento and status <> 'pendente';
  if not found then raise exception 'Este lançamento já está pendente.'; end if;
end $$;

-- conciliar automaticamente os casos sem dúvida (um único candidato, mesmo valor, até 3 dias)
create or replace function public.conciliacao_automatica(p_extrato uuid) returns int
language plpgsql security invoker set search_path = public as $$
declare s record; v_n int := 0;
begin
  for s in select * from public.conciliacao_sugestoes(p_extrato) where qtd_candidatos = 1 loop
    begin
      perform public.conciliacao_conciliar(s.lancamento_id, s.movimentacao_id);
      v_n := v_n + 1;
    exception when others then null;  -- o mesmo lançamento do sistema serviu de par para duas linhas: fica para a pessoa decidir
    end;
  end loop;
  return v_n;
end $$;

do $$ declare f text; begin
  foreach f in array array['conciliacao_importar(text,text,text,jsonb,numeric)', 'conciliacao_sugestoes(uuid)', 'conciliacao_conciliar(uuid,uuid)',
                           'conciliacao_criar_lancamento(uuid,text,text)', 'conciliacao_ignorar(uuid,text)', 'conciliacao_desfazer(uuid)', 'conciliacao_automatica(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
