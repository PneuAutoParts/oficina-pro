import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { searchMulti } from "@/lib/search";

export interface OrcamentoRow {
  id: string;
  numero: string;
  cliente_id: string | null;
  veiculo_id: string | null;
  status: string;
  total_mao_obra: number;
  total_pecas: number;
  desconto: number;
  total_geral: number;
  tempo_total_estimado: number;
  observacoes: string | null;
  data_validade: string | null;
  created_at: string;
  clientes?: { id: string; nome: string; telefone: string | null; cpf_cnpj: string | null } | null;
  veiculos?: { id: string; placa: string; marca: string | null; modelo: string | null; is_diesel_leve: boolean; tipo_veiculo?: string | null } | null;
  /** FEAT-ORC-OS-001: OS de origem (orçamento feito a partir do diagnóstico) */
  os_id?: string | null;
  /** FEAT-ORC-OS-001 4b: link de aprovação enviado ao cliente e a resposta dele */
  aprovacao_token?: string | null;
  aprovacao_expira_em?: string | null;
  aprovacao_respondida_em?: string | null;
  aprovacao_nome?: string | null;
  aprovacao_comentario?: string | null;
}

export interface OrcamentoItemRow {
  id: string;
  orcamento_id: string;
  tipo: "servico" | "peca" | null;
  peca_id: string | null;
  codigo_peca: string | null;
  servico_id: string | null;
  nome_servico: string;
  tempo_estimado: number;
  valor_unitario: number;
  quantidade: number;
  subtotal: number;
  fator_aplicado: number;
  ordem: number;
  /** FEAT-ORC-OS-001: decisão do cliente no item (nulo = pendente) */
  decisao?: "pendente" | "aprovado" | "recusado" | null;
  decidido_em?: string | null;
}

const SELECT =
  "*, clientes(id,nome,telefone,cpf_cnpj), veiculos(id,placa,marca,modelo,is_diesel_leve,tipo_veiculo)";

/**
 * Próximo número sequencial `${prefixo}-${ano}-NNNN`.
 * Usa o maior sufixo já existente com o mesmo prefixo/ano (não a contagem de
 * linhas), para não colidir com o histórico importado (H-xxxx, criado com a
 * data de abertura original) nem com registros excluídos.
 */
export async function proximoNumero(
  tabela: "orcamentos" | "ordens_servico" | "contas_receber" | "contas_pagar",
  _prefixo?: string,
) {
  // F3: número gerado no banco, por empresa e sem repetir (antes: max + 1 no navegador, que repetia
  // com duas pessoas ao mesmo tempo e não enxergava os números de outras empresas)
  const tipo = tabela === "orcamentos" ? "OR" : tabela === "ordens_servico" ? "OS" : tabela === "contas_receber" ? "CR" : "CP";
  const { data, error } = await supabase.rpc("proximo_numero_doc", { p_tipo: tipo });
  if (error) throw new Error(error.message);
  return data as unknown as string;
}

/** FEAT-LISTAS-001: filtros por coluna e ordenação da lista de orçamentos */
export interface FiltrosOrcamento {
  busca: string; status: string[]; page: number; pageSize?: number;
  cliente?: string; veiculo?: string; de?: string; ate?: string; tmin?: string; tmax?: string;
  ord?: "numero" | "data" | "total" | "status" | "validade"; dir?: "asc" | "desc";
}
const ORDEM_ORC = { numero: "numero", data: "created_at", total: "total_geral", status: "status", validade: "data_validade" } as const;

