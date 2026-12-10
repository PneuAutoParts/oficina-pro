-- 031_peca_marca_area — FEAT-PECA-002
-- Marca ≠ fornecedor (decisão do dono, 2026-12-10). A marca estava gravada em pecas.fornecedor.
--  a) pecas.marca (backfill = fornecedor); pecas.fornecedor fica como legado, sem uso. Marca entra no busca_texto
--     (testado: os 13 resultados da FEAT-BUSCA-001 não mudam).
--  b) areas_peca (19 áreas da aba GRUPOS E AREAS) e grupo_area (203 grupos → área). categoria NÃO muda (sem FK/rename).
--     A área é derivada (join categoria → grupo_area → areas_peca), nunca gravada na peça.
--  c) Grupos sem área ficam "Sem área" (nada inventado): tela para o gestor atribuir.
--  d) Funções de estoque/compra passam a ler pecas.marca; fornecedor sugerido = fornecedor da última NF com a peça.
--  e) Prazo de reposição por marca (com padrão global) — parâmetro guardado para a v2 da sugestão de compra.

-- ---------------------------------------------------------------- a) marca
alter table public.pecas add column if not exists marca text;
comment on column public.pecas.marca is 'FEAT-PECA-002: marca do produto (col. Y "Marca do Produto" da planilha).';
comment on column public.pecas.fornecedor is 'legado — marca gravada aqui até 2026-12-10; usar pecas.marca. Fornecedor real vem da NF (entrada_notas.fornecedor).';
update public.pecas set marca = fornecedor where marca is null and fornecedor is not null;
create index if not exists idx_pecas_marca on public.pecas (marca);
create index if not exists idx_pecas_categoria on public.pecas (categoria);

create or replace function public.pecas_busca_texto_trigger()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.busca_texto := public.pecas_montar_busca_texto(
    new.nome, new.aplicacoes, new.codigo_similaridade, new.referencia_fabricante,
    new.codigo_importacao, new.codigo, new.codigo_barras)
    || case when nullif(trim(coalesce(new.marca, '')), '') is not null
            then ' ' || upper(public.normalize_search(new.marca)) else '' end;
  return new;
end $$;
drop trigger if exists trg_pecas_busca_texto on public.pecas;
create trigger trg_pecas_busca_texto before insert or update of nome, aplicacoes, codigo_similaridade, referencia_fabricante,
  codigo_importacao, codigo, codigo_barras, marca on public.pecas
  for each row execute function public.pecas_busca_texto_trigger();
update public.pecas set busca_texto = public.pecas_montar_busca_texto(
    nome, aplicacoes, codigo_similaridade, referencia_fabricante, codigo_importacao, codigo, codigo_barras)
  || case when nullif(trim(coalesce(marca, '')), '') is not null then ' ' || upper(public.normalize_search(marca)) else '' end;

