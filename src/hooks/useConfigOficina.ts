import { useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ConfigOficina } from "@/types/database";
import { useSupabaseQuery } from "./useSupabaseQuery";

export function useConfigOficina() {
  const query = useSupabaseQuery<ConfigOficina | null>(
    ["config_oficina"],
    () => supabase.from("config_oficina").select("*").limit(1).maybeSingle(),
    { staleTime: 5 * 60 * 1000, retry: false },
  );

  const custoHoraTecnica = useMemo(() => {
    const config = query.data;
    if (!config) return 0;
    if (config.custo_hora_tecnica) return config.custo_hora_tecnica;
    const horas = config.horas_produtivas_mes || 1;
    return config.custo_fixo_mensal / horas;
  }, [query.data]);

  return { ...query, config: query.data ?? null, custoHoraTecnica };
}
