import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { searchMulti } from "@/lib/search"; // BUG-BUSCA-001: faltava o import (erro ao buscar)
import { toast } from "sonner";
import { proximoNumero } from "./useOrcamentos";
import { buscarPecas } from "./useBuscaPecas";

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
  /** 'historico' = OS importada do sistema antigo (FEAT-IMPORT-OS-001); null = criada no sistema */
  origem?: string | null;
  numero_origem?: string | null;
  tipo_atendimento?: string | null;
  total_origem?: number | null;
  conferir_importacao?: boolean | null;
  obs_importacao?: string | null;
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
  referencia_fabricante?: string | null;
  aplicacoes?: string | null;
  localizacao?: string | null;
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
      if (params.busca?.trim()) q = q.or(searchMulti(["numero"], params.busca));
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
        .is("origem", null) // histórico importado (H-xxxx) fica fora do Kanban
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
      const { data, error } = await supabase
        .from("ordens_servico").select(OS_SELECT).eq("id", id).single();
      if (error) throw new Error(error.message);
      const { data: servicos } = await supabase
        .from("os_servicos").select("*").eq("os_id", id).order("ordem");
      const { data: pecas } = await supabase
        .from("os_pecas").select("*").eq("os_id", id);
      return {
        os: data as unknown as OSRow,
        servicos: (servicos ?? []) as unknown as OSServico[],
        pecas: (pecas ?? []) as unknown as OSPeca[],
      };
    },
  });
}

