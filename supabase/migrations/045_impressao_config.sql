-- 045_impressao_config — FEAT-IMP-003 (2026-12-20): impressão personalizada da OS (e, opcionalmente, do orçamento).
-- Configuração única da oficina em jsonb (cabeçalho, campos do cliente/veículo/OS, itens, observações, rodapé).
-- Nulo = modelo padrão do sistema. Aditiva e anulável. Grava quem já pode alterar config_oficina (RLS config_update).
alter table public.config_oficina add column if not exists impressao_config jsonb;
alter table public.config_oficina drop constraint if exists config_oficina_impressao_config;
alter table public.config_oficina add constraint config_oficina_impressao_config check (
  impressao_config is null or (jsonb_typeof(impressao_config) = 'object' and pg_column_size(impressao_config) <= 20000)
);
comment on column public.config_oficina.impressao_config is
  'FEAT-IMP-003: personalização da impressão da OS/orçamento (ver src/lib/impressao.ts). Nulo = padrão.';
