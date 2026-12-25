-- USO-001 (2026-12-25) — medição de uso por oficina e mês: notas fiscais, consultas de placa e de CPF/CNPJ.
-- Base para o aviso de limite (80% e 100%) e para cobrar o excedente (COBRANCA-001; valor por unidade a definir).
--
-- * uso_eventos: um registro por uso que conta. Repetição não conta duas vezes:
--   - nota: uma vez por nota (referencia = nf_emissoes.id), quando passa a "autorizada";
--   - consulta: a mesma placa/documento no mesmo dia conta uma vez (chave + dia).
-- * Acima do limite NÃO bloqueia (decisão do site: "você não fica sem emitir"); o excedente vai para a cobrança.
-- * Mês: calendário no fuso da oficina (fuso_da_filial), para virar o mês junto com a oficina.
-- * Quem grava: gatilho das notas e a função uso_registrar (só serviço: as Edge Functions de consulta, INT-002).

create table if not exists public.uso_eventos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  filial_id uuid references public.filiais(id) on delete set null,
  tipo text not null check (tipo in ('nota', 'consulta_placa', 'consulta_documento')),
  mes date not null,                 -- 1º dia do mês, no fuso da oficina
  dia date not null,
  chave text,                        -- placa / documento (consultas)
  referencia uuid,                   -- nf_emissoes.id (notas)
  created_at timestamptz not null default now()
);
create unique index if not exists uso_eventos_nota_uk on public.uso_eventos (tipo, referencia) where referencia is not null;
create unique index if not exists uso_eventos_consulta_uk on public.uso_eventos (empresa_id, tipo, chave, dia) where chave is not null;
create index if not exists uso_eventos_empresa_mes_idx on public.uso_eventos (empresa_id, mes, tipo);
alter table public.uso_eventos enable row level security;
revoke all on public.uso_eventos from anon, authenticated;
-- leitura: só pelas funções abaixo (sem acesso direto)

/** data de hoje no fuso da oficina (filial) */
create or replace function public.uso_hoje(p_filial uuid) returns date language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce(public.fuso_da_filial(p_filial), 'America/Sao_Paulo'))::date
$$;

/** registra um uso (idempotente). Só serviço (Edge Functions) e os gatilhos chamam. */
create or replace function public.uso_registrar(p_empresa uuid, p_filial uuid, p_tipo text, p_chave text default null, p_referencia uuid default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_dia date := public.uso_hoje(p_filial); v_n int;
begin
  if p_tipo not in ('nota', 'consulta_placa', 'consulta_documento') then raise exception 'Tipo de uso inválido.'; end if;
  insert into public.uso_eventos (empresa_id, filial_id, tipo, mes, dia, chave, referencia)
  values (p_empresa, p_filial, p_tipo, date_trunc('month', v_dia)::date, v_dia,
          nullif(upper(regexp_replace(coalesce(p_chave, ''), '[^A-Za-z0-9]', '', 'g')), ''), p_referencia)
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke all on function public.uso_registrar(uuid, uuid, text, text, uuid) from public, anon, authenticated;

-- nota fiscal conta quando é autorizada (transmissão: NF-EMI-002). À prova de falha: erro na contagem não impede a nota.
create or replace function public.uso_nota_autorizada() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'autorizada' and (tg_op = 'INSERT' or old.status is distinct from 'autorizada') then
    begin
      perform public.uso_registrar((select empresa_id from public.filiais where id = new.filial_id), new.filial_id, 'nota', null, new.id);
    exception when others then
      raise warning 'USO-001: nota % não contada: %', new.id, sqlerrm; -- a contagem nunca impede a nota
    end;
  end if;
  return new;
end $$;
drop trigger if exists uso_nota_autorizada on public.nf_emissoes;
create trigger uso_nota_autorizada after insert or update of status on public.nf_emissoes
  for each row execute function public.uso_nota_autorizada();
revoke all on function public.uso_nota_autorizada() from public, anon, authenticated;

/** uso de uma empresa num mês, com limites do plano e excedente */
create or replace function public.uso_resumo(p_empresa uuid, p_mes date) returns jsonb language sql stable security definer set search_path = public as $$
  with a as (select * from public.assinaturas where empresa_id = p_empresa),
  u as (select
      count(*) filter (where tipo = 'nota') notas,
      count(*) filter (where tipo = 'consulta_placa') placas,
      count(*) filter (where tipo = 'consulta_documento') documentos
    from public.uso_eventos where empresa_id = p_empresa and mes = p_mes),
  lim as (select
      coalesce((select limite_notas from a), case (select plano from a) when 'fiscal' then 100 when 'completo' then 300 else 0 end) notas,
      coalesce((select limite_consultas from a), case (select plano from a) when 'completo' then 300 else 0 end) consultas,
      (select public.plano_limite_usuarios(a) from a) usuarios)
  select jsonb_build_object(
    'mes', p_mes, 'plano', coalesce((select plano from a), 'completo'),
    'notas', u.notas, 'limite_notas', lim.notas, 'excedente_notas', greatest(u.notas - lim.notas, 0),
    'consultas', u.placas + u.documentos, 'consultas_placa', u.placas, 'consultas_documento', u.documentos,
    'limite_consultas', lim.consultas, 'excedente_consultas', greatest(u.placas + u.documentos - lim.consultas, 0),
    'usuarios_ativos', (select count(*) from public.usuario_perfis p where p.empresa_id = p_empresa and p.ativo),
    'limite_usuarios', lim.usuarios)
  from u, lim
$$;
revoke all on function public.uso_resumo(uuid, date) from public, anon, authenticated;

/** uso do mês atual da oficina logada (gestão e financeiro; os demais recebem só o mês) */
create or replace function public.meu_uso() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_emp uuid := public.get_user_empresa();
begin
  if v_emp is null then return null; end if;
  if public.get_user_role() not in ('super_admin', 'gerencial', 'gestor', 'financeiro') then
    return jsonb_build_object('mes', date_trunc('month', public.uso_hoje(public.get_user_filial()))::date);
  end if;
  return public.uso_resumo(v_emp, date_trunc('month', public.uso_hoje(public.get_user_filial()))::date)
    || jsonb_build_object('historico', (
      select coalesce(jsonb_agg(public.uso_resumo(v_emp, m.mes) order by m.mes desc), '[]'::jsonb)
      from (select distinct mes from public.uso_eventos where empresa_id = v_emp
            and mes < date_trunc('month', public.uso_hoje(public.get_user_filial()))::date order by mes desc limit 6) m));
end $$;
revoke all on function public.meu_uso() from public, anon;
grant execute on function public.meu_uso() to authenticated;

/** Plataforma: uso de todas as oficinas num mês (padrão: mês atual) */
create or replace function public.plataforma_uso(p_mes date default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_mes date := coalesce(date_trunc('month', p_mes)::date, date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date);
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  return coalesce((select jsonb_agg(public.uso_resumo(e.id, v_mes) || jsonb_build_object('empresa_id', e.id, 'empresa', e.nome) order by e.created_at)
                   from public.empresas e), '[]'::jsonb);
end $$;
revoke all on function public.plataforma_uso(date) from public, anon;
grant execute on function public.plataforma_uso(date) to authenticated;
