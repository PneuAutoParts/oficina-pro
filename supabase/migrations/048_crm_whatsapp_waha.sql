-- FEAT-CRM-001 · fase CRM-1 — WhatsApp pelo WAHA (WhatsApp HTTP API, auto-hospedado): receber mensagens em tempo real,
-- catalogar de onde vem cada contato (link rastreável, anúncio, cliente da base) e medir.
-- Aditiva: tabelas novas, 1 coluna anulável em config_oficina, funções. Envio pelo sistema fica para a CRM-2.
-- Segredos (chave da API do WAHA e chave HMAC do webhook) ficam no Supabase Vault, nunca no navegador.

-- 1) configuração não secreta por empresa/filial: { waha_url, sessao, numero, status, status_em }
alter table public.config_oficina add column if not exists whatsapp_config jsonb;
do $$ begin
  alter table public.config_oficina add constraint config_oficina_whatsapp_config_chk
    check (whatsapp_config is null or (jsonb_typeof(whatsapp_config) = 'object' and pg_column_size(whatsapp_config) <= 4000));
exception when duplicate_object then null; end $$;

-- 2) telefone BR normalizado (últimos 10/11 dígitos, sem 55) para casar contato do WhatsApp com cliente
create or replace function public.tel_br(p text) returns text
language sql immutable parallel safe set search_path = public as $$
  select case
    when d is null or length(d) < 10 then null
    when length(d) in (12, 13) and left(d, 2) = '55' then substr(d, 3)
    when length(d) in (10, 11) then d
    else null end
  from (select nullif(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '') d) x
$$;
create index if not exists clientes_tel_br_idx on public.clientes (public.tel_br(telefone));

-- 3) canais de origem / links rastreáveis (ex.: "Instagram" com código IG1 na mensagem pronta do link)
create table if not exists public.whatsapp_origens (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  nome text not null check (length(nome) between 1 and 60),
  codigo text check (codigo is null or codigo ~ '^[A-Za-z0-9]{2,12}$'),
  mensagem text check (mensagem is null or length(mensagem) <= 300),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists whatsapp_origens_nome_uk on public.whatsapp_origens (filial_id, lower(nome)) where deleted_at is null;
create unique index if not exists whatsapp_origens_codigo_uk on public.whatsapp_origens (filial_id, upper(codigo)) where deleted_at is null and codigo is not null;

-- 4) contatos que falaram com a oficina pelo WhatsApp
create table if not exists public.whatsapp_contatos (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  wa_id text not null check (length(wa_id) <= 80),            -- id do WhatsApp (5511...@c.us ou @lid)
  telefone text check (telefone is null or telefone ~ '^[0-9]{10,13}$'),
  nome_whatsapp text check (nome_whatsapp is null or length(nome_whatsapp) <= 120),
  cliente_id uuid references public.clientes(id),
  -- era cliente da base no 1º contato? (false = contato novo de verdade)
  ja_era_cliente boolean not null default false,
  primeiro_contato_em timestamptz not null,
  ultimo_contato_em timestamptz not null,
  primeira_mensagem text check (primeira_mensagem is null or length(primeira_mensagem) <= 1000),
  -- origem: link rastreável (origem_id) ou categoria fixa
  origem text not null default 'nao_identificado'
    check (origem in ('link', 'anuncio', 'cliente_base', 'indicacao', 'nao_identificado', 'outro')),
  origem_id uuid references public.whatsapp_origens(id),
  origem_detalhe text check (origem_detalhe is null or length(origem_detalhe) <= 300),
  origem_por text not null default 'automatico' check (origem_por in ('automatico', 'manual')),
  recebidas integer not null default 0,
  enviadas integer not null default 0,
  primeira_resposta_em timestamptz,
  nao_lidas integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists whatsapp_contatos_wa_uk on public.whatsapp_contatos (filial_id, wa_id);
create index if not exists whatsapp_contatos_ultimo_idx on public.whatsapp_contatos (filial_id, ultimo_contato_em desc);
create index if not exists whatsapp_contatos_primeiro_idx on public.whatsapp_contatos (filial_id, primeiro_contato_em);

-- 5) mensagens (entrada = cliente → oficina; saida = oficina → cliente, inclusive as enviadas pelo celular)
create table if not exists public.whatsapp_mensagens (
  id uuid primary key default gen_random_uuid(),
  filial_id uuid not null references public.filiais(id),
  contato_id uuid not null references public.whatsapp_contatos(id),
  waha_id text not null check (length(waha_id) <= 200),
  direcao text not null check (direcao in ('entrada', 'saida')),
  tipo text not null default 'texto' check (length(tipo) <= 30),
  texto text check (texto is null or length(texto) <= 8000),
  tem_midia boolean not null default false,
  ack smallint,
  enviada_em timestamptz not null,
  created_at timestamptz not null default now()
);
create unique index if not exists whatsapp_mensagens_waha_uk on public.whatsapp_mensagens (filial_id, waha_id);
create index if not exists whatsapp_mensagens_contato_idx on public.whatsapp_mensagens (contato_id, enviada_em);

