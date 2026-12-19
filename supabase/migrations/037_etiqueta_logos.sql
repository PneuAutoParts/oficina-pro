-- 037_etiqueta_logos — FEAT-IMP-002, regra do dono (2026-12-18, revista):
-- o "quadrado / retângulo padronizado" vale para o LOGO, não para a etiqueta (os modelos Pimaco seguem livres).
-- Dois logos guardados já encaixados na proporção (quadrado 1:1 até 400×400 px; retangular 3:1 até 900×300 px),
-- em PNG embutido (data:image/png;base64), reduzidos no navegador.
alter table public.config_oficina
  add column if not exists etiqueta_logo_quadrado text,
  add column if not exists etiqueta_logo_retangular text;
alter table public.config_oficina drop constraint if exists config_oficina_logos_etiqueta;
alter table public.config_oficina add constraint config_oficina_logos_etiqueta check (
  (etiqueta_logo_quadrado is null or (etiqueta_logo_quadrado like 'data:image/png;base64,%' and length(etiqueta_logo_quadrado) <= 400000))
  and (etiqueta_logo_retangular is null or (etiqueta_logo_retangular like 'data:image/png;base64,%' and length(etiqueta_logo_retangular) <= 400000))
);
comment on column public.config_oficina.etiqueta_logo_quadrado is 'FEAT-IMP-002: logo quadrado (1:1, até 400×400 px) para etiquetas.';
comment on column public.config_oficina.etiqueta_logo_retangular is 'FEAT-IMP-002: logo retangular (3:1, até 900×300 px) para etiquetas.';
comment on column public.config_oficina.etiqueta_modelo_quadrado is 'SEM USO (decisão revista em 2026-12-18: o formato padronizado é do logo, não da etiqueta).';
comment on column public.config_oficina.etiqueta_modelo_retangular is 'SEM USO (decisão revista em 2026-12-18: o formato padronizado é do logo, não da etiqueta).';
