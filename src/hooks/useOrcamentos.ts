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
}

export interface OrcamentoItemRow {
  id: string;
  orcamento_id: string;
  tipo: "servico" | "peca" | null;
  servico_id: string | null;
  nome_servico: string;
  tempo_estimado: number;
  valor_unitario: number;
  quantidade: number;
  subtotal: number;
  fator_aplicado: number;
  ordem: number;
}

const SELECT =
  "*, clientes(id,nome,telefone,cpf_cnpj), veiculos(id,placa,marca,modelo,is_diesel_leve)";

export async function proximoNumero(tabela: "orcamentos" | "ordens_servico", prefixo: string) {
  const ano = new Date().getFullYear();
  const { count, error } = await supabase
    .from(tabela)
    .select("id", { count: "exact", head: true })
    .gte("created_at", `${ano}-01-01`);
  if (error) throw new Error(error.message);
  return `${prefixo}-${ano}-${String((count ?? 0) + 1).padStart(4, "0")}`;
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

// FEAT-OS-001: iniciarExecucao=true cria a OS em "em_execucao" e já inicia o timer do 1º serviço
export async function converterEmOS(orcamentoId: string, opcoes: { iniciarExecucao?: boolean } = {}) {
  const { data, error } = await supabase.from("orcamentos").select("*").eq("id", orcamentoId).single();
  if (error) throw new Error(error.message);
  const orc = data as unknown as OrcamentoRow;
  if (orc.status === "aprovado" || orc.status === "convertido") {
    throw new Error("Este orçamento já foi convertido em OS.");
  }
  const iniciar = Boolean(opcoes.iniciarExecucao);
  const agora = new Date().toISOString();

  const { data: itens, error: errItens } = await supabase
    .from("orcamento_itens")
    .select("*")
    .eq("orcamento_id", orcamentoId)
    .order("ordem");
  if (errItens) throw new Error(errItens.message);

  const numero = await proximoNumero("ordens_servico", "OS");
  const { data: os, error: errOS } = await supabase
    .from("ordens_servico")
    .insert({
      numero,
      orcamento_id: orc.id,
      cliente_id: orc.cliente_id,
      veiculo_id: orc.veiculo_id,
      status: iniciar ? "em_execucao" : "aberta",
      total_mao_obra: orc.total_mao_obra,
      total_pecas: orc.total_pecas,
      desconto: orc.desconto,
      total_geral: orc.total_geral,
      tempo_total_estimado: orc.tempo_total_estimado,
      observacoes: orc.observacoes,
    } as never)
    .select("id")
    .single();
  if (errOS) throw new Error(errOS.message);
  const osId = (os as { id: string }).id;

  const todos = (itens ?? []) as unknown as OrcamentoItemRow[];
  // Peças do orçamento vão para os_pecas (antes entravam como serviço); serviços para os_servicos
  const itensServico = todos.filter((item) => item.tipo !== "peca");
  const itensPeca = todos.filter((item) => item.tipo === "peca");

  const linhas = itensServico.map((item, index) => {
    const primeiro = iniciar && index === 0;
    return {
      os_id: osId,
      servico_id: item.servico_id,
      nome_servico: item.nome_servico,
      tempo_estimado: item.tempo_estimado,
      valor_unitario: item.valor_unitario,
      quantidade: item.quantidade,
      subtotal: item.subtotal,
      // FEAT-OS-001: timer só roda com status em_execucao + timer_iniciado_em
      status: primeiro ? "em_execucao" : "pendente",
      timer_iniciado_em: primeiro ? agora : null,
      fator_complexidade: item.fator_aplicado,
      tempo_acumulado_segundos: 0,
      ordem: index,
    };
  });
  if (linhas.length) {
    const { error: errServ } = await supabase.from("os_servicos").insert(linhas as never);
    if (errServ) throw new Error(errServ.message);
  }

  if (itensPeca.length) {
    // Orçamento não guarda peca_id: entram como avulsas (sem baixa de estoque), mesmo fluxo da OS
    const pecas = itensPeca.map((item) => ({
      os_id: osId,
      peca_id: null,
      nome_peca: item.nome_servico,
      quantidade: item.quantidade,
      valor_unitario: item.valor_unitario,
      subtotal: item.subtotal,
      avulso: true,
    }));
    const { error: errPecas } = await supabase.from("os_pecas").insert(pecas as never);
    if (errPecas) throw new Error(errPecas.message);
  }

  const { error: errUpd } = await supabase
    .from("orcamentos")
    .update({ status: "aprovado", convertido_em: agora } as never)
    .eq("id", orcamentoId);
  if (errUpd) throw new Error(errUpd.message);

  return osId;
}