-- 6) RLS: vê e classifica a origem quem atende (gestão + atendente) na própria filial; gravação das mensagens
--    só pelo servidor (Edge Function com service_role); sem DELETE
alter table public.whatsapp_origens enable row level security;
alter table public.whatsapp_contatos enable row level security;
alter table public.whatsapp_mensagens enable row level security;

drop policy if exists whatsapp_origens_select on public.whatsapp_origens;
create policy whatsapp_origens_select on public.whatsapp_origens for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente']));
drop policy if exists whatsapp_origens_insert on public.whatsapp_origens;
create policy whatsapp_origens_insert on public.whatsapp_origens for insert to authenticated
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor']));
drop policy if exists whatsapp_origens_update on public.whatsapp_origens;
create policy whatsapp_origens_update on public.whatsapp_origens for update to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor']));

drop policy if exists whatsapp_contatos_select on public.whatsapp_contatos;
create policy whatsapp_contatos_select on public.whatsapp_contatos for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente']));
drop policy if exists whatsapp_contatos_update on public.whatsapp_contatos;
create policy whatsapp_contatos_update on public.whatsapp_contatos for update to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente']))
  with check (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente']));

drop policy if exists whatsapp_mensagens_select on public.whatsapp_mensagens;
create policy whatsapp_mensagens_select on public.whatsapp_mensagens for select to authenticated
  using (filial_id = any (public.get_filiais_permitidas()) and public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor', 'atendente']));

grant select on public.whatsapp_origens, public.whatsapp_contatos, public.whatsapp_mensagens to authenticated;
grant insert, update on public.whatsapp_origens to authenticated;
-- no contato, a tela só muda a classificação da origem, o vínculo com o cliente e zera as não lidas
grant update (origem, origem_id, origem_detalhe, origem_por, cliente_id, nao_lidas, updated_at) on public.whatsapp_contatos to authenticated;

-- 7) tempo real na tela de conversas (o Realtime respeita a RLS acima)
do $$ begin
  alter publication supabase_realtime add table public.whatsapp_contatos;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.whatsapp_mensagens;
exception when duplicate_object then null; end $$;

-- 8) segredos no Vault, por filial: 'waha_api_key' (para enviar, CRM-2) e 'waha_hmac' (assinatura do webhook)
--    gravar: só super_admin/gerencial; ler: só o servidor (service_role) — a tela nunca recebe o valor de volta
create or replace function public.whatsapp_definir_segredo(p_tipo text, p_valor text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare v_filial uuid; v_nome text; v_id uuid;
begin
  if public.get_user_role() <> all (array['super_admin', 'gerencial']) then
    raise exception 'Só a gerência pode alterar as chaves do WhatsApp.';
  end if;
  if p_tipo not in ('waha_api_key', 'waha_hmac') then raise exception 'Tipo de chave inválido.'; end if;
  if p_valor is null or length(p_valor) < 16 or length(p_valor) > 500 then raise exception 'A chave deve ter de 16 a 500 caracteres.'; end if;
  select c.filial_id into v_filial from public.config_oficina c where c.filial_id = any (public.get_filiais_permitidas()) limit 1;
  if v_filial is null then raise exception 'Configuração da oficina não encontrada.'; end if;
  v_nome := 'whatsapp_' || p_tipo || '_' || v_filial::text;
  select id into v_id from vault.secrets where name = v_nome;
  if v_id is null then
    perform vault.create_secret(p_valor, v_nome, 'FEAT-CRM-001: ' || p_tipo);
  else
    perform vault.update_secret(v_id, p_valor);
  end if;
  update public.config_oficina
     set whatsapp_config = coalesce(whatsapp_config, '{}'::jsonb) || jsonb_build_object(p_tipo || '_definida_em', now())
   where filial_id = v_filial;
end $$;
revoke all on function public.whatsapp_definir_segredo(text, text) from public, anon;
grant execute on function public.whatsapp_definir_segredo(text, text) to authenticated;

create or replace function public.whatsapp_ler_segredo(p_tipo text, p_filial uuid) returns text
language sql security definer stable set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_' || p_tipo || '_' || p_filial::text limit 1
$$;
revoke all on function public.whatsapp_ler_segredo(text, uuid) from public, anon, authenticated;
grant execute on function public.whatsapp_ler_segredo(text, uuid) to service_role;

-- 9) origem automática de um contato novo: código do link rastreável → anúncio (Click-to-WhatsApp) → cliente da base
create or replace function public.whatsapp_classificar_origem(p_filial uuid, p_texto text, p_anuncio text, p_cliente uuid)
returns table (origem text, origem_id uuid, origem_detalhe text)
language sql stable set search_path = public as $$
  with cod as (
    select o.id, o.nome from public.whatsapp_origens o
     where o.filial_id = p_filial and o.deleted_at is null and o.ativo
       and ((o.codigo is not null and upper(coalesce(p_texto, '')) ~ ('(^|[^A-Z0-9])' || upper(o.codigo) || '([^A-Z0-9]|$)'))
         or (o.mensagem is not null and length(o.mensagem) >= 8 and lower(coalesce(p_texto, '')) like '%' || lower(left(o.mensagem, 40)) || '%'))
     order by length(coalesce(o.codigo, '')) desc limit 1
  )
  select 'link', id, nome from cod
  union all select 'anuncio', null, left(p_anuncio, 300) where not exists (select 1 from cod) and p_anuncio is not null
  union all select 'cliente_base', null, null where not exists (select 1 from cod) and p_anuncio is null and p_cliente is not null
  union all select 'nao_identificado', null, null where not exists (select 1 from cod) and p_anuncio is null and p_cliente is null