-- ---------------------------------------------------------------- b) áreas e grupos
create table if not exists public.areas_peca (
  id     uuid primary key default gen_random_uuid(),
  ordem  int not null unique,
  nome   text not null unique,
  ativo  boolean not null default true
);
create table if not exists public.grupo_area (
  categoria  text primary key,
  area_id    uuid not null references public.areas_peca(id),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
comment on table public.grupo_area is 'FEAT-PECA-002: grupo (= pecas.categoria, texto exato) → área. Fonte inicial: aba GRUPOS E AREAS (copia 07-12).';

alter table public.areas_peca enable row level security;
alter table public.grupo_area enable row level security;
drop policy if exists areas_select on public.areas_peca;
create policy areas_select on public.areas_peca for select to authenticated using (get_user_role() is not null);
drop policy if exists areas_write on public.areas_peca;
create policy areas_write on public.areas_peca for all to authenticated
  using (get_user_role() in ('super_admin','gerencial','gestor')) with check (get_user_role() in ('super_admin','gerencial','gestor'));
drop policy if exists grupo_area_select on public.grupo_area;
create policy grupo_area_select on public.grupo_area for select to authenticated using (get_user_role() is not null);
drop policy if exists grupo_area_write on public.grupo_area;
create policy grupo_area_write on public.grupo_area for all to authenticated
  using (get_user_role() in ('super_admin','gerencial','gestor')) with check (get_user_role() in ('super_admin','gerencial','gestor'));
revoke delete, truncate on public.areas_peca from anon, authenticated;

insert into public.areas_peca (ordem, nome) values
  (1, 'MOTOR'),
  (2, 'JUNTAS E VEDAÇÃO'),
  (3, 'INJEÇÃO E ALIMENTAÇÃO'),
  (4, 'FILTROS'),
  (5, 'SUSPENSÃO'),
  (6, 'DIREÇÃO'),
  (7, 'FREIOS'),
  (8, 'TRANSMISSÃO E EMBREAGEM'),
  (9, 'ARREFECIMENTO'),
  (10, 'ELÉTRICA E IGNIÇÃO'),
  (11, 'RODAS E ROLAMENTOS'),
  (12, 'CORREIAS, POLIAS E TENSIONADORES'),
  (13, 'COXINS E SUPORTES'),
  (14, 'MANGUEIRAS, TUBOS E CONEXÕES'),
  (15, 'CARROCERIA E ACESSÓRIOS'),
  (16, 'FIXADORES E MONTAGEM'),
  (17, 'QUÍMICOS E LUBRIFICANTES'),
  (18, 'KITS E REPARAÇÃO'),
  (19, 'DIVERSOS E CADASTRO')
on conflict (ordem) do nothing;

insert into public.grupo_area (categoria, area_id)
select v.categoria, a.id from (values
  ('ABRACADEIRAS', 14),
  ('ACESSORIOS', 15),
  ('ADITIVOS DIVERSOS', 17),
  ('ALAVANCA DE CAMBIO', 8),
  ('AMORTECEDORES DIANTEIROS', 5),
  ('AMORTECEDORES TRASEIROS', 5),
  ('ANEL DE VEDACAO', 2),
  ('ANEL DO DISTRIBUIDOR', 10),
  ('ANEL ORING', 2),
  ('ANEL SINCRONIZADOR', 8),
  ('ANTI CHAMA', 3),
  ('ARRUELAS', 2),
  ('ATUADOR DE EMBREAGEM', 8),
  ('BALANCIN', 1),
  ('BANDEJAS DE SUSPENSAO', 5),
  ('BARRA AXIAL DE DIRECAO', 6),
  ('BARRA ESTABILIZADORA', 5),
  ('BARRA TENSORA', 5),
  ('BATENTES', 5),
  ('BICOS INJETORES', 3),
  ('BIELA DE MOTOR', 1),
  ('BIELETAS', 5),
  ('BOBINAS DE IGNICAO', 10),
  ('BOIA NIVEL', 3),
  ('BOMBA DIRECAO HIDRAULICA', 6),
  ('BOMBAS DE COMBUSTIVEL', 3),
  ('BOMBAS DE OLEO', 1),
  ('BOMBAS DE VACUO', 1),
  ('BORRACHAS DIVERSAS', 15),
  ('BRONZINA DE BIELA', 1),
  ('BRONZINA DE MANCAL', 1),
  ('BUCHAS DE BANDEJA', 5),
  ('BUCHAS DE BARRA', 5),
  ('BUCHAS DIVERSAS', 5),
  ('BUJAO DO CARTER', 1),
  ('CABECOTE', 1),
  ('CABO CAPO', 15),
  ('CABO DE EMBREAGEM', 8),
  ('CABO DE FREIO DIANTEIRO', 7),
  ('CABO DE FREIO TRASEIRO', 7),
  ('CABO DO TRAMBULADOR', 8),
  ('CABOS DE VELA', 10),
  ('CABOS DIVERSOS', 14),
  ('CAIXA DE FUSIVEL', 10),
  ('CAIXA SATELITE', 8),
  ('CAIXAS DE DIRECAO', 6),
  ('CALOTA DE RODA', 11),
  ('CALOTA DO CUBO TS', 11),
  ('CANO D AGUA MOTOR', 9),
  ('CARCACA D/VALVULA TERMOSTATICA', 9),
  ('CARTER DE OLEO', 1),
  ('CHAPINHA DO PEDAL', 7),
  ('CILINDROS DE RODA', 7),
  ('CILINDROS MESTRE', 7),
  ('COIFA DA CAIXA DE DIRECAO', 6),
  ('COIFA DE AMORTECEDOR', 5),
  ('COIFA DE HOMOCINETICA', 8),
  ('COLA SILICONE', 17),
  ('COMANDO DE VALVULAS', 1),
  ('CONECTOR', 10),
  ('CONEXAO RESERVATORIO', 9),
  ('COROA DO CAMBIO', 8),
  ('CORREIA DA DIRECAO HIDRAULICA', 12),
  ('CORREIA DENTADA', 12),
  ('CORREIAS DE ALTERNADOR', 12),
  ('CORREIAS DE AR CONDICIONADO', 12),
  ('COXIM DE CAMBIO', 13),
  ('COXIM DE RADIADOR', 13),
  ('CRUZETA', 8),
  ('CUBO DE RODA', 11),
  ('CUPILHA', 16),
  ('DESCARBONIZANTES/DESINGRIPANTES', 17),
  ('DISCOS DE FREIO DIANTEIROS', 7),
  ('DISCOS DE FREIO TRASEIROS', 7),
  ('EIXO PRIMARIO', 8),
  ('EIXO SECUNDARIO', 8),
  ('ELETROVENTILADOR', 9),
  ('ENGRENAGEM DE CAMBIO', 8),
  ('ENGRENAGEM DO VIRABREQUIM', 1),
  ('ENGRENAGENS', 8),
  ('FEIXE DE MOLAS', 5),
  ('FILTRO ANTI CHAMA', 3),
  ('FILTROS DE AR', 4),
  ('FILTROS DE AR CONDICIONADO', 4),
  ('FILTROS DE COMBUSTIVEL', 4),
  ('FILTROS DE OLEO', 4),
  ('FILTROS EM GERAL', 4),
  ('FLANGE DO CARDAN', 11),
  ('FLEXIVEIS DE FREIO', 7),
  ('FLUIDO DE FREIO', 7),
  ('GARFO DE MARCHA', 8),
  ('GRAMPO', 16),
  ('GRAXA', 17),
  ('GUARDA PO', 15),
  ('GUARNICAO', 2),
  ('HASTE CONEXAO DO TRAMBULADOR', 8),
  ('HELICE RADIADOR', 9),
  ('HIDROVACUO', 7),
  ('HOMOCINETICAS', 8),
  ('IMPORTAÇÃO XML', 19),
  ('INTERCOOLER', 9),
  ('INTERRUPTOR DE OLEO', 10),
  ('INTERRUPTOR DE VIDRO', 10),
  ('INTERRUPTORES TERMICOS', 10),
  ('JOGO DE ANEIS', 2),
  ('JOGO DE JUNTAS DO MOTOR', 2),
  ('JUNTA DE VEDACAO DA TAMPA', 2),
  ('JUNTA DO CABECOTE', 2),
  ('JUNTA TAMPA VALVULA', 2),
  ('JUNTAS DE ADMISSAO', 2),
  ('JUNTAS DE ESCAPE', 2),
  ('JUNTAS DIVERSAS', 2),
  ('KIT DE EMBREAGEM', 8),
  ('KIT DE REPARO DIVERSOS', 18),
  ('KIT TENSIONADOR COM CORREIA', 12),
  ('LAMPADAS', 10),
  ('LIMPA RADIADOR', 9),
  ('LIMPADORES', 15),
  ('LUBRIFICANTE', 17),
  ('LUVA', 8),
  ('MANGUEIRA INTERCOOLER', 9),
  ('MANGUEIRAS DIVERSAS', 14),
  ('MOLAS DIVERSAS', 5),
  ('MOTOR', 1),
  ('MOTOR DE PARTIDA', 10),
  ('PALHETAS', 15),
  ('PARAFUSO DE CABECOTE', 16),
  ('PARAFUSO DE RODA', 11),
  ('PARAFUSOS/PORCAS', 16),
  ('PASTILHAS DE FREIO DIANTEIRO', 7),
  ('PASTILHAS DE FREIO TRASEIRO', 7),
  ('PINCAS DE FREIO', 7),
  ('PINO GUIA FREIO', 7),
  ('PISTOES DIVERSOS', 1),
  ('PIVOS DE SUSPENSAO', 5),
  ('PNEU GERAL', 11),
  ('POLIA DO VIRABREQUIM', 12),
  ('POLIA VISCOSA', 12),
  ('POLIAS', 12),
  ('PORTA', 15),
  ('QUIMICA LIMPA RADIADOR', 9),
  ('RADIADOR DE OLEO', 9),
  ('RADIADORES', 9),
  ('REGULADOR DE FREIO', 6),
  ('REPARO DE PINCA', 7),
  ('RESERVATORIOS DE AGUA', 9),
  ('RESERVATORIOS DIVERSOS', 9),
  ('RETENTORES', 2),
  ('RETENTORES DE CAMBIO', 2),
  ('RETENTORES DE COMANDO', 2),
  ('RETENTORES DE CUBO', 2),
  ('RETENTORES DE VIRABREQUIM', 2),
  ('ROLAMENTO DE CAMBIO', 8),
  ('ROLAMENTO DE EMBREAGEM', 8),
  ('ROLAMENTO DE RODA', 11),
  ('ROLAMENTO DO AMORTECEDOR', 5),
  ('ROLAMENTO SEMI EIXO', 11),
  ('ROLAMENTOS', 11),
  ('ROLAMENTOS DE CARDAN', 11),
  ('SAPATAS DE FREIO', 7),
  ('SELO DO MOTOR', 1),
  ('SEMI EIXO', 8),
  ('SENSOR DE PAINEL', 10),
  ('SENSOR DE ROTACAO', 3),
  ('SENSOR MAF', 3),
  ('SENSOR MAP', 3),
  ('SENSORES DE ABS', 7),
  ('SENSORES DE NIVEL', 3),
  ('SENSORES DE PASTILHAS', 7),
  ('SENSORES DE TEMPERATURA', 10),
  ('SENSORES DE VELOCIDADE', 10),
  ('SENSORES DIVERSOS', 3),
  ('SILICONE', 17),
  ('SINCRONIZADOR CAMBIO', 8),
  ('SUPORTE BRACO TENSOR', 12),
  ('SUPORTES', 13),
  ('TAMBORES DE FREIO', 7),
  ('TAMPA CORRENTE COMANDO', 1),
  ('TAMPA DE DISTRIBUIDOR', 10),
  ('TAMPA DE RADIADOR', 9),
  ('TAMPA DE RESERVATORIO', 9),
  ('TAMPA DE VALVULA', 1),
  ('TAMPA DO OLEO DE MOTOR', 15),
  ('TENSOR DA CORRENTE', 12),
  ('TENSOR DE CORREIA', 12),
  ('TENSOR DE CORREIA POLY-V', 12),
  ('TERMINAIS DE BARRA', 6),
  ('TERMINAIS DE DIRECAO', 6),
  ('TRAMBULADORES', 8),
  ('TRAVAS DIVERSAS', 16),
  ('TRIZETAS', 8),
  ('TUBO', 14),
  ('TUBO DE COMBUSTIVEL', 3),
  ('TUBOS DIVERSOS', 14),
  ('TUCHO BALANCIN', 1),
  ('TULIPA HOMOCINETICA', 8),
  ('VALVULA TERMOSTATICA', 9),
  ('VARETA OLEO', 1),
  ('VEDADORES', 2),
  ('VELA AQUECEDORA', 10),
  ('VELAS DE IGNICAO', 10),
  ('VIRABREQUIM', 1),
  ('VOLANTE DE MOTOR', 1)
) as v(categoria, area_ordem)
join public.areas_peca a on a.ordem = v.area_ordem
on conflict (categoria) do nothing;

-- área derivada (RLS da peça vale: security_invoker)
create or replace view public.vw_pecas_area with (security_invoker = true) as
select p.id as peca_id, p.categoria, a.id as area_id, a.ordem as area_ordem, a.nome as area_nome
  from public.pecas p
  left join public.grupo_area g on g.categoria = p.categoria
  left join public.areas_peca a on a.id = g.area_id;

-- grupos (categorias) que têm peças e ainda não têm área
create or replace function public.grupos_sem_area()
returns table (categoria text, pecas bigint)
language sql stable security invoker set search_path = public as $$
  select p.categoria, count(*)
    from pecas p
   where p.ativo and p.categoria is not null
     and not exists (select 1 from grupo_area g where g.categoria = p.categoria)
   group by p.categoria
   order by 2 desc, 1;
$$;

-- ---------------------------------------------------------------- relatório estoque por grupo / área / marca
-- itens, saldo e valor a custo; estoque vazio (NULL) contado à parte (não é zero).
create or replace function public.estoque_por_dimensao(p_dim text default 'grupo')
returns table (chave text, ordem int, itens bigint, itens_estoque_nao_informado bigint, saldo numeric, valor_custo numeric)
language sql stable security invoker set search_path = public as $$
  select case p_dim
           when 'area'  then coalesce(a.nome, 'Sem área')
           when 'marca' then coalesce(nullif(trim(p.marca), ''), 'Sem marca')
           else coalesce(p.categoria, 'Sem grupo')
         end,
         case when p_dim = 'area' then coalesce(a.ordem, 999) end,
         count(*),
         count(*) filter (where p.quantidade_estoque is null),
         coalesce(sum(p.quantidade_estoque), 0),
         round(coalesce(sum(p.quantidade_estoque * coalesce(p.valor_custo, 0)), 0), 2)
    from pecas p
    left join grupo_area g on g.categoria = p.categoria
    left join areas_peca a on a.id = g.area_id
   where p.ativo
   group by 1, 2
  union all
  -- áreas sem nenhuma peça também aparecem (decisão do dono: todas as 19)
  select a.nome, a.ordem, 0, 0, 0, 0
    from areas_peca a
   where p_dim = 'area' and a.ativo
     and not exists (select 1 from grupo_area g join pecas p on p.categoria = g.categoria and p.ativo where g.area_id = a.id);
$$;

-- ---------------------------------------------------------------- e) prazo de reposição (v2): padrão global + por marca
alter table public.config_oficina add column if not exists prazo_reposicao_dias_padrao int
  check (prazo_reposicao_dias_padrao is null or prazo_reposicao_dias_padrao between 1 and 365);
