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
  veiculos?: { id: string; placa: string; marca: string | null; modelo: string | null; is_diesel_leve: boolean } | null;
  /** FEAT-ORC-OS-001: OS de origem (orçamento feito a partir do diagnóstico) */
  os_id?: string | null;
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
  "*, clientes(id,nome,telefone,cpf_cnpj), veiculos(id,placa,marca,modelo,is_diesel_leve)";

/**
 * Próximo número sequencial `${prefixo}-${ano}-NNNN`.
 * Usa o maior sufixo já existente com o mesmo prefixo/ano (não a contagem de
 * linhas), para não colidir com o histórico importado (H-xxxx, criado com a
 * data de abertura original) nem com registros excluídos.
 */
export async function proximoNumero(
  tabela: "orcamentos" | "ordens_servico" | "contas_receber",
  prefixo: string,
) {
  const ano = new Date().getFullYear();
  const base = `${prefixo}-${ano}-`;
  const coluna = tabela === "contas_receber" ? "numero_documento" : "numero";
  const { data, error } = await supabase
    .from(tabela)
    .select(coluna)
    .like(coluna, `${base}%`)
    .order(coluna, { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  let max = 0;
  for (const r of (data ?? []) as unknown as Array<Record<string, string | null>>) {
    const n = parseInt(String(r[coluna] ?? "").slice(base.length), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${base}${String(max + 1).padStart(4, "0")}`;
}

export function useOrcamentos(params: { busca: string; status: string; page: number; pageSize?: number }) {
  const pageSize = params.pageSize ?? 20;
  return useQuery({
    queryKey: ["orcamentos", params.busca, params.status, params.page, pageSize],
    queryFn: async () => {
      let query = supabase
        .from("orcamentos")
        .select(SELECT, { count: "exact" })
        .order("created_at", { ascending: false })
        .range(params.page * pageSize, params.page * pageSize + pageSize - 1);
      if (params.status !== "todos") query = query.eq("status", params.status);
      // busca com e sem acento (BUG-BUSCA-001)
      if (params.busca.trim()) query = query.or(searchMulti(["numero"], params.busca));
      const { data, error, count } = await query;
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

export function mensagemWhatsapp(orcamento: OrcamentoRow, itens: OrcamentoItemRow[]) {
  const linhas = itens.map((i) => `• ${i.nome_servico} — ${i.quantidade}x R$ ${i.subtotal.toFixed(2)}`);
  return [
    `*Orçamento ${orcamento.numero}*`,
    orcamento.clientes?.nome ? `Cliente: ${orcamento.clientes.nome}` : "",
    orcamento.veiculos?.placa ? `Veículo: ${orcamento.veiculos.placa}` : "",
    "",
    ...linhas,
    "",
    `Mão de obra: R$ ${orcamento.total_mao_obra.toFixed(2)}`,
    `Peças: R$ ${orcamento.total_pecas.toFixed(2)}`,
    `Desconto: R$ ${orcamento.desconto.toFixed(2)}`,
    `*Total: R$ ${orcamento.total_geral.toFixed(2)}*`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function linkWhatsapp(orcamento: OrcamentoRow, itens: OrcamentoItemRow[]) {
  const fone = (orcamento.clientes?.telefone ?? "").replace(/\D/g, "");
  const texto = encodeURIComponent(mensagemWhatsapp(orcamento, itens));
  return fone ? `https://wa.me/55${fone}?text=${texto}` : `https://wa.me/?text=${texto}`;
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