export function useOrcamentos(params: FiltrosOrcamento) {
  const pageSize = params.pageSize ?? 20;
  return useQuery({
    queryKey: ["orcamentos", params],
    placeholderData: (prev) => prev,
    queryFn: async () => {
      // !inner só quando filtra pelo cliente/veículo (senão o orçamento sem cliente sumiria da lista)
      const sel = `*, clientes${params.cliente ? "!inner" : ""}(id,nome,telefone,cpf_cnpj), veiculos${params.veiculo ? "!inner" : ""}(id,placa,marca,modelo,is_diesel_leve,tipo_veiculo)`;
      let query = supabase.from("orcamentos").select(sel, { count: "exact" });
      if (params.status.length) query = query.in("status", params.status);
      // busca com e sem acento (BUG-BUSCA-001)
      if (params.busca.trim()) query = query.or(searchMulti(["numero"], params.busca));
      if (params.cliente?.trim()) query = query.or(searchMulti(["nome", "cpf_cnpj"], params.cliente), { referencedTable: "clientes" });
      if (params.veiculo?.trim()) query = query.or(searchMulti(["placa", "modelo", "marca"], params.veiculo), { referencedTable: "veiculos" });
      if (params.de) query = query.gte("created_at", `${params.de}T00:00:00`);
      if (params.ate) query = query.lte("created_at", `${params.ate}T23:59:59.999`);
      if (params.tmin && Number.isFinite(Number(params.tmin))) query = query.gte("total_geral", Number(params.tmin));
      if (params.tmax && Number.isFinite(Number(params.tmax))) query = query.lte("total_geral", Number(params.tmax));
      query = params.ord ? query.order(ORDEM_ORC[params.ord], { ascending: params.dir !== "desc", nullsFirst: false }) : query.order("created_at", { ascending: false });
      const { data, error, count } = await query.range(params.page * pageSize, params.page * pageSize + pageSize - 1);
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as unknown as OrcamentoRow[], total: count ?? 0 };
    },
  });
}

export function useOrcamento(id: string) {
  return useQuery({
    queryKey: ["orcamento", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("orcamentos").select(SELECT).eq("id", id).single();
      if (error) throw new Error(error.message);
      const { data: itens, error: err2 } = await supabase
        .from("orcamento_itens")
        .select("*")
        .eq("orcamento_id", id)
        .order("ordem");
      if (err2) throw new Error(err2.message);
      return {
        orcamento: data as unknown as OrcamentoRow,
        itens: (itens ?? []) as unknown as OrcamentoItemRow[],
      };
    },
  });
}

// Decisão de cada peça do orçamento na conversão (chave = id do orcamento_itens)
export type DecisaoPeca =
  | { acao: "estoque"; peca_id: string }
  | { acao: "avulsa" }
  | { acao: "cadastrar"; codigo: string; valor_custo?: number };

// FEAT-OS-001 + baixa de estoque: a conversão roda numa única transação no banco
// (converter_orcamento_em_os, migration 021): cria a OS, os serviços (1º com timer se iniciar),
// dá baixa nas peças do estoque, cadastra as escolhidas e lança as demais como avulsas.
// Se faltar estoque, nada é gravado.
export async function converterEmOS(
  orcamentoId: string,
  opcoes: { iniciarExecucao?: boolean; pecas?: Record<string, DecisaoPeca> } = {},
) {
  const numero = await proximoNumero("ordens_servico", "OS");
  const { data, error } = await supabase.rpc("converter_orcamento_em_os" as never, {
    p_orcamento_id: orcamentoId,
    p_numero: numero,
    p_iniciar: Boolean(opcoes.iniciarExecucao),
    p_pecas: opcoes.pecas ?? {},
  } as never);
  if (error) throw new Error(error.message);
  return data as unknown as string;
}

// FEAT-ORC-OS-001: lança os itens APROVADOS do orçamento na OS de origem (uma transação no banco:
// orcamento_aplicar_na_os, migration 041 — serviços, peças com baixa de estoque, totais e status).
export async function lancarAprovadosNaOS(orcamentoId: string, pecas: Record<string, DecisaoPeca> = {}) {
  const { data, error } = await supabase.rpc("orcamento_aplicar_na_os", { p_orcamento_id: orcamentoId, p_pecas: pecas as never });
  if (error) throw new Error(error.message);
  return data as unknown as string;
}

/**
 * item entra na OS? Recusado nunca entra. Orçamento da OS com a regra "somente aprovados" (Configurações >
 * Oficina) leva só os aprovados; senão leva aprovados e pendentes (os pendentes são aprovados no lançamento).
 */
export function itemEntraNaOS(item: Pick<OrcamentoItemRow, "decisao">, daOS: boolean, somenteAprovados = false) {
  if (item.decisao === "recusado") return false;
  return daOS && somenteAprovados ? item.decisao === "aprovado" : true;
}
