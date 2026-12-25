// USO-001 — uso do mês da oficina (notas, consultas, usuários) e avisos de limite. Fonte: meu_uso() (migration 085).
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

export interface UsoMes {
  mes: string; plano?: string;
  notas?: number; limite_notas?: number; excedente_notas?: number;
  consultas?: number; consultas_placa?: number; consultas_documento?: number; limite_consultas?: number; excedente_consultas?: number;
  usuarios_ativos?: number; limite_usuarios?: number | null;
  historico?: UsoMes[];
}
export interface AvisoUso { chave: string; texto: string; nivel: "atencao" | "limite" }

/** avisos em 80% e 100% (notas e consultas). Usuários no limite é normal e aparece só na tela Meu plano. */
export function avisosDeUso(u: UsoMes | null | undefined): AvisoUso[] {
  if (!u) return [];
  const out: AvisoUso[] = [];
  const conta = (chave: string, nome: string, usado = 0, limite = 0) => {
    if (!limite) return;
    const pct = usado / limite;
    if (pct >= 1) out.push({ chave, nivel: "limite", texto: `${nome}: ${usado} de ${limite} no mês. O que passar do limite entra na próxima fatura.` });
    else if (pct >= 0.8) out.push({ chave, nivel: "atencao", texto: `${nome}: ${usado} de ${limite} no mês (${Math.round(pct * 100)}%).` });
  };
  conta("notas", "Notas fiscais", u.notas, u.limite_notas);
  conta("consultas", "Consultas de placa e CPF/CNPJ", u.consultas, u.limite_consultas);
  return out;
}

export function useUso() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["meu_uso", user?.id], enabled: !!user, staleTime: 5 * 60_000, retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("meu_uso" as never);
      if (error) throw new Error(error.message);
      return (data ?? null) as unknown as UsoMes | null;
    },
  });
}

export const nomeMes = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
