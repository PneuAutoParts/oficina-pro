import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { proximoNumero } from "./useOrcamentos";

export type OSStatus = "aberta" | "em_execucao" | "aguardando_peca" | "concluida" | "faturada" | "cancelada";
export type ServicoStatus = "pendente" | "em_execucao" | "pausado" | "concluido";

export interface OSRow {
  id: string;
  numero: string;
  orcamento_id: string | null;
  cliente_id: string | null;
  veiculo_id: string | null;
  mecanico_id: string | null;
  status: OSStatus;
  data_abertura: string;
  data_prevista: string | null;
  data_conclusao: string | null;
  data_faturamento: string | null;
  total_mao_obra: number;
  total_pecas: number;
  desconto: number;
  total_geral: number;
  tempo_total_estimado: number;
  tempo_total_real: number;
  observacoes: string | null;
  clientes?: { id: string; nome: string; telefone: string | null } | null;
  veiculos?: { id: string; placa: string; marca: string | null; modelo: string | null; is_diesel_leve: boolean } | null;
}

export interface OSServico {
  id: string;
  os_id: string;
  servico_id: string | null;
  nome_servico: string;
  tempo_estimado: number;
  tempo_real: number;
  valor_unitario: number;
  quantidade: number;
  subtotal: number;
  status: ServicoStatus;
  fator_complexidade: number;
  timer_iniciado_em: string | null;
  timer_pausado_em: string | null;
  tempo_acumulado_segundos: number;
  motivo_pausa: string | null;
  ordem: number;
}

export interface OSPeca {
  id: string;
  os_id: string;
  peca_id: string | null;
  nome_peca: string;
  quantidade: number;
  valor_unitario: number;
  subtotal: number;
}

const OS_SELECT = "*, clientes(id,nome,telefone), veiculos(id,placa,marca,modelo,is_diesel_leve)";

export function useOrdens(params: { status?: OSStatus | "todos"; busca?: string; page?: number }) {
  const page = params.page ?? 0;
  const pageSize = 20;
  return useQuery({
    queryKey: ["ordens", params.status, params.busca, page],
    queryFn: async () => {
      let q = supabase
        .from("ordens_servico")
        .select(OS_SELECT, { count: "exact" })
        .order("data_abertura", { ascending: false })
        .range(page * pageSize, page * pageSize + pageSize - 1);
      if (params.status && params.status !== "todos") q = q.eq("status", params.status);
      if (params.busca?.trim()) q = q.ilike("numero", `%${params.busca.trim()}%`);
      const { data, error, count } = await q;
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as unknown as OSRow[], total: count ?? 0 };
    },
  });
}

// FIX: query corrigida — usar .neq() em vez de .not("status","in",...) que retornava 0 resultados
export function useOrdensKanban() {
  return useQuery({
    queryKey: ["ordens-kanban"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ordens_servico")
        .select(OS_SELECT)
        .neq("status", "cancelada")
        .order("data_abertura", { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as OSRow[];
    },
  });
}

export function useOrdem(id: string) {
  return useQuery({
    queryKey: ["ordem", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("ordens_servico").select(OS_SELECT).eq("id", id).single();
      if (error) throw new Error(error.message);
      const { data: servicos } = await supabase.from("os_servicos").select("*").eq("os_id", id).order("ordem");
      const { data: pecas } = await supabase.from("os_pecas").select("*").eq("os_id", id);
      return {
        os: data as unknown as OSRow,
        servicos: (servicos ?? []) as unknown as OSServico[],
        pecas: (pecas ?? []) as unknown as OSPeca[],
      };
    },
  });
}

export function useAtualizarStatusOS() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OSStatus }) => {
      const extra: Record<string, string> = {};
      if (status === "concluida") extra["data_conclusao"] = new Date().toISOString();
      if (status === "faturada") extra["data_faturamento"] = new Date().toISOString();
      const { error } = await supabase.from("ordens_servico").update({ status, ...extra } as never).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["ordem", vars.id] });
      qc.invalidateQueries({ queryKey: ["ordens-kanban"] });
      qc.invalidateQueries({ queryKey: ["ordens"] });
      toast.success("Status atualizado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export async function faturarOS(osId: string, os: OSRow) {
  const numeroDoc = await proximoNumero("ordens_servico", "CR");
  const { error } = await supabase.from("contas_receber").insert({
    os_id: osId,
    cliente_id: os.cliente_id,
    numero_documento: numeroDoc,
    descricao: `Pagamento ${os.numero}`,
    valor_original: os.total_geral,
    data_vencimento: new Date().toISOString().split("T")[0],
    status: "pendente",
  } as never);
  if (error) throw new Error(error.message);
}

export async function criarOS(payload: {
  cliente_id: string;
  veiculo_id: string;
  mecanico_id?: string;
  tempo_total_estimado: number;
  observacoes?: string;
  servicos: Array<{ servico_id?: string; nome_servico: string; tempo_estimado: number; valor_unitario: number; quantidade: number; subtotal: number; fator_complexidade: number }>;
  pecas: Array<{ peca_id?: string; nome_peca: string; quantidade: number; valor_unitario: number; subtotal: number }>;
}) {
  const numero = await proximoNumero("ordens_servico", "OS");
  const total_mao_obra = payload.servicos.reduce((s, i) => s + i.subtotal, 0);
  const total_pecas = payload.pecas.reduce((s, i) => s + i.subtotal, 0);
  const data_prevista = new Date();
  data_prevista.setDate(data_prevista.getDate() + Math.ceil((payload.tempo_total_estimado / 8) * 1.4));

  const { data: os, error } = await supabase.from("ordens_servico").insert({
    numero,
    cliente_id: payload.cliente_id,
    veiculo_id: payload.veiculo_id,
    mecanico_id: payload.mecanico_id ?? null,
    status: "aberta",
    total_mao_obra,
    total_pecas,
    desconto: 0,
    total_geral: total_mao_obra + total_pecas,
    tempo_total_estimado: payload.tempo_total_estimado,
    tempo_total_real: 0,
    observacoes: payload.observacoes ?? null,
    data_prevista: data_prevista.toISOString(),
  } as never).select("id").single();
  if (error) throw new Error(error.message);
  const osId = (os as { id: string }).id;

  if (payload.servicos.length) {
    const { error: es } = await supabase.from("os_servicos").insert(
      payload.servicos.map((s, i) => ({ ...s, os_id: osId, status: "pendente", tempo_real: 0, tempo_acumulado_segundos: 0, ordem: i })) as never
    );
    if (es) throw new Error(es.message);
  }
  if (payload.pecas.length) {
    const { error: ep } = await supabase.from("os_pecas").insert(
      payload.pecas.map((p) => ({ ...p, os_id: osId })) as never
    );
    if (ep) throw new Error(ep.message);
  }
  return osId;
}
