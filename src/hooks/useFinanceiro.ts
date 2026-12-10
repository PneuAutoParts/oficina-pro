import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchAll } from "@/lib/fetchAll";
import { supabase } from "@/lib/supabase";
import { searchMulti } from "@/lib/search"; // BUG-BUSCA-001: faltava o import (erro ao buscar)
import { toast } from "sonner";

// ─── TIPOS ────────────────────────────────────────────────────────────────────

export type StatusReceber = "pendente" | "pago" | "parcial" | "atrasado" | "cancelado";
export type StatusPagar = "pendente" | "pago" | "parcial" | "atrasado" | "cancelado";
export type FormaPagamento = "dinheiro" | "pix" | "debito" | "credito" | "boleto" | "transferencia" | "cheque" | "parcelado";
export type CategoriaPagar =
  | "fornecedor" | "salario" | "encargo" | "aluguel" | "energia" | "agua"
  | "internet" | "contabilidade" | "imposto" | "marketing" | "manutencao"
  | "software" | "seguro" | "outros";

export interface ContaReceber {
  id: string;
  os_id: string | null;
  cliente_id: string;
  numero_documento: string;
  descricao: string;
  valor_original: number;
  valor_desconto: number;
  valor_juros: number;
  valor_multa: number;
  valor_pago: number;
  valor_saldo: number;
  data_emissao: string;
  data_vencimento: string;
  data_pagamento: string | null;
  status: StatusReceber;
  forma_pagamento: FormaPagamento | null;
  numero_parcela: number;
  total_parcelas: number;
  observacoes: string | null;
  clientes?: { id: string; nome: string; telefone: string | null } | null;
  ordens_servico?: { id: string; numero: string } | null;
}

export interface ContaPagar {
  id: string;
  numero_documento: string;
  descricao: string;
  categoria: CategoriaPagar;
  favorecido: string;
  valor_original: number;
  valor_desconto: number;
  valor_juros: number;
  valor_multa: number;
  valor_pago: number;
  valor_saldo: number;
  data_emissao: string;
  data_vencimento: string;
  data_pagamento: string | null;
  status: StatusPagar;
  forma_pagamento: string | null;
  recorrente: boolean;
  periodicidade: string | null;
  observacoes: string | null;
}

export interface MovimentacaoCaixa {
  id: string;
  tipo: "entrada" | "saida" | "transferencia";
  categoria: string;
  descricao: string;
  valor: number;
  origem: "caixa" | "banco" | "pix";
  data_movimentacao: string;
  observacoes: string | null;
  conta_receber_id: string | null;
  conta_pagar_id: string | null;
  os_id: string | null;
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────

export function statusVencimento(dataVencimento: string | null | undefined, status: string) {
  if (!dataVencimento) return "ok";
  if (status === "pago" || status === "cancelado") return "ok";
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const venc = new Date(dataVencimento);
  venc.setHours(0, 0, 0, 0);
  const diff = Math.floor((venc.getTime() - hoje.getTime()) / 86400000);
  if (diff < 0) return "atrasado";
  if (diff === 0) return "hoje";
  if (diff <= 3) return "proximo";
  return "ok";
}

export const FORMAS_PAGAMENTO: { value: FormaPagamento; label: string }[] = [
  { value: "dinheiro", label: "Dinheiro" },
  { value: "pix", label: "PIX" },
  { value: "debito", label: "Débito" },
  { value: "credito", label: "Crédito" },
  { value: "boleto", label: "Boleto" },
  { value: "transferencia", label: "Transferência" },
  { value: "cheque", label: "Cheque" },
  { value: "parcelado", label: "Parcelado" },
];

export const CATEGORIAS_PAGAR: { value: CategoriaPagar; label: string }[] = [
  { value: "fornecedor", label: "Fornecedor" },
  { value: "salario", label: "Salário" },
  { value: "encargo", label: "Encargo" },
  { value: "aluguel", label: "Aluguel" },
  { value: "energia", label: "Energia" },
  { value: "agua", label: "Água" },
  { value: "internet", label: "Internet/Telefone" },
  { value: "contabilidade", label: "Contabilidade" },
  { value: "imposto", label: "Imposto" },
  { value: "marketing", label: "Marketing" },
  { value: "manutencao", label: "Manutenção" },
  { value: "software", label: "Software" },
  { value: "seguro", label: "Seguro" },
  { value: "outros", label: "Outros" },
];

// ─── CONTAS A RECEBER ─────────────────────────────────────────────────────────

export function useContasReceber(params: {
  status?: StatusReceber | "todos";
  busca?: string;
  page?: number;
}) {
  const page = params.page ?? 0;
  const pageSize = 20;
  return useQuery({
    queryKey: ["contas-receber", params.status, params.busca, page],
    queryFn: async () => {
      let q = supabase
        .from("contas_receber")
        .select("*, clientes(id,nome,telefone), ordens_servico(id,numero)", { count: "exact" })
        .order("data_vencimento", { ascending: true })
        .range(page * pageSize, page * pageSize + pageSize - 1);
      if (params.status && params.status !== "todos") q = q.eq("status", params.status);
      if (params.busca?.trim()) {
        q = q.or(searchMulti(["numero_documento", "descricao"], params.busca));
      }
      const { data, error, count } = await q;
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as unknown as ContaReceber[], total: count ?? 0 };
    },
  });
}

