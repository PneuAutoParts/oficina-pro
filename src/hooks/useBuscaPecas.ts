// FEAT-BUSCA-001 — busca de peças pelo banco (RPC buscar_pecas, migration 023).
// A RPC aplica a regra da planilha (até 5 palavras, todas como trecho, sem acento, códigos sem - . /),
// respeita o RLS da filial e devolve com estoque primeiro, depois por nome.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export const COLUNAS_PECA_BUSCA =
  "id,codigo,nome,descricao,categoria,unidade,quantidade_estoque,quantidade_minima,valor_custo,valor_venda," +
  "fornecedor,localizacao,ativo,codigo_barras,codigo_importacao,referencia_fabricante,codigo_similaridade," +
  "informacao_complementar,aplicacoes,ncm,markup_percentual,created_at,updated_at,data_ultima_venda,data_ultima_compra,marca";

export type FiltroEstoque = "todas" | "ativas" | "zeradas";

export interface PecaBusca {
  id: string;
  codigo: string;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  unidade: string | null;
  quantidade_estoque: number | null;
  quantidade_minima: number | null;
  valor_custo: number | null;
  valor_venda: number | null;
  fornecedor: string | null;
  localizacao: string | null;
  ativo: boolean | null;
  codigo_barras: string | null;
  codigo_importacao: string | null;
  referencia_fabricante: string | null;
  codigo_similaridade: string | null;
  informacao_complementar: string | null;
  aplicacoes: string | null;
  ncm: string | null;
  markup_percentual: number | null;
  created_at: string | null;
  updated_at: string | null;
  data_ultima_venda?: string | null;
  data_ultima_compra?: string | null;
  /** FEAT-PECA-002: marca do produto (antes ficava em fornecedor) */
  marca?: string | null;
}

export interface ParametrosBuscaPecas {
  termo: string;
  filtro?: FiltroEstoque;
  pagina?: number;
  tamanho?: number;
  /** FEAT-PECA-002: filtros extras */
  marca?: string | undefined;
  categoria?: string | undefined;
  /** área: lista das categorias da área; "sem área" usa semAreaExcluir (todas as categorias mapeadas) */
  categorias?: string[] | undefined;
  semAreaExcluir?: string[] | undefined;
  /** FEAT-IMP-002: localização (começa com / contém), só com estoque > 0, só com localização */
  localizacao?: { modo: "inicio" | "contem"; valor: string } | undefined;
  comEstoque?: boolean | undefined;
  comLocalizacao?: boolean | undefined;
}

const escaparLike = (v: string) => v.replace(/[\\%_]/g, (c) => `\\${c}`);

function montarBuscaPecas(params: ParametrosBuscaPecas, colunas: string) {
  const filtro = params.filtro ?? "ativas";
  let req = supabase
    .rpc("buscar_pecas", { q: params.termo, apenas_ativas: filtro !== "todas" }, { count: "exact" })
    .select(colunas);
  // "zeradas": sem saldo (inclui estoque não informado)
  if (filtro === "zeradas") req = req.eq("tem_estoque", false);
  if (params.marca) req = params.marca === "__sem__" ? req.is("marca", null) : req.eq("marca", params.marca);
  if (params.categoria) req = req.eq("categoria", params.categoria);
  if (params.categorias) req = req.in("categoria", params.categorias.length ? params.categorias : ["\u0000"]);
  if (params.semAreaExcluir) {
    const lista = params.semAreaExcluir.map((c) => `"${c.replace(/"/g, '\\"')}"`).join(",");
    req = req.or(`categoria.is.null,categoria.not.in.(${lista})`);
  }
  const loc = params.localizacao?.valor.trim();
  if (loc) req = req.ilike("localizacao", params.localizacao!.modo === "inicio" ? `${escaparLike(loc)}%` : `%${escaparLike(loc)}%`);
  if (params.comEstoque) req = req.eq("tem_estoque", true);
  if (params.comLocalizacao) req = req.not("localizacao", "is", null).neq("localizacao", "");
  return req;
}

export async function buscarPecas(params: ParametrosBuscaPecas): Promise<{ rows: PecaBusca[]; count: number }> {
  const tamanho = params.tamanho ?? 20;
  const pagina = params.pagina ?? 0;
  const { data, error, count } = await montarBuscaPecas(params, COLUNAS_PECA_BUSCA)
    .range(pagina * tamanho, pagina * tamanho + tamanho - 1);
  if (error) throw new Error(error.message);
  return { rows: (data ?? []) as unknown as PecaBusca[], count: count ?? 0 };
}

/** FEAT-IMP-002: todos os resultados do filtro (até `limite`), em páginas de 1.000 (limite do PostgREST) */
export async function buscarTodasPecas(params: ParametrosBuscaPecas, colunas: string, limite: number): Promise<{ rows: PecaBusca[]; total: number }> {
  const out: PecaBusca[] = [];
  let total = 0;
  for (let de = 0; de < limite; de += 1000) {
    const ate = Math.min(de + 1000, limite) - 1;
    const { data, error, count } = await montarBuscaPecas(params, colunas).range(de, ate);
    if (error) throw new Error(error.message);
    total = count ?? total;
    out.push(...((data ?? []) as unknown as PecaBusca[]));
    if ((data ?? []).length < ate - de + 1) break;
  }
  return { rows: out, total };
}

export function useBuscaPecas(params: ParametrosBuscaPecas & { enabled?: boolean }) {
  return useQuery({
    queryKey: ["busca-pecas", params.termo, params.filtro ?? "ativas", params.pagina ?? 0, params.tamanho ?? 20,
      params.marca ?? "", params.categoria ?? "", params.categorias?.join("|") ?? "", params.semAreaExcluir ? "sem-area" : "",
      params.localizacao?.modo ?? "", params.localizacao?.valor ?? "", !!params.comEstoque, !!params.comLocalizacao],
    enabled: params.enabled ?? true,
    placeholderData: keepPreviousData,
    queryFn: () => buscarPecas(params),
  });
}