// FEAT-BUSCA-001: mesma busca do catálogo (RPC buscar_pecas — até 5 palavras, todos os campos,
// com estoque primeiro). Antes buscava só nome/código.
export function usePecasEstoque(busca: string) {
  return useQuery({
    queryKey: ["pecas-estoque", busca],
    placeholderData: (anterior) => anterior,
    queryFn: async () => {
      const { rows } = await buscarPecas({ termo: busca, filtro: "ativas", pagina: 0, tamanho: 50 });
      return rows.map((p) => ({
        id: p.id,
        codigo: p.codigo,
        nome: p.nome,
        quantidade_estoque: p.quantidade_estoque ?? 0,
        quantidade_minima: p.quantidade_minima ?? 0,
        valor_custo: p.valor_custo ?? 0,
        valor_venda: p.valor_venda ?? 0,
        fornecedor: p.fornecedor,
        referencia_fabricante: p.referencia_fabricante,
        aplicacoes: p.aplicacoes,
        localizacao: p.localizacao,
      })) as PecaEstoque[];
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
      const { error } = await supabase
        .from("ordens_servico").update({ status, ...extra } as never).eq("id", id);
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
  const numeroDoc = await proximoNumero("contas_receber", "CR");
  const { error } = await supabase.from("contas_receber").insert({
    os_id: osId,
    cliente_id: os.cliente_id,
    numero_documento: numeroDoc,
    descricao: `Pagamento ${os.numero}`,
    valor_original: os.total_geral,
    data_vencimento: new Date().toISOString().slice(0, 10),
    status: "pendente",
  } as never);
  if (error) throw new Error(error.message);
}

export async function adicionarPecaOS(params: {
  osId: string;
  os: OSRow;
  pecaId: string | null;
  nomePeca: string;
  quantidade: number;
  valorUnitario: number;
  avulso: boolean;
}) {
  const subtotal = params.valorUnitario * params.quantidade;
  let estoqueAnterior: number | null = null;

  if (params.pecaId && !params.avulso) {
    const { data: peca, error: epeca } = await supabase
      .from("pecas").select("quantidade_estoque,nome").eq("id", params.pecaId).single();
    if (epeca || !peca) throw new Error("Peça não encontrada no estoque.");
    const saldo = Number(peca.quantidade_estoque ?? 0);
    if (saldo < params.quantidade) {
      throw new Error(`Estoque insuficiente. Disponível: ${saldo} unidade(s).`);
    }
    estoqueAnterior = saldo;
    const { error: edec } = await supabase
      .from("pecas")
      .update({ quantidade_estoque: saldo - params.quantidade } as never)
      .eq("id", params.pecaId);
    if (edec) throw new Error("Erro ao atualizar estoque: " + edec.message);
  }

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
      if (params.pecaId && estoqueAnterior !== null) {
      await supabase.from("pecas")
        .update({ quantidade_estoque: estoqueAnterior } as never)
        .eq("id", params.pecaId);
    }
    throw new Error("Erro ao adicionar peça na OS: " + eins.message);
  }

  const novoTotalPecas = params.os.total_pecas + subtotal;
  const { error: etot } = await supabase.from("ordens_servico").update({
    total_pecas: novoTotalPecas,
    total_geral: params.os.total_mao_obra + novoTotalPecas - params.os.desconto,
  } as never).eq("id", params.osId);
  if (etot) throw new Error("Erro ao recalcular totais: " + etot.message);
}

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
  if (!pecaId) throw new Error("Peça cadastrada mas ID não retornado. Tente novamente.");

 await adicionarPecaOS({
    osId: params.osId,
    os: params.os,
    pecaId,
    nomePeca: params.nome,
    quantidade: params.quantidadeOS,
    valorUnitario: params.valorVenda,
    avulso: false,
  });
}

export async function removerPecaOS(params: {
  osPecaId: string;
  pecaId: string | null;
  avulso: boolean;
  quantidade: number;
  subtotal: number;
  osId: string;
  os: OSRow;
}) {
  if (params.pecaId && !params.avulso) {
    const { data: peca } = await supabase
      .from("pecas").select("quantidade_estoque").eq("id", params.pecaId).single();
    if (peca) {
      await supabase.from("pecas")
        .update({ quantidade_estoque: Number(peca.quantidade_estoque ?? 0) + params.quantidade } as never)
        .eq("id", params.pecaId);
    }
  }
  const { error } = await supabase.from("os_pecas").delete().eq("id", params.osPecaId);
  if (error) throw new Error("Erro ao remover peça: " + error.message);
  const novoTotalPecas = Math.max(0, params.os.total_pecas - params.subtotal);
  await supabase.from("ordens_servico").update({
    total_pecas: novoTotalPecas,
    total_geral: params.os.total_mao_obra + novoTotalPecas - params.os.desconto,
  } as never).eq("id", params.osId);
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
    numero, cliente_id: payload.cliente_id, veiculo_id: payload.veiculo_id,
    mecanico_id: payload.mecanico_id ?? null, status: "aberta",
    total_mao_obra, total_pecas, desconto: 0,
    total_geral: total_mao_obra + total_pecas,
    tempo_total_estimado: payload.tempo_total_estimado,
    tempo_total_real: 0, observacoes: payload.observacoes ?? null,
    data_prevista: data_prevista.toISOString(),
  } as never).select("id").single();
  if (error) throw new Error(error.message);
  const osId = (os as { id: string }).id;

  if (payload.servicos.length) {
    const { error: es } = await supabase.from("os_servicos").insert(
      payload.servicos.map((s, i) => ({
        ...s, os_id: osId, status: "pendente",
        tempo_real: 0, tempo_acumulado_segundos: 0, ordem: i,
      })) as never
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

// Aviso de OS atrasadas (cabeçalho): previsão vencida e OS ainda em andamento.
// Mesma regra do Painel de Atendimento; o RLS limita às OS que o usuário enxerga.
export function useOSAtrasadas(enabled: boolean) {
  return useQuery({
    queryKey: ["os-atrasadas"],
    enabled,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from("ordens_servico")
        .select("id, numero, data_prevista, clientes(nome), veiculos(placa)", { count: "exact" })
        .lt("data_prevista", new Date().toISOString())
        .neq("status", "concluida")
        .neq("status", "faturada")
        .neq("status", "cancelada")
        .order("data_prevista", { ascending: true })
        .limit(8);
      if (error) throw new Error(error.message);
      return {
        total: count ?? 0,
        itens: (data ?? []) as unknown as Array<{
          id: string; numero: string; data_prevista: string;
          clientes: { nome: string } | null; veiculos: { placa: string } | null;
        }>,
      };
    },
  });
}
