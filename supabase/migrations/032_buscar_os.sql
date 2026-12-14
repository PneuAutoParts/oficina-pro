-- 032_buscar_os — FEAT-OS-BUSCA-001
-- Busca da Consulta de OS feita no banco (antes o front juntava IDs no navegador: a URL estourava com
-- centenas de IDs e o resultado era cortado em 1.000 itens — ex.: "só produtos" mostrava 235 OS de 4.448).
--
-- Filtros (todos opcionais, combinados com E):
--   p_texto        nº da OS (inclui nº do sistema antigo), placa (ignora hífen/espaço), marca/modelo do veículo.
--                  Até 5 palavras; cada palavra precisa aparecer (sem acento, maiúsc./minúsc. tanto faz).
--   p_de / p_ate   período; p_campo = 'abertura' (data_abertura) ou 'fechamento' (conclusão; se vazia, faturamento)
--   p_item         produto/serviço executado: nome ou código do item (até 5 palavras, todas no MESMO item)
--   p_tipo         'servicos' | 'produtos' | null — onde procurar p_item; sem p_item = OS que têm esse tipo de item
--   p_categoria_servico  categoria do catálogo de serviços (freios, suspensao, ...)
--   p_grupo_peca   grupo da peça (pecas.categoria)   p_area_peca  área da peça (areas_peca.id)
--   p_status, p_cliente (nome ou CPF/CNPJ)
-- SECURITY INVOKER: o RLS de ordens_servico (filial, mecânico só as dele) continua valendo.

create or replace function public.buscar_os(
  p_texto text default null,
  p_de date default null,
  p_ate date default null,
  p_campo text default 'abertura',
  p_item text default null,
  p_tipo text default null,
  p_categoria_servico text default null,
  p_grupo_peca text default null,
  p_area_peca uuid default null,
  p_status text default null,
  p_cliente text default null
) returns setof public.ordens_servico
language sql stable security invoker set search_path = public as $$
  with
  pal as (   -- palavras do texto principal
    select upper(public.normalize_search(w)) as w,
           regexp_replace(upper(public.normalize_search(w)), '[^A-Z0-9]', '', 'g') as w_alnum
      from unnest((regexp_split_to_array(trim(coalesce(p_texto, '')), '\s+'))[1:5]) w
     where w <> ''
  ),
  pal_item as (
    select upper(public.normalize_search(w)) as w
      from unnest((regexp_split_to_array(trim(coalesce(p_item, '')), '\s+'))[1:5]) w
     where w <> ''
  ),
  cli_digitos as (select nullif(regexp_replace(coalesce(p_cliente, ''), '\D', '', 'g'), '') as d)
  select o.*
    from ordens_servico o
    left join veiculos v on v.id = o.veiculo_id
   where
     -- texto principal: cada palavra em nº OS / nº antigo / placa / marca / modelo
     not exists (
       select 1 from pal
        where not (
          upper(public.normalize_search(concat_ws(' ', o.numero, o.numero_origem, v.placa, v.marca, v.modelo))) like '%' || pal.w || '%'
          or (position('-' in pal.w) > 0 and length(pal.w_alnum) >= 2 and regexp_replace(upper(coalesce(v.placa, '')), '[^A-Z0-9]', '', 'g') like '%' || pal.w_alnum || '%')
        )
     )
     and (p_status is null or o.status = p_status)
     and (p_cliente is null or trim(p_cliente) = '' or exists (
           select 1 from clientes c
            where c.id = o.cliente_id
              and (upper(public.normalize_search(c.nome)) like '%' || upper(public.normalize_search(trim(p_cliente))) || '%'
                   or ((select d from cli_digitos) is not null and length((select d from cli_digitos)) >= 3
                       and regexp_replace(coalesce(c.cpf_cnpj, ''), '\D', '', 'g') like '%' || (select d from cli_digitos) || '%'))))
     and (p_de is null or
          (case when p_campo = 'fechamento' then coalesce(o.data_conclusao, o.data_faturamento) else o.data_abertura end) >= p_de::timestamptz)
     and (p_ate is null or
          (case when p_campo = 'fechamento' then coalesce(o.data_conclusao, o.data_faturamento) else o.data_abertura end) < (p_ate + 1)::timestamptz)
     -- produto/serviço executado (todas as palavras no mesmo item)
     and (
       (not exists (select 1 from pal_item) and p_tipo is null)
       or (coalesce(p_tipo, 'servicos') = 'servicos' and exists (
             select 1 from os_servicos s
              left join catalogo_servicos cs on cs.id = s.servico_id
             where s.os_id = o.id
               and not exists (select 1 from pal_item
                                where upper(public.normalize_search(concat_ws(' ', s.nome_servico, s.codigo_origem, cs.codigo))) not like '%' || pal_item.w || '%')))
       or (coalesce(p_tipo, 'produtos') = 'produtos' and exists (
             select 1 from os_pecas pe
              left join pecas pc on pc.id = pe.peca_id
             where pe.os_id = o.id
               and not exists (select 1 from pal_item
                                where upper(public.normalize_search(concat_ws(' ', pe.nome_peca, pe.codigo_origem, pc.codigo, pc.marca))) not like '%' || pal_item.w || '%')))
     )
     -- tipo de serviço executado (categoria do catálogo)
     and (p_categoria_servico is null or exists (
           select 1 from os_servicos s join catalogo_servicos cs on cs.id = s.servico_id
            where s.os_id = o.id and cs.categoria = p_categoria_servico))
     -- tipo de produto usado (grupo / área da peça)
     and (p_grupo_peca is null or exists (
           select 1 from os_pecas pe join pecas pc on pc.id = pe.peca_id
            where pe.os_id = o.id and pc.categoria = p_grupo_peca))
     and (p_area_peca is null or exists (
           select 1 from os_pecas pe join pecas pc on pc.id = pe.peca_id join grupo_area ga on ga.categoria = pc.categoria
            where pe.os_id = o.id and ga.area_id = p_area_peca))
   order by o.data_abertura desc, o.numero desc;
$$;

create index if not exists idx_os_servicos_os_id on public.os_servicos (os_id);
create index if not exists idx_os_pecas_os_id on public.os_pecas (os_id);
create index if not exists idx_os_data_abertura on public.ordens_servico (data_abertura desc);
