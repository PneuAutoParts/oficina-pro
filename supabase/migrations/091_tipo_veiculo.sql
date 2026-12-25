-- VEI-TIPO-001 (2026-12-25) — "Diesel leve / linha leve" → 5 tipos de veículo simples + ajuste de preço por tipo.
-- Aprovado pelo dono. Tipos: carro · picape (picape e utilitário) · van (van e furgão) · caminhao (caminhão e ônibus) · moto.
-- * veiculos.tipo_veiculo: coluna CALCULADA a partir da categoria detalhada que já existe (13 valores) → nunca fica
--   inconsistente. Categoria vazia → tipo vazio ("não informado", preço sem ajuste).
-- * Categoria vazia é preenchida pelo MODELO quando ele é conhecido (Sprinter → van, Hilux → picape, Daily → caminhão leve...).
-- * Preço: config_oficina.fatores_tipo (por oficina) e catalogo_servicos.fatores_tipo (ajuste próprio do serviço, opcional).
--   Valores iniciais preservam o preço que era cobrado: van e caminhão = fator mais usado nos serviços da filial (1,25);
--   serviços com fator diferente guardam esse valor para van e caminhão. Carro, picape e moto = 1,00.
-- * is_diesel_leve fica só por compatibilidade (passa a valer "combustível diesel"); as telas usam o tipo.
-- * OS e orçamentos já gravados NÃO mudam de valor (o preço fica gravado no item).

-- backup antes de mexer nos dados
create table if not exists arquivo.veiculos_tipo_backup_091 as
  select id, filial_id, categoria, combustivel, is_diesel_leve, now() as copiado_em from public.veiculos;
create table if not exists arquivo.servicos_fator_backup_091 as
  select id, filial_id, fator_diesel_leve, now() as copiado_em from public.catalogo_servicos;
create table if not exists arquivo.config_fator_backup_091 as
  select filial_id, fator_diesel_leve, fator_linha_leve, fator_injecao_diesel, now() as copiado_em from public.config_oficina;

-- 1) tipo a partir da categoria
create or replace function public.tipo_da_categoria(p text) returns text language sql immutable as $$
  select case p
    when 'passeio' then 'carro' when 'suv' then 'carro'
    when 'picape' then 'picape' when 'caminhonete' then 'picape' when 'utilitario' then 'picape'
    when 'van' then 'van' when 'furgao' then 'van'
    when 'caminhao_leve' then 'caminhao' when 'caminhao' then 'caminhao' when 'micro_onibus' then 'caminhao' when 'onibus' then 'caminhao'
    when 'moto' then 'moto' else null end
$$;
alter table public.veiculos add column if not exists tipo_veiculo text generated always as (public.tipo_da_categoria(categoria)) stored;
create index if not exists veiculos_tipo_idx on public.veiculos (filial_id, tipo_veiculo);

-- 2) categoria pelo modelo (quando vier vazia)
create or replace function public.categoria_pelo_modelo(p_modelo text, p_marca text default null) returns text language sql immutable as $$
  with m as (select ' ' || lower(coalesce(p_marca, '') || ' ' || coalesce(p_modelo, '')) || ' ' as t)
  select case
    when t ~ '(sprinter|master|ducato|jumper|boxer|transit|trafic|expert|vito|scudo|jumpy|kombi|furgao|furgão)' then 'van'
    when t ~ '(fiorino|kangoo|doblo|doblò|partner|berlingo)' then 'furgao'
    when t ~ '( hr |bongo|delivery|accelo|daily|cargo|atego|constellation|worker| vm |tector|actros|axor|scania|volvo fh|caminh)' then 'caminhao_leve'
    when t ~ '(onibus|ônibus|micro)' then 'micro_onibus'
    when t ~ '(l200|hilux|ranger|s10|s-10|amarok|triton|frontier|toro|strada|saveiro|montana|oroch|maverick|rampage|d-max|dmax| ram |navara)' then 'picape'
    when t ~ '(pajero|sw4|everest|mux|mu-x|land cruiser|trailblazer|compass|renegade|creta|tucson|sportage|ecosport|duster|tracker|kicks|hr-v|hrv|t-cross|nivus|tiggo)' then 'suv'
    when t ~ '( cg |biz|fazer|titan|bros|xre|factor|pop 110|cb |nmax|pcx|lander|crosser|neo )' then 'moto'
    else null end
  from m
