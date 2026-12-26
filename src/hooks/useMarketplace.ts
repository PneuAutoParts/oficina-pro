// MKT-INT-001 — acesso ao app Marketplace (separado). Quem decide é o banco: marketplace_acesso().
// liberado = empresa com marketplace_ativo (liberado pelo admin da plataforma), empresa e usuário ativos,
// e papel super_admin, gerencial ou gestor. Para os demais o botão simplesmente não aparece.
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

export const MARKETPLACE_URL = "https://marketplace-autopecas.vercel.app";

export interface MarketplaceAcesso { empresa_id: string | null; empresa_nome: string | null; role: string | null; liberado: boolean }

export function useMarketplace() {
  const { user, perfil } = useAuth();
  const q = useQuery({
    queryKey: ["marketplace_acesso", user?.id],
    enabled: !!user && !!perfil,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("marketplace_acesso" as never);
      if (error) return null; // nunca atrapalha a tela: sem resposta = sem botão
      const linha = (Array.isArray(data) ? data[0] : data) as MarketplaceAcesso | undefined;
      return linha ?? null;
    },
  });
  return { liberado: q.data?.liberado === true };
}
