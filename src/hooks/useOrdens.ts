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
  avulso: boolean;
}

export interface PecaEstoque {
  id: string;
  codigo: string;
  nome: string;
  quantidade_estoque: number;
  quantidade_minima: number;
  valor_custo: number;
  valor_venda: number;
  fornecedor: string | null;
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

// Busca peças no estoque com debounce via query
export function usePecasEstoque(busca: string) {
  return useQuery({
    queryKey: ["pecas-estoque", busca],
    queryFn: async () => {
      let q = supabase
        .from("pecas")
        .select("id,codigo,nome,quantidade_estoque,quantidade_minima,valor_custo,valor_venda,fornecedor")
        .eq("ativo", true)
        .order("nome")
        .limit(50);
      if (busca.trim()) {
        q = q.or(`nome.ilike.%${busca.trim()}%,codigo.ilike.%${busca.trim()}%`);
      }
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as PecaEstoque[];
    },
    enabled: true,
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

// Adicionar peça à OS com integridade de estoque
// Fluxo: peca do estoque → vincula peca_id + decrementa estoque
// Fluxo avulso: sem peca_id → avulso=true, aparece como pendência no relatório
export async function adicionarPecaOS(params: {
  osId: string;
  os: OSRow;
  pecaId: string | null;         // null = avulso
  nomePeca: string;
  quantidade: number;
  valorUnitario: number;
  avulso: boolean;
}) {
  const subtotal = params.valorUnitario * params.quantidade;
  let estoqueDecrementado = false;
  let estoqueAnterior: number | null = null;

  // 1. Verifica estoque disponível se não for avulso
  if (params.pecaId && !params.avulso) {
    const { data: peca, error: epeca } = await supabase
      .from("pecas")
      .select("quantidade_estoque, nome")
      .eq("id", params.pecaId)
      .single();

    if (epeca || !peca) throw new Error("Peça não encontrada no estoque.");

    if (peca.quantidade_estoque < params.quantidade) {
      throw new Error(
        `Estoque insuficiente. Disponível: ${peca.quantidade_estoque} unidade(s).`
      );
    }

    estoqueAnterior = peca.quantidade_estoque;

    // 2. Decrementa estoque
    const { error: edec } = await supabase
      .from("pecas")
      .update({ quantidade_estoque: peca.quantidade_estoque - params.quantidade } as never)
      .eq("id", params.pecaId);

    if (edec) throw new Error("Erro ao atualizar estoque: " + edec.message);
    estoqueDecrementado = true;
  }

  // 3. Insere em os_pecas
  const { error: eins } = await supabase.from("os_pecas").insert({
    os_id: params.osId,
    peca_id: params.pecaId,
    nome_peca: params.nomePeca,
    quantidade: params.quantidade,
    valor_unitario: params.valorUnitario,
    subtotal,
    avulso: params.avulso,
  } as never);

  if (eins) {
    // Se a peça veio do estoque e a inserção falhou, desfaz o decremento.
    if (estoqueDecrementado && params.pecaId && estoqueAnterior !== null) {
      await supabase
        .from("pecas")
        .update({ quantidade_estoque: estoqueAnterior } as never)
        .eq("id", params.pecaId);
    }
    throw new Error("Erro ao adicionar peça: " + eins.message);
  }

  // 4. Recalcula totais da OS
  const novoTotalPecas = params.os.total_pecas + subtotal;
  const { error: etot } = await supabase
    .from("ordens_servico")
    .update({
      total_pecas: novoTotalPecas,
      total_geral: params.os.total_mao_obra + novoTotalPecas - params.os.desconto,
    } as never)
    .eq("id", params.osId);

  if (etot) throw new Error("Erro ao recalcular totais: " + etot.message);
}

// Cadastro rápido de nova peça no estoque + adiciona à OS
export async function cadastrarPecaEAdicionarOS(params: {
  osId: string;
  os: OSRow;
  codigo: string;
  nome: string;
  valorCusto: number;
  valorVenda: number;
  quantidadeInicial: number;
  quantidadeOS: number;
}) {
  // 1. Cria a peça no estoque
  const { data: novaPeca, error: ecria } = await supabase
    .from("pecas")
    .insert({
      codigo: params.codigo,
      nome: params.nome,
      valor_custo: params.valorCusto,
      valor_venda: params.valorVenda,
      quantidade_estoque: params.quantidadeInicial,
      quantidade_minima: 0,
      ativo: true,
    } as never)
    .select("id")
    .single();

  if (ecria) {
    if (ecria.message.includes("unique") || ecria.message.includes("23505")) {
      throw new Error(`Código "${params.codigo}" já existe no estoque. Use outro código.`);
    }
    throw new Error("Erro ao cadastrar peça: " + ecria.message);
  }

  const pecaId = (novaPeca as { id: string }).id;

  // 2. Adiciona à OS (com decremento de estoque)
  await adicionarPecaOS({
    osId: params.osId,
    os,
    pecaId,
    nomePeca: params.nome,
    quantidade: params.quantidadeOS,
    valorUnitario: params.valorVenda,
    avulso: false,
  });
}

// Remove peça da OS e devolve ao estoque (se tinha peca_id e não era avulsa)
export async function removerPecaOS(params: {
  osPecaId: string;
  pecaId: string | null;
  avulso: boolean;
  quantidade: number;
  subtotal: number;
  osId: string;
  os: OSRow;
}) {
  // 1. Devolve ao estoque se não era avulsa
  if (params.pecaId && !params.avulso) {
    const { data: peca } = await supabase
      .from("pecas")
      .select("quantidade_estoque")
      .eq("id", params.pecaId)
      .single();

    if (peca) {
      await supabase
        .from("pecas")
        .update({ quantidade_estoque: peca.quantidade_estoque + params.quantidade } as never)
        .eq("id", params.pecaId);
    }
  }

  // 2. Remove de os_pecas
  const { error } = await supabase.from("os_pecas").delete().eq("id", params.osPecaId);
  if (error) throw new Error("Erro ao remover peça: " + error.message);

  // 3. Recalcula totais
  const novoTotalPecas = Math.max(0, params.os.total_pecas - params.subtotal);
  await supabase
    .from("ordens_servico")
    .update({
      total_pecas: novoTotalPecas,
      total_geral: params.os.total_mao_obra + novoTotalPecas - params.os.desconto,
    } as never)
    .eq("id", params.osId);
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
      payload.pecas.map((p) => ({ ...p, os_id: osId, avulso: !p.peca_id })) as never
    );
    if (ep) throw new Error(ep.message);
  }
  return osId;
}
