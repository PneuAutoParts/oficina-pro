// FEAT-MKT-005 — clientes novos: primeira visita (OS) no período, quanto voltaram, há quanto tempo não voltam,
// último contato de marketing e última nota NPS. Filtros rápidos (ano, mês, 1/3/6 meses) e exportação para envio.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { telefoneWhatsapp } from "@/lib/compartilhar";

export interface ClienteNovo {
  cliente_id: string; nome: string; tipo_pessoa: string | null; telefone: string | null; email: string | null;
  primeira_visita: string; ultima_visita: string; visitas: number; gasto: number; dias_sem_voltar: number;
  primeiro_servico: string | null; placa: string | null; veiculo: string | null; ultimo_contato: string | null; nps: number | null;
}

export function useClientesNovos(ano: number) {
  return useQuery({
    queryKey: ["clientes-novos", ano],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("marketing_clientes_novos", { p_inicio: `${ano}-01-01`, p_fim: `${ano}-12-31` });
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as ClienteNovo[]).map((c) => ({
        ...c, visitas: Number(c.visitas), gasto: Number(c.gasto ?? 0), dias_sem_voltar: Number(c.dias_sem_voltar), nps: c.nps == null ? null : Number(c.nps),
      }));
    },
  });
}

/** faixas rápidas de "não voltou há" (dias), iguais às das campanhas de cliente novo (sem sobreposição:
 *  o mesmo cliente não cai em duas campanhas) */
export const FAIXAS_SEM_VOLTAR = [
  { id: "1m", rotulo: "1 a 3 meses", dias: 30, ate: 89 },
  { id: "3m", rotulo: "3 a 6 meses", dias: 90, ate: 179 },
  { id: "6m", rotulo: "6 meses+", dias: 180, ate: null },
] as const;
export const naFaixa = (dias: number, f: { dias: number; ate: number | null }) => dias >= f.dias && (f.ate == null || dias <= f.ate);

/** baixa CSV (Excel em português: ";" e BOM) com nome, celular no formato do WhatsApp e a mensagem pronta */
export function exportarClientesCsv(nomeArquivo: string, linhas: Array<{ c: ClienteNovo; mensagem: string }>, ddi: string) {
  const esc = (v: unknown) => {
    const t = v == null ? "" : String(v);
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const cab = ["Nome", "WhatsApp", "Telefone cadastrado", "Tipo", "Primeira visita", "Última visita", "Visitas", "Dias sem voltar", "Total gasto", "Primeiro serviço", "Veículo", "Placa", "E-mail", "Último contato", "NPS", "Mensagem"];
  const br = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");
  const corpo = linhas.map(({ c, mensagem }) => [
    c.nome, telefoneWhatsapp(c.telefone, ddi) ?? "", c.telefone ?? "", c.tipo_pessoa === "juridica" ? "Empresa" : "Pessoa física",
    br(c.primeira_visita), br(c.ultima_visita), c.visitas, c.dias_sem_voltar, c.gasto.toFixed(2).replace(".", ","),
    c.primeiro_servico ?? "", c.veiculo ?? "", c.placa ?? "", c.email ?? "", br(c.ultimo_contato), c.nps ?? "", mensagem,
  ].map(esc).join(";"));
  const url = URL.createObjectURL(new Blob(["\uFEFF" + [cab.join(";"), ...corpo].join("\n")], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a"); a.href = url; a.download = nomeArquivo; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** registra os exportados como "enviados" numa campanha, para medir quem voltou (até 500 por vez) */
export async function registrarEnviosEmLote(filialId: string, regraId: string, clientes: ClienteNovo[]) {
  const linhas = clientes.slice(0, 500).map((c) => ({ filial_id: filialId, regra_id: regraId, cliente_id: c.cliente_id, acao: "enviado" as const }));
  if (!linhas.length) return 0;
  const { error } = await supabase.from("marketing_envios").insert(linhas);
  if (error) throw new Error(error.message);
  return linhas.length;
}
