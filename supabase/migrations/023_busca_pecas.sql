-- 023_busca_pecas — FEAT-BUSCA-001: busca de peças igual à aba "BUSCA PECA" da planilha oficial
-- (numeração 023 porque 018–022 já foram usadas). Aditiva: colunas novas, trigger, índice e RPC.
--
-- Regra (fórmula da planilha, aba BUSCA PECA):
--   texto = MAIÚSCULAS, sem acento, de:
--     descrição + aplicação + similaridade + ref.1 + ref.2(cód. import) + código + ref. principal + cód. barras
--     + (ref.1 + ref.2 + similaridade + ref. principal) SEM os caracteres - . /
--   consulta: até 5 palavras; cada palavra é trecho (substring) do texto; todas precisam casar (E).
--   Diferente da planilha (que usa regex), a palavra aqui é LITERAL ("2.3" casa só "2.3").
--   Uma palavra também casa se, sem - . /, for trecho do texto (ex.: "ACP-837" acha "ACP837").
-- Referência principal: na planilha oficial é igual ao Código em 100% das linhas (2.713/2.713),
-- então não ganhou coluna própria; o código ocupa as duas posições no texto pesquisável.

create extension if not exists pg_trgm with schema extensions;

alter table public.pecas
  add column if not exists busca_texto text,
  add column if not exists tem_estoque boolean generated always as (coalesce(quantidade_estoque, 0) > 0) stored;

comment on column public.pecas.busca_texto is 'FEAT-BUSCA-001: texto pesquisável (mantido pelo trigger trg_pecas_busca_texto). Não editar.';
comment on column public.pecas.tem_estoque is 'FEAT-BUSCA-001: true quando quantidade_estoque > 0 (ordenação: com estoque primeiro).';

-- Monta o texto pesquisável a partir dos campos da peça
create or replace function public.pecas_montar_busca_texto(
  p_nome text, p_aplicacoes text, p_similaridade text, p_ref1 text, p_ref2 text,
  p_codigo text, p_codigo_barras text
) returns text
language sql immutable parallel safe
set search_path = public
as $$
  select upper(public.normalize_search(
    concat_ws(' ',
      coalesce(p_nome, ''), coalesce(p_aplicacoes, ''), coalesce(p_similaridade, ''),
      coalesce(p_ref1, ''), coalesce(p_ref2, ''), coalesce(p_codigo, ''),
      coalesce(p_codigo, ''),                         -- referência principal (= código)
      coalesce(p_codigo_barras, ''),
      regexp_replace(
        concat_ws(' ', coalesce(p_ref1, ''), coalesce(p_ref2, ''), coalesce(p_similaridade, ''), coalesce(p_codigo, '')),
        '[-./]', '', 'g')
    )
  ));
$$;

create or replace function public.pecas_busca_texto_trigger()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.busca_texto := public.pecas_montar_busca_texto(
    new.nome, new.aplicacoes, new.codigo_similaridade, new.referencia_fabricante,
    new.codigo_importacao, new.codigo, new.codigo_barras);
  return new;
end $$;

drop trigger if exists trg_pecas_busca_texto on public.pecas;
create trigger trg_pecas_busca_texto
  before insert or update of nome, aplicacoes, codigo_similaridade, referencia_fabricante,
                             codigo_importacao, codigo, codigo_barras
  on public.pecas
  for each row execute function public.pecas_busca_texto_trigger();

-- Backfill das peças existentes
update public.pecas set busca_texto = public.pecas_montar_busca_texto(
  nome, aplicacoes, codigo_similaridade, referencia_fabricante, codigo_importacao, codigo, codigo_barras);

create index if not exists idx_pecas_busca_texto_trgm
  on public.pecas using gin (busca_texto extensions.gin_trgm_ops);

-- Busca: até 5 palavras, todas precisam casar (E). SECURITY INVOKER: vale o RLS (filial) de quem chama.
-- Retorna as peças já ordenadas: com estoque primeiro, depois nome. Consulta vazia = lista normal.
create or replace function public.buscar_pecas(q text default '', apenas_ativas boolean default true)
returns setof public.pecas
language sql stable
security invoker
set search_path = public
as $$
  with palavras as (
    select w,
           regexp_replace(w, '[-./]', '', 'g') as w_sem_pont
    from unnest(
      (regexp_split_to_array(trim(upper(public.normalize_search(coalesce(q, '')))), '\s+'))[1:5]
    ) as w
    where w <> ''
  ),
  -- palavra tratada como texto literal no LIKE (escapa \ % _)
  padroes as (
    select '%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%' as p1,
           case when w_sem_pont <> '' and w_sem_pont <> w
                then '%' || replace(replace(replace(w_sem_pont, '\', '\\'), '%', '\%'), '_', '\_') || '%'
           end as p2
    from palavras
  )
  select p.*
  from public.pecas p
  where (not apenas_ativas or coalesce(p.ativo, true))
    and not exists (
      select 1 from padroes x
      where not (p.busca_texto like x.p1 or (x.p2 is not null and p.busca_texto like x.p2))
    )
  order by p.tem_estoque desc, p.nome;
$$;

revoke all on function public.buscar_pecas(text, boolean) from public, anon;
grant execute on function public.buscar_pecas(text, boolean) to authenticated;