$$;
revoke all on function public.whatsapp_classificar_origem(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.whatsapp_classificar_origem(uuid, text, text, uuid) to service_role;

-- 10) grava uma mensagem vinda do webhook (idempotente pelo id da mensagem) — só o servidor chama
create or replace function public.whatsapp_registrar_mensagem(
  p_filial uuid, p_wa_id text, p_telefone text, p_nome text, p_waha_id text, p_direcao text,
  p_tipo text, p_texto text, p_tem_midia boolean, p_enviada_em timestamptz, p_anuncio text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_contato public.whatsapp_contatos%rowtype;
  v_cliente uuid;
  v_novo boolean := false;
  v_o record;
  v_tel text := public.tel_br(p_telefone);
begin
  if p_direcao not in ('entrada', 'saida') then raise exception 'direção inválida'; end if;
  if exists (select 1 from public.whatsapp_mensagens where filial_id = p_filial and waha_id = p_waha_id) then
    return jsonb_build_object('duplicada', true);
  end if;

  select * into v_contato from public.whatsapp_contatos where filial_id = p_filial and wa_id = p_wa_id for update;
  if not found then
    -- cliente da base com o mesmo celular (o mais recente, se houver mais de um)
    if v_tel is not null then
      select c.id into v_cliente from public.clientes c
       where public.tel_br(c.telefone) = v_tel or public.tel_br(c.telefone2) = v_tel
       order by c.created_at desc limit 1;
    end if;
    select * into v_o from public.whatsapp_classificar_origem(p_filial, case when p_direcao = 'entrada' then p_texto end, p_anuncio, v_cliente);
    insert into public.whatsapp_contatos (filial_id, wa_id, telefone, nome_whatsapp, cliente_id, ja_era_cliente,
      primeiro_contato_em, ultimo_contato_em, primeira_mensagem, origem, origem_id, origem_detalhe)
    values (p_filial, p_wa_id, case when v_tel is not null then '55' || v_tel end, left(p_nome, 120), v_cliente, v_cliente is not null,
      p_enviada_em, p_enviada_em, case when p_direcao = 'entrada' then left(p_texto, 1000) end, v_o.origem, v_o.origem_id, v_o.origem_detalhe)
    returning * into v_contato;
    v_novo := true;
  end if;

  insert into public.whatsapp_mensagens (filial_id, contato_id, waha_id, direcao, tipo, texto, tem_midia, enviada_em)
  values (p_filial, v_contato.id, p_waha_id, p_direcao, coalesce(left(p_tipo, 30), 'texto'), left(p_texto, 8000), coalesce(p_tem_midia, false), p_enviada_em);

  update public.whatsapp_contatos set
    ultimo_contato_em = greatest(ultimo_contato_em, p_enviada_em),
    nome_whatsapp = coalesce(nullif(left(p_nome, 120), ''), nome_whatsapp),
    recebidas = recebidas + (p_direcao = 'entrada')::int,
    enviadas = enviadas + (p_direcao = 'saida')::int,
    nao_lidas = case when p_direcao = 'entrada' then nao_lidas + 1 else 0 end,
    primeira_resposta_em = case when p_direcao = 'saida' and primeira_resposta_em is null and recebidas > 0 then p_enviada_em else primeira_resposta_em end,
    -- contato que começou com mensagem nossa: a 1ª mensagem do cliente ainda classifica a origem
    primeira_mensagem = case when primeira_mensagem is null and p_direcao = 'entrada' then left(p_texto, 1000) else primeira_mensagem end,
    updated_at = now()
  where id = v_contato.id;

  if not v_novo and p_direcao = 'entrada' and v_contato.primeira_mensagem is null and v_contato.origem_por = 'automatico'
     and v_contato.origem in ('nao_identificado', 'cliente_base') then
    select * into v_o from public.whatsapp_classificar_origem(p_filial, p_texto, p_anuncio, v_contato.cliente_id);
    update public.whatsapp_contatos set origem = v_o.origem, origem_id = v_o.origem_id, origem_detalhe = v_o.origem_detalhe where id = v_contato.id;
  end if;
  return jsonb_build_object('contato_id', v_contato.id, 'novo_contato', v_novo);
end $$;
revoke all on function public.whatsapp_registrar_mensagem(uuid, text, text, text, text, text, text, text, boolean, timestamptz, text) from public, anon, authenticated;
grant execute on function public.whatsapp_registrar_mensagem(uuid, text, text, text, text, text, text, text, boolean, timestamptz, text) to service_role;

-- 11) métricas por origem no período (contatos novos = 1º contato no período)
create or replace function public.whatsapp_metricas_origem(p_inicio date, p_fim date)
returns table (origem text, origem_id uuid, origem_nome text, contatos bigint, novos bigint, viraram_cliente bigint, com_os bigint,
               resposta_media_min numeric)
language sql stable security invoker set search_path = public as $$
  select c.origem, c.origem_id,
         coalesce(o.nome, case c.origem when 'anuncio' then 'Anúncio (Meta)' when 'cliente_base' then 'Cliente da base'
           when 'indicacao' then 'Indicação' when 'outro' then 'Outro' else 'Não identificado' end),
         count(*), count(*) filter (where not c.ja_era_cliente),
         count(*) filter (where not c.ja_era_cliente and c.cliente_id is not null),
         count(*) filter (where c.cliente_id is not null and exists (
           select 1 from public.ordens_servico os where os.cliente_id = c.cliente_id and os.created_at >= c.primeiro_contato_em)),
         round(avg(extract(epoch from (c.primeira_resposta_em - c.primeiro_contato_em)) / 60) filter (where c.primeira_resposta_em is not null), 1)
    from public.whatsapp_contatos c
    left join public.whatsapp_origens o on o.id = c.origem_id
   where c.primeiro_contato_em >= p_inicio and c.primeiro_contato_em < p_fim + 1
   group by 1, 2, 3
$$;
grant execute on function public.whatsapp_metricas_origem(date, date) to authenticated;
