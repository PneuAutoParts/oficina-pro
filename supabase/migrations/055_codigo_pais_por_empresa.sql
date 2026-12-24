-- Regra do dono (2026-12-24): configuração por empresa — código do país (DDI) configurável, Brasil (+55) pré-configurado.
-- Aditiva: 1 coluna anulável (nulo = 55); funções novas; whatsapp_registrar_mensagem passa a usar o DDI da empresa.

alter table public.config_oficina add column if not exists ddi_padrao text;
do $$ begin
  alter table public.config_oficina add constraint config_oficina_ddi_chk check (ddi_padrao is null or ddi_padrao ~ '^[1-9][0-9]{0,2}$');
exception when duplicate_object then null; end $$;

create or replace function public.ddi_da_filial(p_filial uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select c.ddi_padrao from public.config_oficina c where c.filial_id = p_filial and c.ddi_padrao is not null limit 1), '55')
$$;
grant execute on function public.ddi_da_filial(uuid) to authenticated;

-- número nacional (sem o código do país) para casar telefones; Brasil mantém a regra de 10/11 dígitos (DDD + número)
create or replace function public.tel_local(p text, p_ddi text) returns text
language sql immutable parallel safe set search_path = public as $$
  select case
    when coalesce(p_ddi, '55') = '55' then public.tel_br(p)
    when d is null or length(d) < 6 then null
    when left(d, length(p_ddi)) = p_ddi and length(d) - length(p_ddi) >= 6 then substr(d, length(p_ddi) + 1)
    when length(d) between 6 and 12 then d
    else null end
  from (select nullif(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '') d) x
$$;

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
begin
  if p_direcao not in ('entrada', 'saida') then raise exception 'direção inválida'; end if;
  if exists (select 1 from public.whatsapp_mensagens where filial_id = p_filial and waha_id = p_waha_id) then
    return jsonb_build_object('duplicada', true);
  end if;

  select * into v_contato from public.whatsapp_contatos where filial_id = p_filial and wa_id = p_wa_id for update;
  if not found then
    if v_tel is not null then
      select c.id into v_cliente from public.clientes c
       where public.tel_local(c.telefone, v_ddi) = v_tel or public.tel_local(c.telefone2, v_ddi) = v_tel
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
