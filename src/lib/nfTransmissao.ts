// NF-EMI-002 — chamadas à Edge Function nf-transmitir (transmitir, consultar, cancelar, chave do provedor).
import { supabase } from "@/lib/supabase";

export type AcaoNF = "transmitir" | "consultar" | "cancelar" | "salvar_chave" | "remover_chave";
export async function nfAcao(acao: AcaoNF, args: Record<string, unknown> = {}): Promise<{ ok: true; resultado?: { status: string; mensagem?: string | null; numero?: string | null } } | { ok: false; erro: string }> {
  const r = await supabase.functions.invoke("nf-transmitir", { body: { acao, ...args } });
  if (r.error) {
    let corpo: { erro?: string } = {};
    try { corpo = await (r.error as { context?: Response }).context!.json(); } catch { /* sem corpo */ }
    return { ok: false, erro: corpo.erro ?? "Não foi possível falar com o servidor de notas." };
  }
  return { ok: true, ...(r.data as object) };
}
