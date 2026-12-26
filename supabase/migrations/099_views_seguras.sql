-- SEC-001 (2026-12-26, P0) — views abertas sem login. Aprovado pelo dono. Não apaga dados.
-- Antes: os_completa, alertas_vencimento e posicao_financeira pertenciam ao postgres, sem security_invoker e com
-- leitura (e escrita) liberada para anon e authenticated → ignoravam o RLS das tabelas (sem login: 5.985 OS das 2 empresas;
-- logado: via os dados da outra empresa). Vieram da base inicial (migration 005, 12/08/2026). Nenhuma tela usa essas views.
-- Depois: a view respeita o RLS de quem consulta; sem login não lê; logado só lê (sem gravar).
alter view public.os_completa set (security_invoker = true);
alter view public.alertas_vencimento set (security_invoker = true);
alter view public.posicao_financeira set (security_invoker = true);
revoke all on public.os_completa, public.alertas_vencimento, public.posicao_financeira from anon;
revoke insert, update, delete, truncate, references, trigger on public.os_completa, public.alertas_vencimento, public.posicao_financeira from authenticated;

-- backups da 091 (VEI-TIPO-001): o schema arquivo não é exposto; RLS ligado como proteção extra (sem política = ninguém pela API)
alter table arquivo.veiculos_tipo_backup_091 enable row level security;
alter table arquivo.servicos_fator_backup_091 enable row level security;
alter table arquivo.config_fator_backup_091 enable row level security;

-- Para desfazer (NÃO recomendado, volta a expor os dados):
--   alter view public.<view> reset (security_invoker); grant all on public.<view> to anon, authenticated;
--   alter table arquivo.<tabela> disable row level security;
