// FEAT-IMP-002 — resolve a lista de códigos colada (RPC buscar_pecas_por_codigos, migration 035).
import { supabase } from "@/lib/supabase";
import type { PecaEtiqueta } from "@/lib/etiquetas";

export const COLUNAS_ETIQUETA = "id,codigo,nome,localizacao,marca,valor_venda,quantidade_estoque";

export const CAMPO_LABEL: Record<string, string> = {
  codigo: "código",
  codigo_importacao: "cód. importação",
  referencia_fabricante: "ref. fabricante",
  codigo_similaridade: "similaridade",
};

export interface ResultadoCodigos {
  encontrados: Array<{ entrada: string; peca: PecaEtiqueta; campo: string }>;
  ambiguos: Array<{ entrada: string; campo: string; opcoes: PecaEtiqueta[] }>;
  naoEncontrados: string[];
}

export async function resolverCodigos(codigos: string[]): Promise<ResultadoCodigos> {
  const out: ResultadoCodigos = { encontrados: [], ambiguos: [], naoEncontrados: [] };
  if (!codigos.length) return out;
  const linhas: Array<{ entrada: string; peca_id: string | null; campo: string | null }> = [];
  for (let i = 0; i < codigos.length; i += 500) {
    const { data, error } = await supabase.rpc("buscar_pecas_por_codigos", { p_codigos: codigos.slice(i, i + 500) });
    if (error) throw new Error(error.message);
    linhas.push(...((data ?? []) as unknown as typeof linhas));
  }
  const ids = [...new Set(linhas.map((l) => l.peca_id).filter((x): x is string => !!x))];
  const pecas = new Map<string, PecaEtiqueta>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase.from("pecas").select(COLUNAS_ETIQUETA).in("id", ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    for (const p of (data ?? []) as unknown as PecaEtiqueta[]) pecas.set(p.id, p);
  }
  // mantém a ordem em que o usuário colou
  for (const entrada of codigos) {
    const doc = linhas.filter((l) => l.entrada === entrada);
    if (!doc.length) continue; // repetido/normalizado para outra grafia: já tratado na primeira ocorrência
    const achados = doc.filter((l) => l.peca_id && pecas.has(l.peca_id));
    if (!achados.length) out.naoEncontrados.push(entrada);
    else if (achados.length === 1) out.encontrados.push({ entrada, peca: pecas.get(achados[0]!.peca_id!)!, campo: achados[0]!.campo ?? "" });
    else out.ambiguos.push({ entrada, campo: achados[0]!.campo ?? "", opcoes: achados.map((a) => pecas.get(a.peca_id!)!) });
  }
  return out;
}
