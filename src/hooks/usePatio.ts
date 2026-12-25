// FEAT-OS-STATUS-001 — dados do pátio: OS no pátio (fases aberta → concluída), com o tempo no status atual
// (os_status_historico) e o andamento dos serviços. Só OS criadas no sistema (histórico importado fica fora).
import { useQuery } from "@tanstack/react-query";
import { FASES_PATIO } from "@/hooks/useStatusConfig";
import { supabase } from "@/lib/supabase";
import type { OSRow } from "@/hooks/useOrdens";

export interface OSPatio extends OSRow {
  status_config_id: string | null;
  os_servicos: Array<{ status: string }> | null;
  /** quando entrou no status atual (fase ou etapa) */
  desde: string;
}

export function usePatio() {
  return useQuery({
    queryKey: ["patio"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ordens_servico")
        .select("*, clientes(id,nome,telefone), veiculos(id,placa,marca,modelo,is_diesel_leve,tipo_veiculo), os_servicos(status)")
        .is("origem", null)
        .in("status", FASES_PATIO)
        .order("data_abertura", { ascending: true })
        .limit(300);
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as unknown as Array<Omit<OSPatio, "desde">>;
      const ids = rows.map((r) => r.id);
      const desde = new Map<string, string>();
      if (ids.length) {
        const { data: hist, error: eh } = await supabase.from("os_status_historico").select("os_id,entrou_em")
          .in("os_id", ids).order("entrou_em", { ascending: false }).limit(5000);
        if (eh) throw new Error(eh.message);
        for (const h of (hist ?? []) as Array<{ os_id: string; entrou_em: string }>) if (!desde.has(h.os_id)) desde.set(h.os_id, h.entrou_em);
      }
      return rows.map((r) => ({ ...r, desde: desde.get(r.id) ?? r.data_abertura })) as OSPatio[];
    },
  });
}

/** "há 25 min", "há 3 h", "há 2 d" */
export function tempoDesde(iso: string, agora = Date.now()): { texto: string; horas: number } {
  const min = Math.max(0, Math.floor((agora - new Date(iso).getTime()) / 60000));
  const horas = min / 60;
  if (min < 60) return { texto: `há ${min} min`, horas };
  if (horas < 24) return { texto: `há ${Math.floor(horas)} h`, horas };
  return { texto: `há ${Math.floor(horas / 24)} d`, horas };
}
