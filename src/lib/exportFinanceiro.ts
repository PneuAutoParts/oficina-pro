// F7 — exportar para CSV exatamente o que está filtrado nas telas do financeiro (todas as páginas, não só a visível).
import { baixarCSV, dataBR } from "@/lib/csv";
import { fetchAll } from "@/lib/fetchAll";
import { searchMulti } from "@/lib/search";
import { supabase } from "@/lib/supabase";

const hojeArq = () => new Date().toLocaleDateString("sv-SE");

export async function exportarContasReceber(f: { status?: string; busca?: string }) {
  const rows = await fetchAll<Record<string, unknown>>((de, ate) => {
    let q = supabase.from("contas_receber").select("numero_documento,descricao,valor_original,valor_pago,valor_saldo,data_emissao,data_vencimento,data_pagamento,status,forma_pagamento,numero_parcela,total_parcelas, clientes(nome,cpf_cnpj), ordens_servico(numero)")
      .order("data_vencimento").order("numero_documento");
    if (f.status && f.status !== "todos") q = q.eq("status", f.status);
    if (f.busca?.trim()) q = q.or(searchMulti(["numero_documento", "descricao"], f.busca));
    return q.range(de, ate) as never;
  });
  type R = Record<string, unknown> & { clientes?: { nome?: string; cpf_cnpj?: string } | null; ordens_servico?: { numero?: string } | null };
  baixarCSV<R>(`contas-a-receber-${hojeArq()}`, [
    { titulo: "Documento", valor: (r) => r["numero_documento"] as string }, { titulo: "Descrição", valor: (r) => r["descricao"] as string },
    { titulo: "Cliente", valor: (r) => r.clientes?.nome }, { titulo: "CPF/CNPJ", valor: (r) => r.clientes?.cpf_cnpj }, { titulo: "OS", valor: (r) => r.ordens_servico?.numero },
    { titulo: "Parcela", valor: (r) => (r["total_parcelas"] ? `${r["numero_parcela"]}/${r["total_parcelas"]}` : "") },
    { titulo: "Emissão", valor: (r) => dataBR(r["data_emissao"] as string) }, { titulo: "Vencimento", valor: (r) => dataBR(r["data_vencimento"] as string) },
    { titulo: "Valor", valor: (r) => Number(r["valor_original"] ?? 0) }, { titulo: "Recebido", valor: (r) => Number(r["valor_pago"] ?? 0) }, { titulo: "Saldo", valor: (r) => Number(r["valor_saldo"] ?? 0) },
    { titulo: "Recebido em", valor: (r) => dataBR(r["data_pagamento"] as string) }, { titulo: "Forma", valor: (r) => r["forma_pagamento"] as string }, { titulo: "Situação", valor: (r) => r["status"] as string },
  ], rows as R[]);
  return rows.length;
}

export async function exportarContasPagar(f: { status?: string; categoria?: string; busca?: string }) {
  const rows = await fetchAll<Record<string, unknown>>((de, ate) => {
    let q = supabase.from("contas_pagar").select("numero_documento,descricao,categoria,favorecido,valor_original,valor_pago,valor_saldo,data_emissao,data_vencimento,data_pagamento,status,forma_pagamento,recorrente,periodicidade")
      .order("data_vencimento").order("numero_documento");
    if (f.status && f.status !== "todos") q = q.eq("status", f.status);
    if (f.categoria && f.categoria !== "todos") q = q.eq("categoria", f.categoria);
    if (f.busca?.trim()) q = q.or(searchMulti(["descricao", "favorecido"], f.busca));
    return q.range(de, ate) as never;
  });
  type R = Record<string, unknown>;
  baixarCSV<R>(`contas-a-pagar-${hojeArq()}`, [
    { titulo: "Documento", valor: (r) => r["numero_documento"] as string }, { titulo: "Descrição", valor: (r) => r["descricao"] as string },
    { titulo: "Categoria", valor: (r) => r["categoria"] as string }, { titulo: "Favorecido", valor: (r) => r["favorecido"] as string },
    { titulo: "Emissão", valor: (r) => dataBR(r["data_emissao"] as string) }, { titulo: "Vencimento", valor: (r) => dataBR(r["data_vencimento"] as string) },
    { titulo: "Valor", valor: (r) => Number(r["valor_original"] ?? 0) }, { titulo: "Pago", valor: (r) => Number(r["valor_pago"] ?? 0) }, { titulo: "Saldo", valor: (r) => Number(r["valor_saldo"] ?? 0) },
    { titulo: "Pago em", valor: (r) => dataBR(r["data_pagamento"] as string) }, { titulo: "Forma", valor: (r) => r["forma_pagamento"] as string },
    { titulo: "Recorrente", valor: (r) => (r["recorrente"] ? (r["periodicidade"] as string) ?? "sim" : "") }, { titulo: "Situação", valor: (r) => r["status"] as string },
  ], rows);
  return rows.length;
}

