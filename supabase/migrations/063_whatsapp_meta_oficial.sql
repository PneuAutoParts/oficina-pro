-- FEAT-CRM-002 — WhatsApp pela API OFICIAL da Meta (WhatsApp Business Platform / Cloud API), como alternativa ao WAHA.
-- A empresa escolhe o provedor em Configurações > WhatsApp (whatsapp_config.provedor = 'meta' | 'waha').
-- Segredos da Meta no Vault, por filial: meta_token (token permanente do usuário do sistema), meta_app_secret
-- (assinatura X-Hub-Signature-256 do webhook) e meta_verify_token (verificação do webhook). A tela grava, nunca lê.
-- Aditiva: colunas anuláveis, funções recriadas com a mesma assinatura.

-- 1) gravar chaves: aceita também as da Meta (o token da Meta é longo)
create or replace function public.whatsapp_definir_segredo(p_tipo text, p_valor text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare v_filial uuid; v_nome text; v_id uuid;
begin
  if public.get_user_role() <> all (array['super_admin', 'gerencial']) then
    raise exception 'Só a gerência pode alterar as chaves do WhatsApp.';
  end if;
  if p_tipo not in ('waha_api_key', 'waha_hmac', 'meta_token', 'meta_app_secret', 'meta_verify_token') then raise exception 'Tipo de chave inválido.'; end if;
  if p_valor is null or length(p_valor) < 16 or length(p_valor) > 2000 or p_valor ~ '\s' then raise exception 'A chave deve ter de 16 a 2000 caracteres, sem espaços.'; end if;
  select c.filial_id into v_filial from public.config_oficina c where c.filial_id = any (public.get_filiais_permitidas()) limit 1;
  if v_filial is null then raise exception 'Configuração da oficina não encontrada.'; end if;
  v_nome := 'whatsapp_' || p_tipo || '_' || v_filial::text;
  select id into v_id from vault.secrets where name = v_nome;
  if v_id is null then
    perform vault.create_secret(p_valor, v_nome, 'FEAT-CRM: ' || p_tipo);
  else
    perform vault.update_secret(v_id, p_valor);
  end if;
  update public.config_oficina
     set whatsapp_config = coalesce(whatsapp_config, '{}'::jsonb) || jsonb_build_object(p_tipo || '_definida_em', now())
   where filial_id = v_filial;
end $$;
revoke all on function public.whatsapp_definir_segredo(text, text) from public, anon;
grant execute on function public.whatsapp_definir_segredo(text, text) to authenticated;

-- 2) contexto de quem chama a função do servidor (filial e papel), lido com o token do próprio usuário
create or replace function public.whatsapp_contexto_usuario() returns table (filial_id uuid, papel text)
language sql stable security definer set search_path = public as $$
  select c.filial_id, public.get_user_role() from public.config_oficina c
   where c.filial_id = any (public.get_filiais_permitidas()) limit 1
$$;
revoke all on function public.whatsapp_contexto_usuario() from public, anon;
grant execute on function public.whatsapp_contexto_usuario() to authenticated;

-- 3) mensagens: motivo da falha de entrega (status "failed" da Meta) e origem do envio
alter table public.whatsapp_mensagens add column if not exists erro text;
do $$ begin
  alter table public.whatsapp_mensagens add constraint whatsapp_mensagens_erro_chk check (erro is null or length(erro) <= 500);
exception when duplicate_object then null; end $$;

-- 4) campanha → modelo aprovado da Meta (fora da janela de 24 h só modelo aprovado pode ser enviado)
--    { "nome": "revisao_3_meses", "idioma": "pt_BR", "params": ["nome", "veiculo", "dias"] }
alter table public.marketing_regras add column if not exists meta_template jsonb;
do $$ begin
  alter table public.marketing_regras add constraint marketing_regras_meta_template_chk
    check (meta_template is null or (jsonb_typeof(meta_template) = 'object' and pg_column_size(meta_template) <= 2000));
exception when duplicate_object then null; end $$;

-- 5) registrar mensagem: casa o cliente também pelo celular sem o 9 (formato que a Meta às vezes usa)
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
  v_ddi text := public.ddi_da_filial(p_filial);
  v_tel text := public.tel_local(p_telefone, v_ddi);
  -- Brasil: a Meta pode mandar o celular sem o 9 (55 11 9999-8888 → 551199998888); casa com e sem o 9
  v_tel9 text := case when v_ddi = '55' and length(public.tel_local(p_telefone, v_ddi)) = 10 and substr(public.tel_local(p_telefone, v_ddi), 3, 1) in ('6', '7', '8', '9')
                      then left(public.tel_local(p_telefone, v_ddi), 2) || '9' || right(public.tel_local(p_telefone, v_ddi), 8) end;
begin
  if p_direcao not in ('entrada', 'saida') then raise exception 'direção inválida'; end if;
  if exists (select 1 from public.whatsapp_mensagens where filial_id = p_filial and waha_id = p_waha_id) then
    return jsonb_build_object('duplicada', true);
  end if;

  select * into v_contato from public.whatsapp_contatos where filial_id = p_filial and wa_id = p_wa_id for update;
  if not found then
    if v_tel is not null then
      select c.id into v_cliente from public.clientes c
       where public.tel_local(c.telefone, v_ddi) in (v_tel, v_tel9) or public.tel_local(c.telefone2, v_ddi) in (v_tel, v_tel9)
       order by c.created_at desc limit 1;
    end if;
    select * into v_o from public.whatsapp_classificar_origem(p_filial, case when p_direcao = 'entrada' then p_texto end, p_anuncio, v_cliente);
    insert into public.whatsapp_contatos (filial_id, wa_id, telefone, nome_whatsapp, cliente_id, ja_era_cliente,
      primeiro_contato_em, ultimo_contato_em, primeira_mensagem, origem, origem_id, origem_detalhe)
    values (p_filial, p_wa_id,
      case when v_tel is not null and length(v_ddi || v_tel) between 10 and 13 then v_ddi || v_tel end,
      left(p_nome, 120), v_cliente, v_cliente is not null,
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

-- 6) (063b) a função do servidor mescla só os campos que mudou na configuração (não sobrescreve o que a tela salvou ao mesmo tempo)
create or replace function public.whatsapp_config_mesclar(p_filial uuid, p_patch jsonb) returns void
language sql security definer set search_path = public as $$
  update public.config_oficina set whatsapp_config = coalesce(whatsapp_config, '{}'::jsonb) || coalesce(p_patch, '{}'::jsonb)
   where filial_id = p_filial
$$;
revoke all on function public.whatsapp_config_mesclar(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.whatsapp_config_mesclar(uuid, jsonb) to service_role;
