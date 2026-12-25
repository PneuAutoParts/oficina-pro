// PLANO-GATE-001 — plano da oficina logada (assinaturas, migration 084). Só leitura: quem muda é a Plataforma.
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { planoLiberaRota, type PlanoId } from "@/lib/planos";

export interface MeuPlano {
  plano: PlanoId; periodo: "mensal" | "anual" | null; status: "teste" | "ativa" | "atrasada" | "cancelada";
  inicio: string | null; proximo_vencimento: string | null;
  limite_usuarios: number | null; limite_notas: number; limite_consultas: number; usuarios_ativos: number;
}

export function usePlano() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["meu_plano", user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("meu_plano" as never);
      if (error) throw new Error(error.message);
      return data as unknown as MeuPlano;
    },
  });
  const plano = q.data?.plano ?? null;
  return { ...q, plano, libera: (pathname: string) => planoLiberaRota(pathname, plano) };
}
