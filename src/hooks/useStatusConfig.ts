// FEAT-OS-STATUS-001 — status configuráveis da OS e dos serviços (tabela os_status_config, migration 040).
// Cada status pertence a uma FASE (o status fixo gravado em ordens_servico.status / os_servicos.status).
// status_config_id nulo = o status padrão da fase.
import { useQuery } from "@tanstack/react-query";
import { useFilialAtual } from "@/hooks/useFilialAtual";
import { supabase } from "@/lib/supabase";

export type TipoStatus = "os" | "servico";

export interface StatusConfig {
  id: string;
  tipo: TipoStatus;
  nome: string;
  cor: string;
  fase: string;
  ordem: number;
  ativo: boolean;
  padrao: boolean;
}

/** fases fixas, na ordem do fluxo; nome usado quando se fala da fase em si */
export const FASES: Record<TipoStatus, { fase: string; nome: string; ajuda: string }[]> = {
  os: [
    { fase: "aberta", nome: "Aberta", ajuda: "carro chegou, OS aberta, ainda sem execução" },
    { fase: "aguardando_aprovacao", nome: "Aguardando aprovação", ajuda: "orçamento/diagnóstico esperando o cliente" },
    { fase: "em_execucao", nome: "Em execução", ajuda: "serviço sendo feito" },
    { fase: "aguardando_peca", nome: "Aguardando peça", ajuda: "parado esperando peça (pausa o cronômetro)" },
    { fase: "concluida", nome: "Concluída", ajuda: "pronto, aguardando retirada/faturamento" },
    { fase: "faturada", nome: "Faturada", ajuda: "faturada (sai do pátio; gera o contas a receber pela OS)" },
    { fase: "cancelada", nome: "Cancelada", ajuda: "cancelada (sai do pátio)" },
  ],
  servico: [
    { fase: "pendente", nome: "Pendente", ajuda: "ainda não começou" },
    { fase: "em_execucao", nome: "Em execução", ajuda: "cronômetro rodando" },
    { fase: "pausado", nome: "Pausado", ajuda: "parado (cronômetro pausado)" },
    { fase: "concluido", nome: "Concluído", ajuda: "terminado" },
    { fase: "cancelado", nome: "Cancelado", ajuda: "não será feito" },
  ],
};

/** fases que contam como "carro no pátio" */
export const FASES_PATIO = ["aberta", "aguardando_aprovacao", "em_execucao", "aguardando_peca", "concluida"];

export function useStatusConfig() {
  const filial = useFilialAtual(); // MT-001: status são de cada empresa
  return useQuery({
    queryKey: ["os_status_config", filial],
    staleTime: 60_000, enabled: !!filial,
    queryFn: async () => {
      const { data, error } = await supabase.from("os_status_config").select("id,tipo,nome,cor,fase,ordem,ativo,padrao")
        .eq("filial_id", filial!).order("ordem").order("nome");
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as StatusConfig[];
    },
  });
}

/** status efetivo: o configurado, ou o padrão da fase */
export function statusEfetivo(configs: StatusConfig[] | undefined, tipo: TipoStatus, fase: string, statusConfigId: string | null | undefined): StatusConfig | null {
  const lista = configs ?? [];
  if (statusConfigId) {
    const c = lista.find((x) => x.id === statusConfigId);
    if (c) return c;
  }
  return lista.find((x) => x.tipo === tipo && x.fase === fase && x.padrao) ?? null;
}

/** status ativos de uma fase (para escolher a etapa dentro da fase) */
export function etapasDaFase(configs: StatusConfig[] | undefined, tipo: TipoStatus, fase: string): StatusConfig[] {
  return (configs ?? []).filter((c) => c.tipo === tipo && c.fase === fase && c.ativo).sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
}

/** texto legível com contraste sobre a cor do status */
export function corTexto(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  // A11Y-001: escolhe branco ou escuro pelo contraste real (WCAG), não por brilho aproximado
  const lin = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const comBranco = 1.05 / (L + 0.05), comEscuro = (L + 0.05) / (0.0137 + 0.05); // #111827 tem luminância ≈ 0,0137
  if (comBranco >= 4.5 && comBranco >= comEscuro) return "#ffffff";
  if (comEscuro >= 4.5) return "#111827";
  // VISUAL-V5: cores médias (ex.: roxo #8b5cf6) não chegam a 4,5:1 nem com branco nem com cinza-escuro → preto
  return (L + 0.05) / 0.05 >= comBranco ? "#000000" : "#ffffff";
}
