-- CFG-LOGO-001 (2026-12-25) — logo único da oficina: a base é o logo das etiquetas (quadrado 1:1 e retangular 3:1,
-- migration 037), que passa a valer em todo o sistema (menu, OS, orçamento, checklist, notas). Aqui só entra o logo
-- OPCIONAL diferente para as notas fiscais; vazio = usa o logo retangular da oficina. Mesmo limite de tamanho (PNG em data URL).
alter table public.config_oficina add column if not exists logo_nota_fiscal text;
alter table public.config_oficina drop constraint if exists config_oficina_logo_nota_fiscal_tam;
alter table public.config_oficina add constraint config_oficina_logo_nota_fiscal_tam
  check (logo_nota_fiscal is null or (length(logo_nota_fiscal) <= 400000 and logo_nota_fiscal like 'data:image/%'));
