-- 035_buscar_pecas_por_codigos — FEAT-IMP-002 (etiquetas)
-- Resolve uma lista de códigos colada pelo usuário (Excel, ; , espaço, TAB, quebra de linha).
-- Comparação normalizada: maiúsculas, sem acento, ignorando - . / e espaços; zeros à esquerda preservados.
-- Ordem de prioridade por código digitado: 1) pecas.codigo; se não achar, 2) codigo_importacao,
-- 3) referencia_fabricante, 4) codigo_similaridade (lista separada por ; ou ,). Devolve todos os casamentos
-- do primeiro campo que casou (mais de um = ambíguo, o usuário escolhe na tela).
-- SECURITY INVOKER: RLS de pecas (filial) vale; só peças ativas. Nada é gravado.

create or replace function public.normalizar_codigo_peca(p text)
returns text language sql immutable parallel safe set search_path = public as $$
  select regexp_replace(upper(public.normalize_search(coalesce(p, ''))), '[-./[:space:]]', '', 'g');
$$;

create or replace function public.buscar_pecas_por_codigos(p_codigos text[])
returns table (entrada text, peca_id uuid, campo text)
language sql stable security invoker set search_path = public as $$
  with ent as (
    select distinct on (n) e as entrada, n
      from (select trim(e) as e, public.normalizar_codigo_peca(e) as n from unnest(p_codigos) e) x
     where n <> ''
     order by n, e
  ),
  cand as (
    select ent.entrada, p.id, 'codigo'::text as campo, 1 as prio
      from ent join pecas p on p.ativo and public.normalizar_codigo_peca(p.codigo) = ent.n
    union all
    select ent.entrada, p.id, 'codigo_importacao', 2
      from ent join pecas p on p.ativo and public.normalizar_codigo_peca(p.codigo_importacao) = ent.n
    union all
    select ent.entrada, p.id, 'referencia_fabricante', 3
      from ent join pecas p on p.ativo and public.normalizar_codigo_peca(p.referencia_fabricante) = ent.n
    union all
    select ent.entrada, p.id, 'codigo_similaridade', 4
      from ent join pecas p on p.ativo and p.codigo_similaridade is not null
       and exists (select 1 from regexp_split_to_table(p.codigo_similaridade, '[;,]') s
                    where public.normalizar_codigo_peca(s) = ent.n)
  ),
  melhor as (select entrada, min(prio) as prio from cand group by entrada)
  select distinct c.entrada, c.id, c.campo
    from cand c join melhor m on m.entrada = c.entrada and m.prio = c.prio
  union all
  -- não encontrados (peca_id nulo)
  select ent.entrada, null::uuid, null::text from ent where not exists (select 1 from cand c where c.entrada = ent.entrada);
$$;
