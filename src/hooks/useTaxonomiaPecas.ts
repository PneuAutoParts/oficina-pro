// FEAT-PECA-002 — áreas (areas_peca), grupo→área (grupo_area), grupos e marcas existentes.
// Grupo = pecas.categoria (texto exato, sem renomear). Área é derivada do grupo, nunca gravada na peça.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useFilialAtual } from "@/hooks/useFilialAtual";
import { supabase } from "@/lib/supabase";

export interface Area { id: string; ordem: number; nome: string; ativo: boolean }
export interface LinhaDimensao {
  chave: string; ordem: number | null; itens: number; itens_estoque_nao_informado: number; saldo: number; valor_custo: number;
}

export function useAreas() {
  const filial = useFilialAtual(); // MT-001: áreas são de cada empresa
  return useQuery({
    queryKey: ["areas-peca", filial],
    staleTime: 5 * 60_000, enabled: !!filial,
    queryFn: async () => {
      const { data, error } = await supabase.from("areas_peca").select("*").eq("filial_id", filial!).order("ordem");
      if (error) throw new Error(error.message);
      return (data ?? []) as Area[];
    },
  });
}

/** categoria → área (id). Grupos fora do mapa = "Sem área". */
export function useGrupoArea() {
  const filial = useFilialAtual();
  return useQuery({
    queryKey: ["grupo-area", filial],
    staleTime: 5 * 60_000, enabled: !!filial,
    queryFn: async () => {
      const { data, error } = await supabase.from("grupo_area").select("categoria,area_id").eq("filial_id", filial!);
      if (error) throw new Error(error.message);
      return new Map((data ?? []).map((g) => [g.categoria, g.area_id] as const));
    },
  });
}

/** itens / saldo / valor a custo por grupo, área ou marca (RPC estoque_por_dimensao) */
export function useEstoquePorDimensao(dim: "grupo" | "area" | "marca") {
  return useQuery({
    queryKey: ["estoque-dimensao", dim],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("estoque_por_dimensao", { p_dim: dim });
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as LinhaDimensao[]).map((l) => ({
        ...l, itens: Number(l.itens), itens_estoque_nao_informado: Number(l.itens_estoque_nao_informado),
        saldo: Number(l.saldo), valor_custo: Number(l.valor_custo),
      }));
    },
  });
}

/** listas para selects/autocomplete (grupos e marcas que já existem) */
export function useGruposEMarcas() {
  const g = useEstoquePorDimensao("grupo");
  const m = useEstoquePorDimensao("marca");
  return {
    grupos: (g.data ?? []).map((l) => l.chave).filter((c) => c !== "Sem grupo").sort(),
    marcas: (m.data ?? []).map((l) => l.chave).filter((c) => c !== "Sem marca").sort(),
    isLoading: g.isLoading || m.isLoading,
  };
}

export function useGruposSemArea(enabled = true) {
  return useQuery({
    queryKey: ["grupos-sem-area"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("grupos_sem_area");
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<{ categoria: string; pecas: number }>;
    },
  });
}

export function useAtribuirArea() {
  const qc = useQueryClient();
  const filial = useFilialAtual();
  return useMutation({
    mutationFn: async (p: { categoria: string; areaId: string }) => {
      const { error } = await supabase.from("grupo_area").upsert({ filial_id: filial, categoria: p.categoria, area_id: p.areaId } as never, { onConflict: "filial_id,categoria" });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Área atribuída ao grupo.");
      await Promise.all(["grupos-sem-area", "grupo-area", "estoque-dimensao"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : String(e)),
  });
}

/** NCM guardado só com dígitos (como veio da planilha, mantendo zeros); exibido como 0000.00.00 */
export function formatarNcm(v: string | null | undefined): string {
  const d = (v ?? "").replace(/\D/g, "").slice(0, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}.${d.slice(4)}`;
  return `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}`;
}