$$;
create or replace function public.veiculo_categoria_auto() returns trigger language plpgsql as $$
begin
  if new.categoria is null and (new.modelo is not null or new.marca is not null) then
    new.categoria := public.categoria_pelo_modelo(new.modelo, new.marca);
  end if;
  new.is_diesel_leve := coalesce(new.combustivel = 'diesel', false); -- compatibilidade: agora quer dizer "diesel"
  return new;
end $$;
drop trigger if exists veiculo_categoria_auto on public.veiculos;
create trigger veiculo_categoria_auto before insert or update of categoria, modelo, marca, combustivel on public.veiculos
  for each row execute function public.veiculo_categoria_auto();

-- preenche categorias vazias dos veículos já cadastrados (dispara o gatilho)
update public.veiculos set categoria = public.categoria_pelo_modelo(modelo, marca) where categoria is null and public.categoria_pelo_modelo(modelo, marca) is not null;
update public.veiculos set is_diesel_leve = coalesce(combustivel = 'diesel', false) where is_diesel_leve is distinct from coalesce(combustivel = 'diesel', false);

-- 3) ajuste de preço por tipo
alter table public.config_oficina add column if not exists fatores_tipo jsonb;
alter table public.catalogo_servicos add column if not exists fatores_tipo jsonb;
with moda as (
  select filial_id, fator_diesel_leve as f, row_number() over (partition by filial_id order by count(*) desc) r
  from public.catalogo_servicos where fator_diesel_leve is not null group by filial_id, fator_diesel_leve
)
update public.config_oficina c set fatores_tipo = jsonb_build_object('carro', 1, 'picape', 1, 'moto', 1,
    'van', coalesce((select f from moda where moda.filial_id = c.filial_id and r = 1), 1.25),
    'caminhao', coalesce((select f from moda where moda.filial_id = c.filial_id and r = 1), 1.25))
where c.fatores_tipo is null;
update public.catalogo_servicos s set fatores_tipo = jsonb_build_object('van', s.fator_diesel_leve, 'caminhao', s.fator_diesel_leve)
from public.config_oficina c
where c.filial_id = s.filial_id and s.fatores_tipo is null and s.fator_diesel_leve is not null
  and s.fator_diesel_leve <> (c.fatores_tipo->>'van')::numeric;

-- 4) relatórios: faturamento por tipo de veículo
create or replace function public.get_grafico_tipo_veiculo(p_inicio date default date_trunc('month', current_date)::date, p_fim date default current_date)
returns table(tipo text, qtd integer, valor numeric, cor text) language sql stable as $$
  select case v.tipo_veiculo when 'carro' then 'Carro' when 'picape' then 'Picape e utilitário' when 'van' then 'Van e furgão'
           when 'caminhao' then 'Caminhão e ônibus' when 'moto' then 'Moto' else 'Não informado' end,
         count(os.id)::int, coalesce(sum(os.total_geral), 0),
         case v.tipo_veiculo when 'carro' then '#10b981' when 'picape' then '#3b82f6' when 'van' then '#f59e0b' when 'caminhao' then '#ef4444' when 'moto' then '#a855f7' else '#64748b' end
  from public.ordens_servico os join public.veiculos v on v.id = os.veiculo_id
  where os.data_abertura::date between p_inicio and p_fim and os.status <> 'cancelada'
  group by v.tipo_veiculo
$$;

-- relatório de OS: filtro pelo tipo (aceita os valores novos; 'diesel'/'leve' antigos continuam funcionando)
do $$
declare v text := pg_get_functiondef('public.relatorio_os_totais'::regproc);
begin
  assert position('or (p_tipo_veiculo = ''leve'' and not coalesce(v.is_diesel_leve, false)))' in v) > 0, 'trecho não encontrado';
  execute replace(v, 'or (p_tipo_veiculo = ''leve'' and not coalesce(v.is_diesel_leve, false)))',
    'or (p_tipo_veiculo = ''leve'' and not coalesce(v.is_diesel_leve, false))
            or (p_tipo_veiculo = v.tipo_veiculo))');
end $$;

-- entrada rápida: devolve o tipo do veículo
do $$
declare v text := pg_get_functiondef((select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'entrada_buscar_placa' limit 1));
begin
  assert position('quilometragem, cliente_id, is_diesel_leve' in v) > 0, 'trecho não encontrado';
  execute replace(v, 'quilometragem, cliente_id, is_diesel_leve', 'quilometragem, cliente_id, is_diesel_leve, tipo_veiculo, categoria');
end $$;
