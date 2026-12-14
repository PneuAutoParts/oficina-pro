-- Índices opcionais para acelerar a busca da Consulta de OS (somente índices; nenhum dado é alterado).
-- Executar no banco próprio (SQL editor). Seguro rodar mais de uma vez.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS idx_veiculos_placa_norm_trgm ON public.veiculos USING gin ((regexp_replace(upper(placa), '[^A-Z0-9]', '', 'g')) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_veiculos_placa_trgm  ON public.veiculos USING gin (placa gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_veiculos_modelo_trgm ON public.veiculos USING gin (modelo gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_os_servicos_nome_trgm ON public.os_servicos USING gin (nome_servico gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_os_pecas_nome_trgm    ON public.os_pecas USING gin (nome_peca gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_pecas_codigo_trgm     ON public.pecas USING gin (codigo gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_clientes_nome_trgm    ON public.clientes USING gin (nome gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_os_numero_trgm        ON public.ordens_servico USING gin (numero gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_os_data_abertura      ON public.ordens_servico (data_abertura DESC);
CREATE INDEX IF NOT EXISTS idx_os_data_conclusao     ON public.ordens_servico (data_conclusao);
CREATE INDEX IF NOT EXISTS idx_os_servicos_os_id     ON public.os_servicos (os_id);
CREATE INDEX IF NOT EXISTS idx_os_pecas_os_id        ON public.os_pecas (os_id);
