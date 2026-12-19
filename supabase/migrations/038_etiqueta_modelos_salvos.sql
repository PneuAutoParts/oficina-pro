-- 038_etiqueta_modelos_salvos — FEAT-IMP-002 (pedido do dono 2026-12-19): salvar modelos de etiqueta personalizados.
-- Lista de modelos (mesmo formato do ModeloEtiqueta do front, medidas em mm) guardada na configuração da oficina:
-- todos os perfis com acesso à tela usam; só a gestão grava (RLS config_update já existente).
-- Aditiva e anulável. Limite: até 50 modelos e 100 kB.
alter table public.config_oficina
  add column if not exists etiqueta_modelos_salvos jsonb default '[]'::jsonb;
alter table public.config_oficina drop constraint if exists config_oficina_etiqueta_modelos_salvos;
alter table public.config_oficina add constraint config_oficina_etiqueta_modelos_salvos check (
  etiqueta_modelos_salvos is null
  or (jsonb_typeof(etiqueta_modelos_salvos) = 'array'
      and jsonb_array_length(etiqueta_modelos_salvos) <= 50
      and pg_column_size(etiqueta_modelos_salvos) <= 100000)
);
comment on column public.config_oficina.etiqueta_modelos_salvos is
  'FEAT-IMP-002: modelos de etiqueta personalizados salvos pela gestão (array de {id,nome,folha,folhaLargura,folhaAltura,largura,altura,colunas,linhas,margemSuperior,margemEsquerda,passoHorizontal,passoVertical}, mm).';
