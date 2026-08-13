import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { ConfigOficina, PrecificacaoCalculada } from "@/types/database";

async function fetchConfig(): Promise<ConfigOficina | null> {
  const { data, error } = await supabase.from("config_oficina").select("*").limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as ConfigOficina | null) ?? null;
}

async function fetchPrecificacao(): Promise<PrecificacaoCalculada | null> {
  const { data, error } = await supabase.rpc("calcular_custo_hora_tecnica");
  if (error) throw new Error(error.message);
  const rows = data as unknown as PrecificacaoCalculada[] | null;
  return rows?.[0] ?? null;
}

export function useConfigOficina() {
  const queryClient = useQueryClient();

  const configQuery = useQuery({
    queryKey: ["config_oficina"],
    queryFn: fetchConfig,
    staleTime: 60_000,
  });

  const precificacaoQuery = useQuery({
    queryKey: ["precificacao"],
    queryFn: fetchPrecificacao,
    staleTime: 60_000,
  });

  const update = async (values: Partial<ConfigOficina>) => {
    const id = configQuery.data?.id;
    if (!id) throw new Error("Configuração da oficina não encontrada.");
    const { error } = await supabase
      .from("config_oficina")
      .update(values as never)
      .eq("id", id);
    if (error) throw new Error(error.message);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["config_oficina"] }),
      queryClient.invalidateQueries({ queryKey: ["precificacao"] }),
    ]);
  };

  const config = configQuery.data ?? null;
  const precificacao = precificacaoQuery.data ?? null;

  return {
    config,
    precificacao,
    custoHoraTecnica: precificacao?.custo_hora ?? 0,
    valorHoraBase: precificacao?.valor_venda_base ?? 0,
    isLoading: configQuery.isLoading || precificacaoQuery.isLoading,
    error: configQuery.error ?? precificacaoQuery.error,
    refetch: async () => {
      await Promise.all([configQuery.refetch(), precificacaoQuery.refetch()]);
    },
    update,
  };
}