export function useSaldoReceber() {
  return useQuery({
    queryKey: ["saldo-receber"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contas_receber")
        .select("valor_saldo, status, data_vencimento")
        .not("status", "in", "(cancelado,pago)");
      if (error) throw new Error(error.message);
      const rows = data ?? [];
      const total = rows.reduce((s, r) => s + (r.valor_saldo ?? 0), 0);
      const atrasado = rows
        .filter((r) => statusVencimento(r.data_vencimento, r.status as StatusReceber) === "atrasado")
        .reduce((s, r) => s + (r.valor_saldo ?? 0), 0);
      const hoje = rows
        .filter((r) => statusVencimento(r.data_vencimento, r.status as StatusReceber) === "hoje")
        .reduce((s, r) => s + (r.valor_saldo ?? 0), 0);
      return { total, atrasado, hoje, quantidade: rows.length };
    },
  });
}

export function useBaixarReceber() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      id: string;
      valorPago: number;
      formaPagamento: FormaPagamento;
      dataPagamento: string;
      observacoes?: string;
      valorOriginal: number;
    }) => {
      const status: StatusReceber =
        params.valorPago >= params.valorOriginal ? "pago" : "parcial";
      const { error } = await supabase
        .from("contas_receber")
        .update({
          valor_pago: params.valorPago,
          forma_pagamento: params.formaPagamento,
          data_pagamento: params.dataPagamento,
          status,
          observacoes: params.observacoes ?? null,
        } as never)
        .eq("id", params.id);
      if (error) throw new Error(error.message);
      await supabase.from("movimentacoes_caixa").insert({
        tipo: "entrada",
        categoria: "servicos",
        descricao: `Recebimento — ${params.id}`,
        valor: params.valorPago,
        origem: params.formaPagamento === "pix" ? "pix" :
          params.formaPagamento === "transferencia" ? "banco" : "caixa",
        conta_receber_id: params.id,
        data_movimentacao: new Date().toISOString(),
      } as never);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contas-receber"] });
      qc.invalidateQueries({ queryKey: ["saldo-receber"] });
      qc.invalidateQueries({ queryKey: ["movimentacoes-caixa"] });
      qc.invalidateQueries({ queryKey: ["saldo-caixa"] });
      toast.success("Baixa registrada com sucesso!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

// ─── CONTAS A PAGAR ───────────────────────────────────────────────────────────

export function useContasPagar(params: {
  status?: StatusPagar | "todos";
  categoria?: CategoriaPagar | "todos";
  busca?: string;
  page?: number;
}) {
  const page = params.page ?? 0;
  const pageSize = 20;
  return useQuery({
    queryKey: ["contas-pagar", params.status, params.categoria, params.busca, page],
    queryFn: async () => {
      let q = supabase
        .from("contas_pagar")
        .select("*", { count: "exact" })
        .order("data_vencimento", { ascending: true })
        .range(page * pageSize, page * pageSize + pageSize - 1);
      if (params.status && params.status !== "todos") q = q.eq("status", params.status);
      if (params.categoria && params.categoria !== "todos") q = q.eq("categoria", params.categoria);
      // só filtra quando há busca (antes filtrava sempre, inclusive com texto vazio)
      if (params.busca?.trim()) q = q.or(searchMulti(["descricao", "favorecido"], params.busca));
      const { data, error, count } = await q;
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as unknown as ContaPagar[], total: count ?? 0 };
    },
  });
}

export function useSaldoPagar() {
  return useQuery({
    queryKey: ["saldo-pagar"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contas_pagar")
        .select("valor_saldo, status, data_vencimento")
        .not("status", "in", "(cancelado,pago)");
      if (error) throw new Error(error.message);
      const rows = data ?? [];
      const total = rows.reduce((s, r) => s + (r.valor_saldo ?? 0), 0);
      const atrasado = rows
        .filter((r) => statusVencimento(r.data_vencimento, r.status as StatusPagar) === "atrasado")
        .reduce((s, r) => s + (r.valor_saldo ?? 0), 0);
      return { total, atrasado, quantidade: rows.length };
    },
  });
}

export function useCriarContaPagar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      numero_documento: string;
      descricao: string;
      categoria: CategoriaPagar;
      favorecido: string;
      valor_original: number;
      data_vencimento: string;
      recorrente: boolean;
      periodicidade: string | null;
      observacoes?: string;
    }) => {
      const { error } = await supabase.from("contas_pagar").insert({
        ...payload,
        valor_pago: 0,
        valor_desconto: 0,
        valor_juros: 0,
        valor_multa: 0,
        status: "pendente",
      } as never);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contas-pagar"] });
      qc.invalidateQueries({ queryKey: ["saldo-pagar"] });
      toast.success("Conta a pagar criada!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useBaixarPagar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      id: string;
      valorPago: number;
      formaPagamento: string;
      dataPagamento: string;
      recorrente: boolean;
      periodicidade: string | null;
      descricao: string;
      categoria: CategoriaPagar;
      favorecido: string;
      valorOriginal: number;
    }) => {
      const status: StatusPagar =
        params.valorPago >= params.valorOriginal ? "pago" : "parcial";
      const { error } = await supabase
        .from("contas_pagar")
        .update({ valor_pago: params.valorPago, forma_pagamento: params.formaPagamento, data_pagamento: params.dataPagamento, status } as never)
        .eq("id", params.id);
      if (error) throw new Error(error.message);
      await supabase.from("movimentacoes_caixa").insert({
        tipo: "saida", categoria: params.categoria, descricao: params.descricao,
        valor: params.valorPago, origem: "caixa", conta_pagar_id: params.id,
        data_movimentacao: new Date().toISOString(),
      } as never);
      if (params.recorrente && params.periodicidade && status === "pago") {
        const proxVenc = new Date(params.dataPagamento);
        const meses: Record<string, number> = { mensal: 1, bimestral: 2, trimestral: 3, semestral: 6, anual: 12 };
        proxVenc.setMonth(proxVenc.getMonth() + (meses[params.periodicidade] ?? 1));
        await supabase.from("contas_pagar").insert({
          numero_documento: `AUTO-${Date.now()}`, descricao: params.descricao,
          categoria: params.categoria, favorecido: params.favorecido,
          valor_original: params.valorOriginal, valor_pago: 0, valor_desconto: 0,
          valor_juros: 0, valor_multa: 0,
          data_vencimento: proxVenc.toISOString().slice(0, 10),
          status: "pendente", recorrente: true, periodicidade: params.periodicidade,
        } as never);
        toast.info("Próxima parcela gerada automaticamente.");
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contas-pagar"] });
      qc.invalidateQueries({ queryKey: ["saldo-pagar"] });
      qc.invalidateQueries({ queryKey: ["movimentacoes-caixa"] });
      qc.invalidateQueries({ queryKey: ["saldo-caixa"] });
      toast.success("Pagamento registrado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

// ─── CAIXA ────────────────────────────────────────────────────────────────────

export function useMovimentacoesCaixa(params: {
  origem?: "caixa" | "banco" | "pix" | "todos";
  tipo?: "entrada" | "saida" | "todos";
  page?: number;
  dataInicio?: string;
  dataFim?: string;
}) {
  const page = params.page ?? 0;
  const pageSize = 30;
  return useQuery({
    queryKey: ["movimentacoes-caixa", params.origem, params.tipo, params.dataInicio, params.dataFim, page],
    queryFn: async () => {
      let q = supabase
        .from("movimentacoes_caixa")
        .select("*", { count: "exact" })
        .order("data_movimentacao", { ascending: false })
        .range(page * pageSize, page * pageSize + pageSize - 1);
      if (params.origem && params.origem !== "todos") q = q.eq("origem", params.origem);
      if (params.tipo && params.tipo !== "todos") q = q.eq("tipo", params.tipo);
      if (params.dataInicio) q = q.gte("data_movimentacao", params.dataInicio);
      if (params.dataFim) q = q.lte("data_movimentacao", params.dataFim + "T23:59:59");
      const { data, error, count } = await q;
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as unknown as MovimentacaoCaixa[], total: count ?? 0 };
    },
  });
}

export function useSaldoCaixa() {
  return useQuery({
    queryKey: ["saldo-caixa"],
    queryFn: async () => {
      const { data, error } = await supabase.from("movimentacoes_caixa").select("tipo, valor, origem");
      if (error) throw new Error(error.message);
      const rows = data ?? [];
      const calcSaldo = (origem: string) => {
        const ent = rows.filter((r) => r.tipo === "entrada" && r.origem === origem).reduce((s, r) => s + r.valor, 0);
        const sai = rows.filter((r) => r.tipo === "saida" && r.origem === origem).reduce((s, r) => s + r.valor, 0);
        return ent - sai;
      };
      return {
        caixa: calcSaldo("caixa"),
        banco: calcSaldo("banco"),
        pix: calcSaldo("pix"),
        total: rows.filter((r) => r.tipo === "entrada").reduce((s, r) => s + r.valor, 0) -
          rows.filter((r) => r.tipo === "saida").reduce((s, r) => s + r.valor, 0),
      };
    },
  });
}

export function useCriarMovimentacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Omit<MovimentacaoCaixa, "id">) => {
      const { error } = await supabase.from("movimentacoes_caixa").insert(payload as never);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["movimentacoes-caixa"] });
      qc.invalidateQueries({ queryKey: ["saldo-caixa"] });
      toast.success("Movimentação registrada!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

// ─── DRE ─────────────────────────────────────────────────────────────────────

export function useDRE(dataInicio: string, dataFim: string) {
  return useQuery({
    queryKey: ["dre", dataInicio, dataFim],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("gerar_dre", {
        p_data_inicio: dataInicio,
        p_data_fim: dataFim,
      });
      if (error) throw new Error(error.message);
      return data?.[0] ?? null;
    },
    enabled: !!dataInicio && !!dataFim,
  });
}

