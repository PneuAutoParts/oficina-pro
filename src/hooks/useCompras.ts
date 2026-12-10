// FEAT-EST-006 — sugestão de compra v1 (tabelas sugestoes_compra / _itens, RPCs da migration 030).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { fetchAll } from "@/lib/fetchAll";

export type StatusItemCompra = "sugerida" | "aprovada" | "comprada" | "descartada";
export type MotivoCompra = "ruptura_demanda" | "abaixo_minimo" | "manual";

export const MOTIVO_COMPRA_LABEL: Record<MotivoCompra, string> = {
  ruptura_demanda: "Ruptura com demanda",
  abaixo_minimo: "Abaixo do mínimo",
  manual: "Manual",
};
export const STATUS_COMPRA_LABEL: Record<StatusItemCompra, string> = {
  sugerida: "Sugerida", aprovada: "Aprovada", comprada: "Comprada", descartada: "Descartada",
};

export interface SugestaoCompra {
  id: string;
  titulo: string;
  status: "aberta" | "encerrada";
  created_at: string;
}

export interface ItemCompra {
  id: string;
  sugestao_id: string;
  peca_id: string;
  motivo: MotivoCompra;
  saldo_na_geracao: number | null;
  minimo_na_geracao: number | null;
  quantidade_sugerida: number | null;
  quantidade_aprovada: number | null;
  /** FEAT-PECA-002: fornecedor = da última NF com a peça (NULL se nunca entrou por nota) */
  fornecedor_sugerido: string | null;
  marca: string | null;
  custo_unitario: number | null;
  total_estimado: number;
  status: StatusItemCompra;
  entrada_nota_id: string | null;
  quantidade_comprada: number | null;
  pecas: { codigo: string | null; nome: string; quantidade_estoque: number | null; quantidade_minima: number | null; data_ultima_venda: string | null; valor_venda: number | null } | null;
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function useSugestoes() {
  return useQuery({
    queryKey: ["sugestoes-compra"],
    queryFn: async () => {
      const { data, error } = await supabase.from("sugestoes_compra").select("id,titulo,status,created_at")
        .order("created_at", { ascending: false }).limit(50);
      if (error) throw new Error(error.message);
      return (data ?? []) as SugestaoCompra[];
    },
  });
}

export function useItensSugestao(id: string | null) {
  return useQuery({
    queryKey: ["sugestao-itens", id],
    enabled: !!id,
    queryFn: async () => {
      const rows = await fetchAll((de, ate) =>
        supabase.from("sugestoes_compra_itens")
          .select("*, pecas(codigo,nome,quantidade_estoque,quantidade_minima,data_ultima_venda,valor_venda)")
          .eq("sugestao_id", id!).order("marca", { nullsFirst: false }).order("id").range(de, ate),
      );
      return rows as unknown as ItemCompra[];
    },
  });
}

/** consumo mensal (gancho v2) — informativo; NULL quando < 3 meses de dados */
export function useConsumoMensal(pecaIds: string[]) {
  return useQuery({
    queryKey: ["consumo-mensal", pecaIds],
    enabled: pecaIds.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const out: Record<string, number | null> = {};
      const fila = [...pecaIds];
      await Promise.all(Array.from({ length: 6 }, async () => {
        for (let id = fila.shift(); id; id = fila.shift()) {
          const { data } = await supabase.rpc("consumo_mensal_peca", { p_peca_id: id });
          out[id] = data == null ? null : Number(data);
        }
      }));
      return out;
    },
  });
}

export function useGerarSugestao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("sugestao_compra_gerar", {});
      if (error) throw new Error(error.message);
      return data as unknown as string;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["sugestoes-compra"] }); },
    onError: (e) => toast.error(msg(e)),
  });
}

export function useIncluirNaSugestao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (pecaId: string) => {
      const { data, error } = await supabase.rpc("sugestao_compra_adicionar", { p_peca_id: pecaId });
      if (error) throw new Error(error.message);
      return data as unknown as string;
    },
    onSuccess: async () => {
      toast.success("Incluída na sugestão de compra aberta.");
      await qc.invalidateQueries({ queryKey: ["sugestoes-compra"] });
      await qc.invalidateQueries({ queryKey: ["sugestao-itens"] });
    },
    onError: (e) => toast.error(msg(e)),
  });
}

export function useAtualizarItens(sugestaoId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { ids: string[]; patch: Partial<Pick<ItemCompra, "quantidade_aprovada" | "quantidade_sugerida" | "status">> }) => {
      const { error } = await supabase.from("sugestoes_compra_itens").update(p.patch as never).in("id", p.ids);
      if (error) throw new Error(error.message.includes("sug_aprovada_qtd") ? "Informe a quantidade aprovada antes de aprovar." : error.message);
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["sugestao-itens", sugestaoId] }); },
    onError: (e) => toast.error(msg(e)),
  });
}

export function useDefinirMinimo(sugestaoId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { pecaIds: string[]; minimo: number }) => {
      const { data, error } = await supabase.rpc("definir_minimo_pecas", { p_pecas: p.pecaIds, p_minimo: p.minimo });
      if (error) throw new Error(error.message);
      return data as unknown as number;
    },
    onSuccess: async (n) => {
      toast.success(`Mínimo definido em ${n} peça(s).`);
      await qc.invalidateQueries({ queryKey: ["sugestao-itens", sugestaoId] });
      await qc.invalidateQueries({ queryKey: ["estoque-inteligencia"] });
    },
    onError: (e) => toast.error(msg(e)),
  });
}

export function useEncerrarSugestao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("sugestoes_compra").update({ status: "encerrada", encerrada_em: new Date().toISOString() } as never).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["sugestoes-compra"] }); },
    onError: (e) => toast.error(msg(e)),
  });
}
