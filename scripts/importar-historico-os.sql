-- FEAT-IMPORT-OS-001 — etapa 2: carga do histórico (etapa 1: scripts/importar-historico-os.ts)
-- Origem: tabelas de preparação imp_hist_* ; destino: tabelas do sistema, filial Matriz.
-- Tudo numa transação. Idempotente: reexecutar não duplica (chaves: catálogo por código, cliente por
-- origem+código de origem, veículo por placa, OS por número H-, itens só para OS ainda sem itens).
-- Regras: OS faturadas, sem baixa de estoque, sem contas a receber/caixa, sem timer.
-- Backups prévios: backup_20261210_* (clientes, veiculos, ordens_servico, os_servicos, os_pecas, catalogo_servicos).
begin;

create temp table _filial on commit drop as select '29a2154c-bdeb-4fd3-8bb2-3489ee0e9184'::uuid as id;
create temp table _resultado (etapa text, linhas bigint) on commit drop;

-- 1. Catálogo de serviços (tempo 0 = a definir; preço = mediana praticada)
with ins as (
  insert into public.catalogo_servicos (codigo, nome, categoria, tempo_padrao, valor_venda, ativo, origem, filial_id)
  select c.codigo, c.nome, c.categoria, 0, c.valor_venda, true, 'historico', (select id from _filial)
  from public.imp_hist_catalogo c
  on conflict (codigo) do nothing
  returning 1)
insert into _resultado select 'catalogo_servicos inseridos', count(*) from ins;

-- 2. Clientes
with ins as (
  insert into public.clientes (nome, tipo_pessoa, cpf_cnpj, telefone, telefone2, email, endereco, numero, complemento,
                               bairro, cidade, uf, cep, observacoes, ativo, origem, codigo_origem, filial_id, created_at)
  select c.nome, c.tipo_pessoa, c.cpf_cnpj, c.telefone, c.telefone2, c.email, c.endereco, c.numero, c.complemento,
         c.bairro, c.cidade, c.uf, c.cep, c.observacoes, true, 'historico', c.codigo_origem, (select id from _filial),
         coalesce(c.criado_em, now())
  from public.imp_hist_clientes c
  on conflict (origem, codigo_origem) where codigo_origem is not null do nothing
  returning 1)
insert into _resultado select 'clientes inseridos', count(*) from ins;

-- 3. Veículos (placa que já existe no sistema não é alterada)
with ins as (
  insert into public.veiculos (placa, marca, modelo, combustivel, categoria, motorizacao, quilometragem, cliente_id,
                               is_diesel_leve, ativo, origem, filial_id)
  select v.placa, v.marca, v.modelo, v.combustivel, v.categoria, v.motorizacao, v.quilometragem, cl.id,
         v.is_diesel_leve, true, 'historico', (select id from _filial)
  from public.imp_hist_veiculos v
  left join public.clientes cl on cl.origem = 'historico' and cl.codigo_origem = v.cliente_codigo_origem
  on conflict (placa) do nothing
  returning 1)
insert into _resultado select 'veiculos inseridos', count(*) from ins;

-- 4. Ordens de serviço (faturadas; data de faturamento = fechamento no sistema antigo)
with ins as (
  insert into public.ordens_servico (numero, cliente_id, veiculo_id, status, data_abertura, data_conclusao, data_faturamento,
      total_mao_obra, total_pecas, desconto, total_geral, tempo_total_estimado, tempo_total_real, km_entrada,
      observacoes, origem, numero_origem, tipo_atendimento, total_origem, conferir_importacao, obs_importacao,
      filial_id, created_at, updated_at)
  select o.numero, cl.id, ve.id, 'faturada', o.data_abertura, o.data_conclusao, o.data_conclusao,
         o.total_mao_obra, o.total_pecas, o.desconto, o.total_geral, 0, 0, o.km_entrada,
         o.observacoes, 'historico', o.numero_origem, o.tipo_atendimento, o.total_origem, o.conferir, o.obs_importacao,
         (select id from _filial), coalesce(o.data_abertura, now()), coalesce(o.data_conclusao, o.data_abertura, now())
  from public.imp_hist_os o
  left join public.clientes cl on cl.origem = 'historico' and cl.codigo_origem = o.cliente_codigo_origem
  left join public.veiculos ve on ve.placa = o.placa
  on conflict (numero) do nothing
  returning 1)
insert into _resultado select 'ordens_servico inseridas', count(*) from ins;

-- OS do histórico que ainda não têm itens importados
create temp table _os_sem_itens on commit drop as
  select os.id, os.numero_origem, os.data_abertura
  from public.ordens_servico os
  where os.origem = 'historico'
    and not exists (select 1 from public.os_servicos s where s.os_id = os.id and s.codigo_origem is not null)
    and not exists (select 1 from public.os_pecas p where p.os_id = os.id and p.codigo_origem is not null);

-- 5. Serviços das OS (concluídos, ligados ao catálogo)
with ins as (
  insert into public.os_servicos (os_id, servico_id, nome_servico, tempo_estimado, tempo_real, valor_unitario, quantidade,
      subtotal, fator_complexidade, status, tempo_acumulado_segundos, ordem, valor_custo, codigo_origem, filial_id, created_at)
  select x.id, cs.id, i.descricao, 0, 0, i.valor_unitario, i.quantidade, i.subtotal, 1, 'concluido', 0, i.ordem,
         i.valor_custo, i.codigo, (select id from _filial), coalesce(x.data_abertura, now())
  from public.imp_hist_itens i
  join _os_sem_itens x on x.numero_origem = i.numero_origem
  left join public.catalogo_servicos cs on cs.codigo = i.codigo
  where i.tipo = 'servico'
  returning 1)
insert into _resultado select 'os_servicos inseridos', count(*) from ins;

-- 6. Peças das OS (ligadas ao estoque quando o código existe; 48000 e fora do estoque = avulsas). Sem baixa de estoque.
with ins as (
  insert into public.os_pecas (os_id, peca_id, nome_peca, quantidade, valor_unitario, valor_custo, subtotal, avulso,
      codigo_origem, filial_id, created_at)
  select x.id, pc.id, i.descricao, i.quantidade, i.valor_unitario, coalesce(i.valor_custo, 0), i.subtotal, pc.id is null,
         i.codigo, (select id from _filial), coalesce(x.data_abertura, now())
  from public.imp_hist_itens i
  join _os_sem_itens x on x.numero_origem = i.numero_origem
  left join public.pecas pc on pc.codigo = i.codigo and i.codigo <> '48000'
  where i.tipo = 'peca'
  returning 1)
insert into _resultado select 'os_pecas inseridas', count(*) from ins;

select * from _resultado;
commit;