create table if not exists public.marca_prazo_reposicao (
  marca       text primary key,
  prazo_dias  int not null check (prazo_dias between 1 and 365),
  updated_at  timestamptz not null default now()
);
alter table public.marca_prazo_reposicao enable row level security;
drop policy if exists mpr_select on public.marca_prazo_reposicao;
create policy mpr_select on public.marca_prazo_reposicao for select to authenticated using (get_user_role() in ('super_admin','gerencial','gestor'));
drop policy if exists mpr_write on public.marca_prazo_reposicao;
create policy mpr_write on public.marca_prazo_reposicao for all to authenticated
  using (get_user_role() in ('super_admin','gerencial','gestor')) with check (get_user_role() in ('super_admin','gerencial','gestor'));

-- ---------------------------------------------------------------- d) funções que liam pecas.fornecedor como marca
-- fornecedor real = texto do fornecedor da última NF (não cancelada) que tem a peça
create or replace function public.ultimo_fornecedor_peca(p_peca_id uuid)
returns text
language sql stable security invoker set search_path = public as $$
  select n.fornecedor
    from entrada_notas n
   where coalesce(n.ativo, true) and n.status <> 'cancelada'
     and exists (select 1 from jsonb_array_elements(coalesce(n.itens, '[]'::jsonb)) i where i ->> 'peca_id' = p_peca_id::text)
   order by coalesce(n.data_emissao, n.created_at::date) desc, n.created_at desc
   limit 1;
