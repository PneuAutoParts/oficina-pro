// FEAT-EST-005 — ruptura e estoque parado (RPCs estoque_classificacao / _resumo / estoque_parado_por_grupo).
// Todo o cálculo é no banco; o cliente só pagina, filtra e exporta.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { fetchAll } from "@/lib/fetchAll";
import { searchMulti } from "@/lib/search";

export type BucketEstoque =
  | "ruptura_demanda" | "parado" | "parado_sem_registro" | "zerada_sem_demanda" | "nao_informado" | "ok";

export const BUCKET_LABEL: Record<BucketEstoque, string> = {
  ruptura_demanda: "Ruptura com demanda",
  parado: "Estoque parado",
  parado_sem_registro: "Nunca vendida / sem registro",
  zerada_sem_demanda: "Zerada sem demanda recente",
  nao_informado: "Estoque não informado",
  ok: "Giro normal",
};

export interface LinhaClassificacao {
  id: string;
  codigo: string | null;
  nome: string;
  categoria: string | null;
  fornecedor: string | null;
  localizacao: string | null;
  quantidade_estoque: number | null;
  quantidade_minima: number | null;
  valor_custo: number | null;
  valor_venda: number | null;
  data_ultima_venda: string | null;
  data_ultima_compra: string | null;
  dias_sem_venda: number | null;
  capital: number;
  abaixo_minimo: boolean;
  bucket: BucketEstoque;
}

export interface Janelas { diasParado: number; diasVenda: number }

const args = (j: Janelas) => ({ p_dias_parado: j.diasParado, p_dias_venda: j.diasVenda });

export function useResumoEstoque(j: Janelas) {
  return useQuery({
    queryKey: ["estoque-inteligencia", "resumo", j],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("estoque_inteligencia_resumo", args(j));
      if (error) throw new Error(error.message);
      const out = {} as Record<BucketEstoque, { itens: number; unidades: number; capital: number }>;
      for (const r of (data ?? []) as Array<{ bucket: BucketEstoque; itens: number; unidades: number; capital: number }>) {
        out[r.bucket] = { itens: Number(r.itens), unidades: Number(r.unidades), capital: Number(r.capital) };
      }
      return out;
    },
  });
}

function ordenar(bucket: BucketEstoque) {
  // ruptura: venda mais recente primeiro; parado: maior capital primeiro
  if (bucket === "ruptura_demanda" || bucket === "zerada_sem_demanda") return { col: "data_ultima_venda", asc: false };
  if (bucket === "nao_informado") return { col: "nome", asc: true };
  return { col: "capital", asc: false };
}

function consulta(j: Janelas, bucket: BucketEstoque, termo: string) {
  const o = ordenar(bucket);
  let q = supabase.rpc("estoque_classificacao", args(j)).eq("bucket", bucket)
    .order(o.col, { ascending: o.asc, nullsFirst: false }).order("id");
  if (termo.trim()) q = q.or(searchMulti(["codigo", "nome", "categoria", "fornecedor", "localizacao"], termo));
  return q;
}

export function useLinhasBucket(j: Janelas, bucket: BucketEstoque, termo: string, limite: number) {
  return useQuery({
    queryKey: ["estoque-inteligencia", "linhas", j, bucket, termo, limite],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await consulta(j, bucket, termo).range(0, limite - 1);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as LinhaClassificacao[];
    },
  });
}

export async function todasLinhasBucket(j: Janelas, bucket: BucketEstoque, termo: string) {
  const rows = await fetchAll((de, ate) => consulta(j, bucket, termo).range(de, ate));
  return rows as unknown as LinhaClassificacao[];
}

export function useParadoPorGrupo(j: Janelas, grupo: "categoria" | "fornecedor") {
  return useQuery({
    queryKey: ["estoque-inteligencia", "grupo", j, grupo],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("estoque_parado_por_grupo", { p_grupo: grupo, ...args(j) });
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<{ grupo: string; itens: number; capital: number; sem_registro: number }>;
    },
  });
}
