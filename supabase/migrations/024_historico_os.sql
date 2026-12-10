-- 024_historico_os — FEAT-IMPORT-OS-001: estrutura para o histórico de OS (planilha 01/05/2025–17/11/2026)
-- Decisões do dono (2026-12-10): OS antigas = faturadas, sem baixar estoque nem gerar financeiro;
-- número original com prefixo H-; telefone opcional; combustível/categoria/motorização do veículo
-- vêm da planilha quando houver (o resto virá da API de placa); 48000 = produtos diversos e
-- 1 = peças avulsas; montar o catálogo de serviços; OS com divergência entram marcadas para conferir.
-- Só acrescenta colunas/valores ou afrouxa restrições; nada é apagado.

-- Clientes
alter table public.clientes alter column telefone drop not null;
alter table public.clientes
  add column if not exists origem text,
  add column if not exists codigo_origem text;
create unique index if not exists clientes_origem_codigo_uniq
  on public.clientes (origem, codigo_origem) where codigo_origem is not null;

-- Veículos: dados que a planilha não tem completos ficam vazios até a busca de placa
alter table public.veiculos
  alter column combustivel drop not null,
  alter column categoria drop not null,
  alter column marca drop not null,
  alter column modelo drop not null;
alter table public.veiculos
  add column if not exists motorizacao text,
  add column if not exists origem text;
alter table public.veiculos drop constraint if exists veiculos_categoria_check;
alter table public.veiculos add constraint veiculos_categoria_check check (categoria = any (array[
  'passeio','furgao','van','caminhonete','suv','caminhao','onibus','outros',
  'caminhao_leve','picape','utilitario','moto','micro_onibus']));

-- Ordens de serviço
alter table public.ordens_servico
  add column if not exists origem text,
  add column if not exists numero_origem text,
  add column if not exists tipo_atendimento text,
  add column if not exists total_origem numeric(12,2),
  add column if not exists conferir_importacao boolean not null default false,
  add column if not exists obs_importacao text;
create unique index if not exists ordens_servico_origem_numero_uniq
  on public.ordens_servico (origem, numero_origem) where numero_origem is not null;
comment on column public.ordens_servico.total_origem is 'Venda total da OS no sistema antigo (HISTORICO DE VEICULOS).';
comment on column public.ordens_servico.conferir_importacao is 'true = OS importada com divergência; motivo em obs_importacao.';

-- Itens: quantidade fracionada (ex.: 21,09) e custo/código de origem
alter table public.os_servicos alter column quantidade type numeric(12,3);
alter table public.os_pecas alter column quantidade type numeric(12,3);
alter table public.os_servicos
  add column if not exists valor_custo numeric(12,2),
  add column if not exists codigo_origem text;
alter table public.os_pecas
  add column if not exists codigo_origem text;

-- Catálogo de serviços: tempo 0 = "a definir" (a planilha não tem tempo padrão)
alter table public.catalogo_servicos drop constraint if exists catalogo_servicos_tempo_padrao_check;
alter table public.catalogo_servicos add constraint catalogo_servicos_tempo_padrao_check check (tempo_padrao >= 0);
alter table public.catalogo_servicos add column if not exists origem text;
