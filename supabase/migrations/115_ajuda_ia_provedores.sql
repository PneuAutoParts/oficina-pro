-- AJUDA-003 (2026-12-28) — IA da ajuda com mais de um provedor: Anthropic (Claude), OpenAI (GPT) e Google (Gemini).
-- Pedido do dono: não depender só da chave da Anthropic.
-- Desenho: um provedor PRINCIPAL responde; um provedor de RESERVA (opcional) responde quando o principal falha
-- (fora do ar, limite, chave recusada). Cada provedor tem a sua chave no cofre (Vault); só o servidor lê.
-- Nos provedores novos o administrador escreve o nome do modelo e o preço por milhão de tokens (eles mudam com
-- frequência); a função ajuda-ia tem a ação "testar" para conferir o modelo antes de ligar.
-- Compatível com o que existe: a chave da Anthropic continua com o mesmo nome no cofre; a chamada antiga de
-- plataforma_ia_salvar (5 parâmetros) continua valendo.
set lock_timeout = '5s';

alter table public.plataforma_config
  add column if not exists ia_provedor text not null default 'anthropic',
  add column if not exists ia_reserva_provedor text,
  add column if not exists ia_reserva_modelo text,
  add column if not exists ia_preco_entrada numeric(10,4),
  add column if not exists ia_preco_saida numeric(10,4),
  add column if not exists ia_reserva_preco_entrada numeric(10,4),
  add column if not exists ia_reserva_preco_saida numeric(10,4),
  add column if not exists ia_chaves jsonb not null default '{}'::jsonb;
alter table public.plataforma_config drop constraint if exists plataforma_config_ia_modelo_check;
alter table public.plataforma_config add constraint plataforma_config_ia_modelo_check
  check (ia_modelo ~ '^[A-Za-z0-9._:/-]{2,80}$' and (ia_reserva_modelo is null or ia_reserva_modelo ~ '^[A-Za-z0-9._:/-]{2,80}$'));
alter table public.plataforma_config drop constraint if exists plataforma_config_ia_provedor_check;
alter table public.plataforma_config add constraint plataforma_config_ia_provedor_check
  check (ia_provedor in ('anthropic', 'openai', 'google') and (ia_reserva_provedor is null or ia_reserva_provedor in ('anthropic', 'openai', 'google')));
alter table public.plataforma_config drop constraint if exists plataforma_config_ia_precos_check;
alter table public.plataforma_config add constraint plataforma_config_ia_precos_check
  check (coalesce(ia_preco_entrada, 0) between 0 and 1000 and coalesce(ia_preco_saida, 0) between 0 and 1000
     and coalesce(ia_reserva_preco_entrada, 0) between 0 and 1000 and coalesce(ia_reserva_preco_saida, 0) between 0 and 1000);
-- a chave da Anthropic que já estava guardada entra no mapa de chaves
update public.plataforma_config set ia_chaves = ia_chaves || jsonb_build_object('anthropic', ia_chave_em) where id and ia_chave_em is not null and not ia_chaves ? 'anthropic';

alter table public.ajuda_ia_uso add column if not exists provedor text;

-- chaves no cofre, uma por provedor (só o servidor)
create or replace function public.ia_nome_segredo(p_provedor text) returns text language sql immutable as $$
  select case p_provedor when 'anthropic' then 'ajuda_ia_anthropic_key' when 'openai' then 'ajuda_ia_openai_key' when 'google' then 'ajuda_ia_google_key' end