// ─── KPIs DASHBOARD ───────────────────────────────────────────────────────────

export function useKPIsFinanceiros(mes: string) {
  const [ano = "", m = ""] = mes.split("-");
  const inicio = `${mes}-01`;
  const fim = new Date(parseInt(ano), parseInt(m), 0).toISOString().slice(0, 10);

  return useQuery({
    queryKey: ["kpis-financeiros", mes],
    queryFn: async () => {
      const os = await fetchAll((de, ate) =>
        supabase
          .from("ordens_servico")
          .select("total_geral, tempo_total_estimado, tempo_total_real, veiculo_id")
          .eq("status", "faturada")
          .gte("data_faturamento", inicio)
          .lte("data_faturamento", fim + "T23:59:59")
          .order("id")
          .range(de, ate),
      );
      const faturamento = os.reduce((s, r) => s + Number(r.total_geral ?? 0), 0);
      const ticketMedio = os.length > 0 ? faturamento / os.length : 0;
      const qtdOS = os.length;
      
      const osComTimer = os.filter((r) => (r.tempo_total_real ?? 0) > 0);
      const horasReal = osComTimer.reduce((s, r) => s + (r.tempo_total_real ?? 0), 0);
      const horasEst = osComTimer.reduce((s, r) => s + (r.tempo_total_estimado ?? 0), 0);
      const eficiencia = horasEst > 0 ? Math.min((horasReal / horasEst) * 100, 999) : 0;
      
      const { data: custoData } = await supabase.rpc("calcular_custo_hora_tecnica");
      const custoHora = (custoData as Array<{ custo_hora: number }>)?.[0]?.custo_hora ?? 0;

      const veicData = await fetchAll((de, ate) =>
        supabase
          .from("ordens_servico")
          .select("total_geral, veiculos(is_diesel_leve)")
          .eq("status", "faturada")
          .gte("data_faturamento", inicio)
          .lte("data_faturamento", fim + "T23:59:59")
          .order("id")
          .range(de, ate),
      );

      const veics = veicData as unknown as Array<{ total_geral: number; veiculos: { is_diesel_leve: boolean } | null }>;
      const faturDiesel = veics.filter((r) => r.veiculos?.is_diesel_leve).reduce((s, r) => s + r.total_geral, 0);
      const faturLeve = veics.filter((r) => !r.veiculos?.is_diesel_leve).reduce((s, r) => s + r.total_geral, 0);

      return { faturamento, ticketMedio, qtdOS, custoHora, eficiencia, faturDiesel, faturLeve };
    },
  });
}
