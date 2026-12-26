// FEAT-OS-STATUS-001 — selo do status configurado (nome e cor) e troca de etapa dentro da mesma fase.
// Mudar de FASE continua nos botões da OS / cronômetro / pátio; aqui só se escolhe a etapa da fase atual.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { corTexto, etapasDaFase, statusEfetivo, useStatusConfig, type TipoStatus } from "@/hooks/useStatusConfig";
import { supabase } from "@/lib/supabase";

interface Props {
  tipo: TipoStatus;
  /** linha da OS (tipo os) ou do serviço (tipo servico) */
  id: string;
  fase: string;
  statusConfigId: string | null | undefined;
  podeEditar: boolean;
  /** chaves de cache a atualizar depois de salvar */
  invalidar: unknown[][];
  tamanho?: "sm" | "md";
}

export function EtapaStatus({ tipo, id, fase, statusConfigId, podeEditar, invalidar, tamanho = "md" }: Props) {
  const { data } = useStatusConfig();
  const qc = useQueryClient();
  const [salvando, setSalvando] = useState(false);
  const atual = statusEfetivo(data, tipo, fase, statusConfigId);
  const opcoes = etapasDaFase(data, tipo, fase);
  const nome = atual?.nome ?? fase;
  const cor = atual?.cor ?? "#64748b";
  const cls = tamanho === "sm" ? "px-1.5 py-0.5 text-xs sm:text-[11px]" : "px-2 py-0.5 text-xs";

  const trocar = async (novoId: string) => {
    const alvo = opcoes.find((c) => c.id === novoId);
    if (!alvo || alvo.id === atual?.id) return;
    setSalvando(true);
    const tabela = tipo === "os" ? "ordens_servico" : "os_servicos";
    const { error } = await supabase.from(tabela).update({ status_config_id: alvo.padrao ? null : alvo.id } as never).eq("id", id);
    setSalvando(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Status: ${alvo.nome}`);
    await Promise.all([...invalidar.map((k) => qc.invalidateQueries({ queryKey: k })), qc.invalidateQueries({ queryKey: ["patio"] })]);
  };

  if (!podeEditar || opcoes.length <= 1) {
    return <span className={`inline-block rounded font-medium ${cls}`} style={{ background: cor, color: corTexto(cor) }} data-etapa={nome}>{nome}</span>;
  }
  return (
    <select aria-label={tipo === "os" ? "Status da OS" : "Status do serviço"} disabled={salvando} value={atual?.id ?? ""}
      onChange={(e) => void trocar(e.target.value)} data-etapa={nome}
      className={`rounded border-0 font-medium ${cls}`} style={{ background: cor, color: corTexto(cor) }}>
      {opcoes.map((c) => <option key={c.id} value={c.id} style={{ background: "#fff", color: "#111" }}>{c.nome}</option>)}
    </select>
  );
}
