// FEAT-BUSCA-001 — busca de peças pelo banco (RPC buscar_pecas, migration 023).
// A RPC aplica a regra da planilha (até 5 palavras, todas como trecho, sem acento, códigos sem - . /),
// respeita o RLS da filial e devolve com estoque primeiro, depois por nome.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export const COLUNAS_PECA_BUSCA =
  "id,codigo,nome,descricao,categoria,unidade,quantidade_estoque,quantidade_minima,valor_custo,valor_venda," +
  "fornecedor,localizacao,ativo,codigo_barras,codigo_importacao,referencia_fabricante,codigo_similaridade," +
  "informacao_complementar,aplicacoes,ncm,markup_percentual,created_at,updated_at,data_ultima_venda,data_ultima_compra";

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
}

export async function buscarPecas(params: {
  termo: string;
  filtro?: FiltroEstoque;
  pagina?: number;
  tamanho?: number;
}): Promise<{ rows: PecaBusca[]; count: number }> {
  const filtro = params.filtro ?? "ativas";
  const tamanho = params.tamanho ?? 20;
  const pagina = params.pagina ?? 0;
  let req = supabase
    .rpc("buscar_pecas", { q: params.termo, apenas_ativas: filtro !== "todas" }, { count: "exact" })
    .select(COLUNAS_PECA_BUSCA);
  // "zeradas": sem saldo (inclui estoque não informado)
  if (filtro === "zeradas") req = req.eq("tem_estoque", false);
  const { data, error, count } = await req.range(pagina * tamanho, pagina * tamanho + tamanho - 1);
  if (error) throw new Error(error.message);
  return { rows: (data ?? []) as unknown as PecaBusca[], count: count ?? 0 };
}

export function useBuscaPecas(params: { termo: string; filtro?: FiltroEstoque; pagina?: number; tamanho?: number; enabled?: boolean }) {
  return useQuery({
    queryKey: ["busca-pecas", params.termo, params.filtro ?? "ativas", params.pagina ?? 0, params.tamanho ?? 20],
    enabled: params.enabled ?? true,
    placeholderData: keepPreviousData,
    queryFn: () => buscarPecas(params),
  });
}