$$;

drop function if exists public.estoque_parado_por_grupo(text, int, int, date);
drop function if exists public.estoque_inteligencia_resumo(int, int, date);
drop function if exists public.estoque_classificacao(int, int, date);

create or replace function public.estoque_classificacao(
  p_dias_parado int default null,
  p_dias_venda  int default null,
  p_data_ref    date default null
) returns table (
  id uuid, codigo text, nome text, categoria text, marca text, localizacao text,
  quantidade_estoque int, quantidade_minima int, valor_custo numeric, valor_venda numeric,
  data_ultima_venda date, data_ultima_compra date, dias_sem_venda int, capital numeric,
  abaixo_minimo boolean, bucket text
)
language sql stable security invoker set search_path = public as $$
  with par as (
    select coalesce(p_dias_parado, (select c.estoque_dias_parado from config_oficina c
                                     where c.filial_id = any (get_filiais_permitidas()) or c.filial_id is null
                                     order by c.filial_id nulls last limit 1), 180) as dp,
           coalesce(p_dias_venda,  (select c.estoque_dias_venda_recente from config_oficina c
                                     where c.filial_id = any (get_filiais_permitidas()) or c.filial_id is null
                                     order by c.filial_id nulls last limit 1), 90) as dv,
           coalesce(p_data_ref, current_date) as hoje
  ), base as (
    select p.*, par.dp, par.dv, par.hoje,
           (par.hoje - p.data_ultima_venda) as dsv,
           (coalesce(p.quantidade_minima, 0) > 0 and p.quantidade_estoque is not null
              and p.quantidade_estoque > 0 and p.quantidade_estoque <= p.quantidade_minima) as abx
      from pecas p cross join par
     where p.ativo
  )
  select b.id, b.codigo, b.nome, b.categoria, b.marca, b.localizacao,
         b.quantidade_estoque, b.quantidade_minima, b.valor_custo, b.valor_venda,
         b.data_ultima_venda, b.data_ultima_compra, b.dsv,
         round(coalesce(b.quantidade_estoque, 0) * coalesce(b.valor_custo, 0), 2),
         b.abx,
         case
           when b.quantidade_estoque is null then 'nao_informado'
           when (b.quantidade_estoque = 0 or b.abx) and b.data_ultima_venda is not null and b.dsv <= b.dv then 'ruptura_demanda'
           when b.quantidade_estoque = 0 then 'zerada_sem_demanda'
           when b.data_ultima_venda is null then 'parado_sem_registro'
           when b.dsv > b.dp then 'parado'
           else 'ok'
         end
    from base b;
