-- PRECO-001 (2026-12-25) — preço sugerido pelo custo da oficina: tempo × valor da hora × complexidade × tipo de veículo.
-- Aprovado pelo dono. Cada oficina escolhe como o PREÇO FIXO do catálogo convive com o tipo de veículo:
--   'todos' (padrão, como era): o preço fixo vale igual para qualquer veículo;
--   'carro': o preço fixo é o do carro e os outros tipos recebem o ajuste do tipo por cima.
-- Só configuração nova: nada muda nos preços até a oficina mexer. OS e orçamentos gravados não mudam.
alter table public.config_oficina add column if not exists fatores_complexidade jsonb;
alter table public.config_oficina add column if not exists modo_preco_fixo text not null default 'todos';
alter table public.config_oficina drop constraint if exists config_oficina_modo_preco_fixo_check;
alter table public.config_oficina add constraint config_oficina_modo_preco_fixo_check check (modo_preco_fixo in ('todos', 'carro'));
update public.config_oficina set fatores_complexidade = '{"basico": 1, "intermediario": 1.15, "avancado": 1.3, "especializado": 1.5}'::jsonb
where fatores_complexidade is null;
