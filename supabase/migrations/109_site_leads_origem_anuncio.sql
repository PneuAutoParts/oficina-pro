-- SITE-004 (2026-12-27) — de qual anúncio veio cada contato do site: UTM (Google Ads, Meta etc.), id do clique,
-- página em que a pessoa chegou e site de onde veio. Só ACRESCENTA colunas; a função ganha um parâmetro opcional
-- (p_utm, padrão nulo), então o site antigo continua funcionando. A leitura segue só para o administrador da plataforma.
alter table public.site_leads
  add column if not exists utm_source text check (utm_source is null or length(utm_source) <= 100),
  add column if not exists utm_medium text check (utm_medium is null or length(utm_medium) <= 100),
  add column if not exists utm_campaign text check (utm_campaign is null or length(utm_campaign) <= 150),
  add column if not exists utm_term text check (utm_term is null or length(utm_term) <= 150),
  add column if not exists utm_content text check (utm_content is null or length(utm_content) <= 150),
  add column if not exists clique text check (clique is null or length(clique) <= 30),
  add column if not exists pagina_entrada text check (pagina_entrada is null or length(pagina_entrada) <= 200),
  add column if not exists veio_de text check (veio_de is null or length(veio_de) <= 120);

drop function if exists public.site_lead_registrar(text, text, text, text, text, text, text, text);
create or replace function public.site_lead_registrar(p_nome text, p_oficina text, p_telefone text, p_email text, p_cidade text, p_mensagem text, p_origem text, p_site text default null, p_utm jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_tel text := nullif(regexp_replace(coalesce(p_telefone, ''), '[^0-9+() -]', '', 'g'), ''); v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_u jsonb := case when jsonb_typeof(p_utm) = 'object' then p_utm else '{}'::jsonb end;
begin
  -- campo escondido do formulário: robô preenche, pessoa não vê
  if coalesce(p_site, '') <> '' then return jsonb_build_object('ok', true); end if;
  if length(trim(coalesce(p_nome, ''))) < 2 then raise exception 'Informe seu nome.'; end if;
  if v_tel is null and v_email is null then raise exception 'Informe um telefone ou e-mail para contato.'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido.'; end if;
  if v_tel is not null and length(regexp_replace(v_tel, '\D', '', 'g')) < 10 then raise exception 'Telefone inválido (com DDD).'; end if;
  -- limite simples contra repetição
  if (select count(*) from public.site_leads where created_at > now() - interval '1 hour'
        and ((v_tel is not null and telefone = v_tel) or (v_email is not null and email = v_email))) >= 3 then
    return jsonb_build_object('ok', true);
  end if;
  insert into public.site_leads (nome, oficina, telefone, email, cidade, mensagem, origem,
                                 utm_source, utm_medium, utm_campaign, utm_term, utm_content, clique, pagina_entrada, veio_de)
  values (left(trim(p_nome), 120), nullif(left(trim(coalesce(p_oficina, '')), 120), ''), left(v_tel, 30), left(v_email, 160),
          nullif(left(trim(coalesce(p_cidade, '')), 80), ''), nullif(left(trim(coalesce(p_mensagem, '')), 1000), ''), left(coalesce(p_origem, 'site'), 60),
          nullif(left(trim(v_u->>'utm_source'), 100), ''), nullif(left(trim(v_u->>'utm_medium'), 100), ''), nullif(left(trim(v_u->>'utm_campaign'), 150), ''),
          nullif(left(trim(v_u->>'utm_term'), 150), ''), nullif(left(trim(v_u->>'utm_content'), 150), ''),
          case when v_u->>'clique' in ('google', 'meta', 'microsoft', 'tiktok') then v_u->>'clique' end,
          nullif(left(trim(v_u->>'pagina'), 200), ''), nullif(left(trim(v_u->>'veio_de'), 120), ''));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.site_lead_registrar(text, text, text, text, text, text, text, text, jsonb) from public;
grant execute on function public.site_lead_registrar(text, text, text, text, text, text, text, text, jsonb) to anon, authenticated;
