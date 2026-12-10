-- FEAT-BUSCA-001 — etapa 2 da importação do estoque (etapa 1: scripts/importar-estoque.ts)
-- Origem: public.importacao_estoque_20261210 (2.712 linhas da aba ESTOQUE OFICINA INTELIGENTE).
-- Destino: public.pecas, filial Matriz 29a2154c-bdeb-4fd3-8bb2-3489ee0e9184 (única filial ativa).
-- Backup prévio: public.pecas_backup_20261210 (12 linhas).
-- Idempotente: upsert por código; só atualiza peça da MESMA filial e só se algo mudou.

-- ── A) DRY-RUN: o que aconteceria (não grava nada) ─────────────────────────────
with alvo as (select '29a2154c-bdeb-4fd3-8bb2-3489ee0e9184'::uuid as filial),
cmp as (
  select s.*, p.id as peca_id, p.filial_id as peca_filial,
         (p.nome, p.categoria, p.unidade, p.quantidade_estoque, p.quantidade_minima, p.valor_venda,
          p.valor_custo, p.aplicacoes, p.codigo_barras, p.ncm, p.localizacao, p.referencia_fabricante,
          p.codigo_importacao, p.fornecedor, p.codigo_similaridade)
         is distinct from
         (s.nome, s.categoria, s.unidade, s.quantidade_estoque, s.quantidade_minima, s.valor_venda,
          s.valor_custo, s.aplicacoes, s.codigo_barras, s.ncm, s.localizacao, s.referencia_fabricante,
          s.codigo_importacao, s.fornecedor, s.codigo_similaridade) as mudou
  from public.importacao_estoque_20261210 s
  left join public.pecas p on p.codigo = s.codigo
)
select
  count(*) filter (where peca_id is null)                                             as inserir,
  count(*) filter (where peca_id is not null and peca_filial = (select filial from alvo) and mudou)     as atualizar,
  count(*) filter (where peca_id is not null and peca_filial = (select filial from alvo) and not mudou) as pular_sem_mudanca,
  count(*) filter (where peca_id is not null and peca_filial is distinct from (select filial from alvo)) as pular_outra_filial,
  count(*)                                                                             as total_preparacao
from cmp;

-- ── B) EXECUÇÃO REAL (rodar só depois de conferir o dry-run) ───────────────────
-- with alvo as (select '29a2154c-bdeb-4fd3-8bb2-3489ee0e9184'::uuid as filial),
-- res as (
--   insert into public.pecas as p (codigo, nome, categoria, unidade, quantidade_estoque, quantidade_minima,
--     valor_venda, valor_custo, aplicacoes, codigo_barras, ncm, localizacao, referencia_fabricante,
--     codigo_importacao, fornecedor, codigo_similaridade, ativo, filial_id)
--   select s.codigo, s.nome, s.categoria, s.unidade, s.quantidade_estoque, s.quantidade_minima,
--     s.valor_venda, s.valor_custo, s.aplicacoes, s.codigo_barras, s.ncm, s.localizacao, s.referencia_fabricante,
--     s.codigo_importacao, s.fornecedor, s.codigo_similaridade, true, (select filial from alvo)
--   from public.importacao_estoque_20261210 s
--   on conflict (codigo) do update set
--     nome = excluded.nome, categoria = excluded.categoria, unidade = excluded.unidade,
--     quantidade_estoque = excluded.quantidade_estoque, quantidade_minima = excluded.quantidade_minima,
--     valor_venda = excluded.valor_venda, valor_custo = excluded.valor_custo, aplicacoes = excluded.aplicacoes,
--     codigo_barras = excluded.codigo_barras, ncm = excluded.ncm, localizacao = excluded.localizacao,
--     referencia_fabricante = excluded.referencia_fabricante, codigo_importacao = excluded.codigo_importacao,
--     fornecedor = excluded.fornecedor, codigo_similaridade = excluded.codigo_similaridade, updated_at = now()
--   where p.filial_id = excluded.filial_id
--     and (p.nome, p.categoria, p.unidade, p.quantidade_estoque, p.quantidade_minima, p.valor_venda, p.valor_custo,
--          p.aplicacoes, p.codigo_barras, p.ncm, p.localizacao, p.referencia_fabricante, p.codigo_importacao,
--          p.fornecedor, p.codigo_similaridade)
--         is distinct from
--         (excluded.nome, excluded.categoria, excluded.unidade, excluded.quantidade_estoque, excluded.quantidade_minima,
--          excluded.valor_venda, excluded.valor_custo, excluded.aplicacoes, excluded.codigo_barras, excluded.ncm,
--          excluded.localizacao, excluded.referencia_fabricante, excluded.codigo_importacao, excluded.fornecedor,
--          excluded.codigo_similaridade)
--   returning (xmax = 0) as inserida
-- )
-- select count(*) filter (where inserida) as inseridas,
--        count(*) filter (where not inserida) as atualizadas,
--        (select count(*) from public.importacao_estoque_20261210) - count(*) as puladas
-- from res;
