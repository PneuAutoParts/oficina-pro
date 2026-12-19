-- 036_etiqueta_padroes — FEAT-IMP-002 (etiquetas), regra do dono 2026-12-18.
-- ATENÇÃO: as colunas etiqueta_modelo_* ficaram SEM USO — o dono esclareceu que quadrado/retângulo é do logo
-- (ver 037). Mantidas porque as migrations são só aditivas. etiqueta_nome_empresa continua em uso.
-- só dois formatos padronizados (quadrada e retangular); o operador escolhe o formato, o gestor define qual
-- modelo Pimaco oficial é o padrão de cada formato. Nome da empresa para a etiqueta (o logo usa config_oficina.logo_url).
alter table public.config_oficina
  add column if not exists etiqueta_modelo_quadrado text default '8096',
  add column if not exists etiqueta_modelo_retangular text default 'A4256',
  add column if not exists etiqueta_nome_empresa text;

comment on column public.config_oficina.etiqueta_modelo_quadrado is 'FEAT-IMP-002: modelo Pimaco padrão do formato quadrado (id de src/lib/pimacoModelos.ts).';
comment on column public.config_oficina.etiqueta_modelo_retangular is 'FEAT-IMP-002: modelo Pimaco padrão do formato retangular (id de src/lib/pimacoModelos.ts).';
comment on column public.config_oficina.etiqueta_nome_empresa is 'FEAT-IMP-002: nome impresso nas etiquetas (vazio = nome_oficina).';
comment on column public.config_oficina.logo_url is 'Logo da oficina (URL ou imagem embutida data:image/png;base64, reduzida no navegador). Usado no orçamento e nas etiquetas.';

-- logo embutido no banco: limita o tamanho (imagem já reduzida no navegador fica bem abaixo disso)
alter table public.config_oficina drop constraint if exists config_oficina_logo_tamanho;
alter table public.config_oficina add constraint config_oficina_logo_tamanho check (logo_url is null or length(logo_url) <= 400000);
