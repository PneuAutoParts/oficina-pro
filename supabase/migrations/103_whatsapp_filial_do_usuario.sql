-- SEC-002 (achado funcional), 2026-12-26: em empresa com várias filiais, gravar/ler a configuração do WhatsApp
-- pegava "uma filial qualquer" (limit 1 sem ordem). Agora prefere a filial do próprio usuário (get_user_filial);
-- se ela não tiver configuração, cai na primeira permitida, como antes. Empresa com 1 filial: resultado idêntico.
set lock_timeout = '5s';

do $$
declare d text; antes text;
begin
  -- whatsapp_definir_segredo
  d := pg_get_functiondef('public.whatsapp_definir_segredo(text,text)'::regprocedure); antes := d;
  d := replace(d,
    'where c.filial_id = any (public.get_filiais_permitidas()) limit 1;',
    'where c.filial_id = any (public.get_filiais_permitidas()) order by (c.filial_id = public.get_user_filial()) desc nulls last, c.filial_id limit 1;');
  if d = antes then raise exception 'whatsapp_definir_segredo: trecho não encontrado'; end if;
  execute d;

  -- whatsapp_contexto_usuario (a tela e as funções do servidor usam para saber a filial)
  d := pg_get_functiondef('public.whatsapp_contexto_usuario()'::regprocedure); antes := d;
  d := replace(d,
    'where c.filial_id = any (public.get_filiais_permitidas()) limit 1',
    'where c.filial_id = any (public.get_filiais_permitidas()) order by (c.filial_id = public.get_user_filial()) desc nulls last, c.filial_id limit 1');
  if d = antes then raise exception 'whatsapp_contexto_usuario: trecho não encontrado'; end if;
  execute d;
end $$;
