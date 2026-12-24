-- FEAT-MKT-002: acelera "última OS do cliente" (regra de clientes inativos e resultado do retorno)
create index if not exists ordens_servico_cliente_data_idx on public.ordens_servico (cliente_id, data_abertura desc) where status <> 'cancelada';