export async function exportarCaixa(f: { origem?: string; tipo?: string; dataInicio?: string; dataFim?: string }) {
  const rows = await fetchAll<Record<string, unknown>>((de, ate) => {
    let q = supabase.from("movimentacoes_caixa").select("data_movimentacao,tipo,categoria,descricao,valor,origem,destino,observacoes").order("data_movimentacao").order("id");
    if (f.origem && f.origem !== "todos") q = q.eq("origem", f.origem);
    if (f.tipo && f.tipo !== "todos") q = q.eq("tipo", f.tipo);
    if (f.dataInicio) q = q.gte("data_movimentacao", f.dataInicio);
    if (f.dataFim) q = q.lte("data_movimentacao", `${f.dataFim}T23:59:59`);
    return q.range(de, ate) as never;
  });
  type R = Record<string, unknown>;
  baixarCSV<R>(`caixa-${hojeArq()}`, [
    { titulo: "Data/hora", valor: (r) => new Date(r["data_movimentacao"] as string).toLocaleString("pt-BR") }, { titulo: "Tipo", valor: (r) => r["tipo"] as string },
    { titulo: "Conta", valor: (r) => r["origem"] as string }, { titulo: "Destino", valor: (r) => r["destino"] as string }, { titulo: "Categoria", valor: (r) => r["categoria"] as string },
    { titulo: "Descrição", valor: (r) => r["descricao"] as string },
    { titulo: "Valor", valor: (r) => (r["tipo"] === "saida" ? -1 : 1) * Number(r["valor"] ?? 0) }, { titulo: "Observação", valor: (r) => r["observacoes"] as string },
  ], rows);
  return rows.length;
}

export async function exportarEntradaNotas(f: { mostrarCanceladas: boolean }) {
  const rows = await fetchAll<Record<string, unknown>>((de, ate) => {
    let q = supabase.from("entrada_notas").select("fornecedor,numero_nf,data_emissao,data_vencimento,valor_total,status,itens,observacoes").order("data_emissao", { ascending: false }).order("id");
    if (!f.mostrarCanceladas) q = q.neq("status", "cancelada");
    return q.range(de, ate) as never;
  });
  type R = Record<string, unknown>;
  baixarCSV<R>(`entrada-de-notas-${hojeArq()}`, [
    { titulo: "Emissão", valor: (r) => dataBR(r["data_emissao"] as string) }, { titulo: "Fornecedor", valor: (r) => r["fornecedor"] as string },
    { titulo: "NF", valor: (r) => r["numero_nf"] as string }, { titulo: "Itens", valor: (r) => (Array.isArray(r["itens"]) ? (r["itens"] as unknown[]).length : 0) },
    { titulo: "Valor", valor: (r) => Number(r["valor_total"] ?? 0) }, { titulo: "Vencimento", valor: (r) => dataBR(r["data_vencimento"] as string) },
    { titulo: "Situação", valor: (r) => r["status"] as string }, { titulo: "Observação", valor: (r) => r["observacoes"] as string },
  ], rows);
  return rows.length;
}