$$;

create or replace function public.estoque_inteligencia_resumo(
  p_dias_parado int default null, p_dias_venda int default null, p_data_ref date default null
) returns table (bucket text, itens bigint, unidades numeric, capital numeric)
language sql stable security invoker set search_path = public as $$
  select bucket, count(*), coalesce(sum(quantidade_estoque), 0), coalesce(sum(capital), 0)
    from estoque_classificacao(p_dias_parado, p_dias_venda, p_data_ref)
   group by bucket;
$$;

-- p_grupo: 'categoria' | 'marca' ('fornecedor' aceito como sinônimo legado de marca)
create or replace function public.estoque_parado_por_grupo(
  p_grupo text default 'categoria', p_dias_parado int default null, p_dias_venda int default null, p_data_ref date default null
) returns table (grupo text, itens bigint, capital numeric, sem_registro bigint)
language sql stable security invoker set search_path = public as $$
  select coalesce(case when p_grupo in ('marca','fornecedor') then marca else categoria end,
                  case when p_grupo in ('marca','fornecedor') then '(sem marca)' else '(sem grupo)' end),
         count(*), sum(capital), count(*) filter (where bucket = 'parado_sem_registro')
    from estoque_classificacao(p_dias_parado, p_dias_venda, p_data_ref)
   where bucket in ('parado', 'parado_sem_registro')
   group by 1
   order by 3 desc nulls last;
