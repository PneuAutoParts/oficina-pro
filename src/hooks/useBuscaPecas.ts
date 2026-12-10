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

export async function buscarPecas(params: {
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
}): Promise<{ rows: PecaBusca[]; count: number }> {
  const filtro = params.filtro ?? "ativas";
  const tamanho = params.tamanho ?? 20;
  const pagina = params.pagina ?? 0;
  let req = supabase
    .rpc("buscar_pecas", { q: params.termo, apenas_ativas: filtro !== "todas" }, { count: "exact" })
    .select(COLUNAS_PECA_BUSCA);
  // "zeradas": sem saldo (inclui estoque não informado)
  if (filtro === "zeradas") req = req.eq("tem_estoque", false);
  if (params.marca) req = params.marca === "__sem__" ? req.is("marca", null) : req.eq("marca", params.marca);
  if (params.categoria) req = req.eq("categoria", params.categoria);
  if (params.categorias) req = req.in("categoria", params.categorias.length ? params.categorias : ["\u0000"]);
  if (params.semAreaExcluir) {
    const lista = params.semAreaExcluir.map((c) => `"${c.replace(/"/g, '\\"')}"`).join(",");
    req = req.or(`categoria.is.null,categoria.not.in.(${lista})`);
  }
  const { data, error, count } = await req.range(pagina * tamanho, pagina * tamanho + tamanho - 1);
  if (error) throw new Error(error.message);
  return { rows: (data ?? []) as unknown as PecaBusca[], count: count ?? 0 };
}

export function useBuscaPecas(params: {
  termo: string; filtro?: FiltroEstoque; pagina?: number; tamanho?: number; enabled?: boolean;
  marca?: string | undefined; categoria?: string | undefined; categorias?: string[] | undefined; semAreaExcluir?: string[] | undefined;
}) {
  return useQuery({
    queryKey: ["busca-pecas", params.termo, params.filtro ?? "ativas", params.pagina ?? 0, params.tamanho ?? 20,
      params.marca ?? "", params.categoria ?? "", params.categorias?.join("|") ?? "", params.semAreaExcluir ? "sem-area" : ""],
    enabled: params.enabled ?? true,
    placeholderData: keepPreviousData,
    queryFn: () => buscarPecas(params),
  });
}
