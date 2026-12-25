// MT-001 — filial (empresa) em que o usuário está trabalhando. Configurações por empresa filtram por ela.
import { useAuth } from "@/context/AuthContext";

export function useFilialAtual(): string | null {
  const { perfil } = useAuth();
  return (perfil as { filial_id?: string | null } | null)?.filial_id ?? null;
}