$$;

alter table public.sugestoes_compra_itens add column if not exists marca text;
comment on column public.sugestoes_compra_itens.fornecedor_sugerido is 'FEAT-PECA-002: fornecedor da última NF com a peça (entrada_notas.fornecedor); NULL se nunca entrou por nota.';
-- itens já gravados (se houver) — o que estava em fornecedor_sugerido era a marca
update public.sugestoes_compra_itens set marca = fornecedor_sugerido, fornecedor_sugerido = null where marca is null and fornecedor_sugerido is not null;

create or replace function public.sugestao_compra_gerar(p_titulo text default null)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_id uuid; v_filial uuid;
begin
  if get_user_role() not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor gera sugestão de compra.' using errcode = '42501';
  end if;
  insert into sugestoes_compra (titulo)
  values (coalesce(nullif(trim(p_titulo), ''), 'Sugestão de compra ' || to_char(current_date, 'DD/MM/YYYY')))
  returning id, filial_id into v_id, v_filial;

  insert into sugestoes_compra_itens (sugestao_id, filial_id, peca_id, motivo, saldo_na_geracao, minimo_na_geracao,
                                      quantidade_sugerida, marca, fornecedor_sugerido, custo_unitario)
  select v_id, v_filial, c.id,
         case when coalesce(c.quantidade_minima, 0) > 0 and coalesce(c.quantidade_estoque, 0) <= c.quantidade_minima
              then 'abaixo_minimo' else 'ruptura_demanda' end,
         c.quantidade_estoque, c.quantidade_minima,
         case when coalesce(c.quantidade_minima, 0) > 0 and c.quantidade_minima - coalesce(c.quantidade_estoque, 0) > 0
              then c.quantidade_minima - coalesce(c.quantidade_estoque, 0) end,
         c.marca, ultimo_fornecedor_peca(c.id), c.valor_custo
    from estoque_classificacao() c
   where (c.bucket = 'ruptura_demanda'
          or (coalesce(c.quantidade_minima, 0) > 0 and c.quantidade_estoque is not null and c.quantidade_estoque <= c.quantidade_minima))
     and not exists (select 1 from sugestoes_compra_itens i join sugestoes_compra s on s.id = i.sugestao_id
                      where i.peca_id = c.id and i.status in ('sugerida','aprovada') and s.status = 'aberta' and s.id <> v_id);
  return v_id;