$$;
create or replace function public.ia_salvar_chave_provedor(p_provedor text, p_chave text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare v_id uuid; v_nome text := public.ia_nome_segredo(p_provedor);
begin
  if v_nome is null then raise exception 'Provedor inválido.'; end if;
  if length(coalesce(p_chave, '')) < 20 or length(p_chave) > 400 or p_chave ~ '\s' then raise exception 'Chave inválida.'; end if;
  select id into v_id from vault.secrets where name = v_nome;
  if v_id is null then perform vault.create_secret(p_chave, v_nome, 'AJUDA-003 chave da IA da ajuda: ' || p_provedor);
  else perform vault.update_secret(v_id, p_chave); end if;
  update public.plataforma_config set ia_chaves = ia_chaves || jsonb_build_object(p_provedor, now()),
         ia_chave_em = case when p_provedor = 'anthropic' then now() else ia_chave_em end, updated_at = now() where id;
end $$;
create or replace function public.ia_ler_chave_provedor(p_provedor text) returns text
language sql stable security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = public.ia_nome_segredo(p_provedor)
$$;
create or replace function public.ia_remover_chave_provedor(p_provedor text) returns void
language plpgsql security definer set search_path = public, vault as $$
begin
  if public.ia_nome_segredo(p_provedor) is null then raise exception 'Provedor inválido.'; end if;
  delete from vault.secrets where name = public.ia_nome_segredo(p_provedor);
  update public.plataforma_config set ia_chaves = ia_chaves - p_provedor,
         ia_chave_em = case when p_provedor = 'anthropic' then null else ia_chave_em end,
         ia_ligada = case when ia_provedor = p_provedor then false else ia_ligada end,
         ia_reserva_provedor = case when ia_reserva_provedor = p_provedor then null else ia_reserva_provedor end,
         updated_at = now() where id;
end $$;
revoke all on function public.ia_salvar_chave_provedor(text, text), public.ia_ler_chave_provedor(text), public.ia_remover_chave_provedor(text) from public, anon, authenticated;
grant execute on function public.ia_salvar_chave_provedor(text, text), public.ia_ler_chave_provedor(text), public.ia_remover_chave_provedor(text) to service_role;
-- as funções antigas (só Anthropic) passam a usar as novas
create or replace function public.ia_salvar_chave(p_chave text) returns void language sql security definer set search_path = public as $$ select public.ia_salvar_chave_provedor('anthropic', p_chave) $$;
create or replace function public.ia_ler_chave() returns text language sql stable security definer set search_path = public as $$ select public.ia_ler_chave_provedor('anthropic') $$;
create or replace function public.ia_remover_chave() returns void language sql security definer set search_path = public as $$ select public.ia_remover_chave_provedor('anthropic') $$;
revoke all on function public.ia_salvar_chave(text), public.ia_ler_chave(), public.ia_remover_chave() from public, anon, authenticated;
grant execute on function public.ia_salvar_chave(text), public.ia_ler_chave(), public.ia_remover_chave() to service_role;

-- o usuário pode usar a IA? ligada + chave do provedor principal + empresa + plano
create or replace function public.ajuda_ia_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c record; v_emp uuid := public.get_user_empresa(); v_hoje int; v_mes int; v_ok boolean;
begin
  select * into c from public.plataforma_config where id;
  v_ok := coalesce(c.ia_ligada, false) and c.ia_chaves ? c.ia_provedor and v_emp is not null and public.plano_permite(c.ia_plano_minimo);
  if not v_ok then return jsonb_build_object('ligada', false); end if;
  select count(*) into v_hoje from public.ajuda_ia_uso where user_id = auth.uid() and status in ('ok', 'recusada') and created_at > date_trunc('day', now());
  select count(*) into v_mes from public.ajuda_ia_uso where empresa_id = v_emp and status in ('ok', 'recusada') and created_at > date_trunc('month', now());
  return jsonb_build_object('ligada', true, 'provedor', c.ia_provedor, 'modelo', c.ia_modelo,
    'restantes_hoje', greatest(c.ia_limite_dia_usuario - v_hoje, 0), 'restantes_mes_empresa', greatest(c.ia_limite_mes_empresa - v_mes, 0));
end $$;
revoke all on function public.ajuda_ia_status() from public, anon;
grant execute on function public.ajuda_ia_status() to authenticated, service_role;

-- configuração completa (só o servidor e o administrador da plataforma): provedor, reserva e preços
create or replace function public.ia_config_servidor() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('provedor', ia_provedor, 'modelo', ia_modelo, 'preco_entrada', ia_preco_entrada, 'preco_saida', ia_preco_saida,
    'reserva_provedor', case when ia_reserva_provedor is not null and ia_chaves ? ia_reserva_provedor then ia_reserva_provedor end,
    'reserva_modelo', ia_reserva_modelo, 'reserva_preco_entrada', ia_reserva_preco_entrada, 'reserva_preco_saida', ia_reserva_preco_saida)
    from public.plataforma_config where id
$$;
revoke all on function public.ia_config_servidor() from public, anon, authenticated;
grant execute on function public.ia_config_servidor() to service_role;

create or replace function public.plataforma_ia_config() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c record;
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  select * into c from public.plataforma_config where id;
  return jsonb_build_object('ligada', c.ia_ligada, 'provedor', c.ia_provedor, 'modelo', c.ia_modelo, 'preco_entrada', c.ia_preco_entrada, 'preco_saida', c.ia_preco_saida,
    'reserva_provedor', c.ia_reserva_provedor, 'reserva_modelo', c.ia_reserva_modelo, 'reserva_preco_entrada', c.ia_reserva_preco_entrada, 'reserva_preco_saida', c.ia_reserva_preco_saida,
    'chaves', c.ia_chaves, 'plano_minimo', c.ia_plano_minimo,
    'limite_dia_usuario', c.ia_limite_dia_usuario, 'limite_mes_empresa', c.ia_limite_mes_empresa, 'chave_em', c.ia_chave_em,
    'uso_mes', (select jsonb_build_object('perguntas', count(*) filter (where status in ('ok', 'recusada')),
                  'erros', count(*) filter (where status = 'erro'), 'custo_usd', coalesce(round(sum(custo_usd), 4), 0),
                  'por_provedor', (select coalesce(jsonb_object_agg(p, n), '{}'::jsonb) from (select coalesce(provedor, 'anthropic') p, count(*) n from public.ajuda_ia_uso
                                    where created_at > date_trunc('month', now()) and status in ('ok', 'recusada') group by 1) x))
                  from public.ajuda_ia_uso where created_at > date_trunc('month', now())),
    'ultimas', coalesce((select jsonb_agg(jsonb_build_object('quando', u.created_at, 'pergunta', u.pergunta, 'status', u.status, 'oficina', e.nome, 'provedor', u.provedor, 'modelo', u.modelo) order by u.created_at desc)
                  from (select * from public.ajuda_ia_uso order by created_at desc limit 20) u left join public.empresas e on e.id = u.empresa_id), '[]'::jsonb));
end $$;

drop function if exists public.plataforma_ia_salvar(boolean, text, text, int, int);
create or replace function public.plataforma_ia_salvar(p_ligada boolean, p_modelo text, p_plano text, p_limite_dia int, p_limite_mes int,
  p_provedor text default null, p_preco_entrada numeric default null, p_preco_saida numeric default null,
  p_reserva_provedor text default null, p_reserva_modelo text default null, p_reserva_preco_entrada numeric default null, p_reserva_preco_saida numeric default null)
returns void language plpgsql security definer set search_path = public as $$
declare c record; v_prov text; v_res text;
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  select * into c from public.plataforma_config where id;
  v_prov := coalesce(nullif(p_provedor, ''), c.ia_provedor);
  v_res := case when p_provedor is null then c.ia_reserva_provedor else nullif(p_reserva_provedor, '') end; -- chamada antiga mantém a reserva
  if v_res = v_prov then raise exception 'A reserva precisa ser de outro provedor.'; end if;
  if p_ligada and not (c.ia_chaves ? v_prov) then raise exception 'Guarde a chave do provedor principal antes de ligar a IA.'; end if;
  if v_res is not null and not (c.ia_chaves ? v_res) then raise exception 'Guarde a chave do provedor de reserva antes de escolhê-lo.'; end if;
  if v_res is not null and coalesce(trim(p_reserva_modelo), '') = '' and p_provedor is not null then raise exception 'Informe o modelo da reserva.'; end if;
  update public.plataforma_config set ia_ligada = coalesce(p_ligada, false), ia_modelo = trim(p_modelo), ia_plano_minimo = p_plano,
         ia_limite_dia_usuario = p_limite_dia, ia_limite_mes_empresa = p_limite_mes, ia_provedor = v_prov,
         ia_preco_entrada = case when p_provedor is null then ia_preco_entrada else p_preco_entrada end,
         ia_preco_saida = case when p_provedor is null then ia_preco_saida else p_preco_saida end,
         ia_reserva_provedor = v_res,
         ia_reserva_modelo = case when p_provedor is null then ia_reserva_modelo when v_res is null then null else trim(p_reserva_modelo) end,
         ia_reserva_preco_entrada = case when p_provedor is null then ia_reserva_preco_entrada else p_reserva_preco_entrada end,
         ia_reserva_preco_saida = case when p_provedor is null then ia_reserva_preco_saida else p_reserva_preco_saida end,
         updated_at = now()
   where id;
end $$;
revoke all on function public.plataforma_ia_config(), public.plataforma_ia_salvar(boolean, text, text, int, int, text, numeric, numeric, text, text, numeric, numeric) from public, anon;
grant execute on function public.plataforma_ia_config(), public.plataforma_ia_salvar(boolean, text, text, int, int, text, numeric, numeric, text, text, numeric, numeric) to authenticated;
