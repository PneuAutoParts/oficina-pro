// FEAT-EST-003 — kardex (estoque_movimentacoes) e ajuste de estoque via RPC ajustar_estoque.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

export type TipoMovimento = "entrada_nf" | "saida_os" | "ajuste" | "inventario" | "estorno" | "carga_inicial";

export const TIPO_MOVIMENTO_LABEL: Record<TipoMovimento, string> = {
  entrada_nf: "Entrada (NF)",
  saida_os: "Saída (OS)",
  ajuste: "Ajuste",
  inventario: "Inventário",
  estorno: "Estorno",
  carga_inicial: "Saldo inicial",
};

export interface Movimento {
  id: string;
  peca_id: string;
  tipo: TipoMovimento;
  quantidade_antes: number | null;
  quantidade_delta: number;
  quantidade_depois: number;
  valor_custo_unitario: number | null;
  motivo: string | null;
  referencia_tipo: string | null;
  referencia_id: string | null;
  usuario_id: string | null;
  created_at: string;
}

export const MOTIVOS_AJUSTE = [
  "Contagem física",
  "Avaria / perda",
  "Furto / extravio",
  "Devolução ao fornecedor",
  "Uso interno",
  "Correção de cadastro",
  "Outro",
] as const;

export function useKardexPeca(pecaId: string | null | undefined) {
  return useQuery({
    queryKey: ["kardex", pecaId],
    enabled: !!pecaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estoque_movimentacoes")
        .select("*")
        .eq("peca_id", pecaId!)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as Movimento[];
    },
  });
}

/** Mensagem do banco sem o prefixo técnico. */
export function erroEstoque(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.replace(/^.*?ERROR:\s*/i, "");
}

export function useAjustarEstoque() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { pecaId: string; novaQuantidade: number; motivo: string }) => {
      const { data, error } = await supabase.rpc("ajustar_estoque", {
        p_peca_id: p.pecaId,
        p_nova_quantidade: p.novaQuantidade,
        p_motivo: p.motivo,
      });
      if (error) throw new Error(error.message);
      return data as unknown as Movimento;
    },
    onSuccess: async (mov) => {
      toast.success(`Estoque ajustado: ${mov.quantidade_antes ?? "não informado"} → ${mov.quantidade_depois}.`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["kardex", mov.peca_id] }),
        qc.invalidateQueries({ queryKey: ["busca-pecas"] }),
        qc.invalidateQueries({ queryKey: ["pecas"] }),
        qc.invalidateQueries({ queryKey: ["estoque-inteligencia"] }),
      ]);
    },
    onError: (e) => toast.error(erroEstoque(e)),
  });
}
