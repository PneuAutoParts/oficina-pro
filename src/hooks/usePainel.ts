// FEAT-DASH-001 — painel por perfil: catálogo de blocos, blocos do usuário, dados e configuração por empresa.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import type { UserRole } from "@/types/database";

export interface BlocoCatalogo { id: string; titulo: string; grupo: string; financeiro: boolean; papeis: UserRole[]; padrao: UserRole[] }
export type PainelDados = Record<string, unknown> & { _blocos?: string[]; _hoje?: string };

const rpc = supabase.rpc.bind(supabase) as unknown as (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;

export function useCatalogoPainel() {
  return useQuery({
    queryKey: ["painel_catalogo"], staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await rpc("painel_catalogo");
      if (error) throw new Error(error.message);
      return (data ?? []) as BlocoCatalogo[];
    },
  });
}

export function useMeusBlocos() {
  const { role } = useAuth();
  return useQuery({
    queryKey: ["painel_meus_blocos", role], enabled: !!role,
    queryFn: async () => {
      const { data, error } = await rpc("painel_meus_blocos");
      if (error) throw new Error(error.message);
      return (data ?? []) as string[];
    },
  });
}

export function usePainelDados(blocos: string[] | undefined, inicio: string, fim: string) {
  return useQuery({
    queryKey: ["painel_dados", blocos, inicio, fim], enabled: !!blocos && blocos.length > 0,
    refetchInterval: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await rpc("painel_dados", { p_blocos: blocos, p_inicio: inicio, p_fim: fim });
      if (error) throw new Error(error.message);
      return (data ?? {}) as PainelDados;
    },
  });
}

/** configuração da empresa: papel → blocos (só os papéis que já foram salvos; os demais seguem o padrão) */
export function usePainelConfig() {
  const { perfil } = useAuth();
  const filial = (perfil as { filial_id?: string | null } | null)?.filial_id ?? null;
  return useQuery({
    queryKey: ["painel_config", filial], enabled: !!filial,
    queryFn: async () => {
      const [cfg, meta] = await Promise.all([
        supabase.from("painel_config" as never).select("papel,blocos").eq("filial_id", filial!),
        supabase.from("painel_metas" as never).select("meta_faturamento").eq("filial_id", filial!).maybeSingle(),
      ]);
      if (cfg.error) throw new Error(cfg.error.message);
      const porPapel: Partial<Record<UserRole, string[]>> = {};
      for (const r of (cfg.data ?? []) as Array<{ papel: UserRole; blocos: string[] }>) porPapel[r.papel] = r.blocos;
      return { filial: filial!, porPapel, meta: ((meta.data as { meta_faturamento: number | null } | null)?.meta_faturamento ?? null) as number | null };
    },
  });
}

export function useSalvarPainelConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ filial, porPapel, meta }: { filial: string; porPapel: Partial<Record<UserRole, string[]>>; meta: number | null }) => {
      const linhas = Object.entries(porPapel).map(([papel, blocos]) => ({ filial_id: filial, papel, blocos }));
      if (linhas.length) {
        const { error } = await supabase.from("painel_config" as never).upsert(linhas as never, { onConflict: "filial_id,papel" });
        if (error) throw new Error(error.message);
      }
      const { error: e2 } = await supabase.from("painel_metas" as never).upsert({ filial_id: filial, meta_faturamento: meta, updated_at: new Date().toISOString() } as never, { onConflict: "filial_id" });
      if (e2) throw new Error(e2.message);
    },
    onSuccess: () => Promise.all(["painel_config", "painel_meus_blocos", "painel_dados"].map((k) => qc.invalidateQueries({ queryKey: [k] }))),
  });
}