end $$;

create or replace function public.sugestao_compra_adicionar(p_peca_id uuid, p_quantidade numeric default null, p_sugestao_id uuid default null)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_sug uuid; v_filial uuid; v_p record; v_item uuid;
begin
  if get_user_role() not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor inclui na sugestão de compra.' using errcode = '42501';
  end if;
  select id, filial_id, quantidade_estoque, quantidade_minima, marca, valor_custo into v_p from pecas where id = p_peca_id;
  if not found then raise exception 'Peça não encontrada.'; end if;
  v_sug := p_sugestao_id;
  if v_sug is null then
    select id into v_sug from sugestoes_compra where status = 'aberta' order by created_at desc limit 1;
  end if;
  if v_sug is null then
    insert into sugestoes_compra (titulo) values ('Sugestão de compra ' || to_char(current_date, 'DD/MM/YYYY')) returning id into v_sug;
  end if;
  select filial_id into v_filial from sugestoes_compra where id = v_sug;
  insert into sugestoes_compra_itens (sugestao_id, filial_id, peca_id, motivo, saldo_na_geracao, minimo_na_geracao,
                                      quantidade_sugerida, marca, fornecedor_sugerido, custo_unitario)
  values (v_sug, v_filial, p_peca_id, 'manual', v_p.quantidade_estoque, v_p.quantidade_minima,
          p_quantidade, v_p.marca, ultimo_fornecedor_peca(p_peca_id), v_p.valor_custo)
  on conflict (sugestao_id, peca_id) do update set status = 'sugerida'
    where sugestoes_compra_itens.status = 'descartada'
  returning id into v_item;
  if v_item is null then raise exception 'A peça já está nesta sugestão.'; end if;
  return v_sug;
end $$;
-- entrada_nota_estoque: não muda — já usa entrada_notas.fornecedor (fornecedor real da NF), nunca pecas.fornecedor.
