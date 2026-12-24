-- FEAT-CRM-001 · correção da 048: o Supabase concede ALL nas tabelas novas a anon/authenticated (privilégios padrão),
-- o que anulava o UPDATE por coluna em whatsapp_contatos (atendente conseguia mudar contadores). Aqui fica só o necessário.
revoke all on public.whatsapp_contatos, public.whatsapp_mensagens, public.whatsapp_origens from anon;
revoke insert, update, delete, truncate, references, trigger on public.whatsapp_contatos from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.whatsapp_mensagens from authenticated;
revoke delete, truncate, references, trigger on public.whatsapp_origens from authenticated;
grant select on public.whatsapp_contatos, public.whatsapp_mensagens, public.whatsapp_origens to authenticated;
grant insert, update on public.whatsapp_origens to authenticated;
grant update (origem, origem_id, origem_detalhe, origem_por, cliente_id, nao_lidas, updated_at) on public.whatsapp_contatos to authenticated;
