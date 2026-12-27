// AJUDA-002 — texto de um artigo do jeito que a IA lê. O navegador envia este texto junto com a pergunta e a
// Edge Function ajuda-ia confere a "impressão digital" (SHA-256) contra hashes.json, gerado por `npm run ajuda:exportar`:
// texto alterado é descartado, então a IA só recebe o conteúdo oficial da base.
import type { ArtigoAjuda } from "./tipos";

export function textoParaIA(a: ArtigoAjuda): string {
  const l: string[] = [`<artigo id="${a.id}">`, `Título: ${a.titulo} (${a.modulo})`];
  if (a.ondeFica) l.push(`Onde fica: ${a.ondeFica}`);
  l.push(`Resumo: ${a.resumo}`);
  for (const t of a.tarefas ?? []) l.push(`${t.titulo}:`, ...t.passos.map((p, i) => `${i + 1}. ${p}`));
  for (const p of a.problemas ?? []) l.push(`Problema: ${p.problema} Solução: ${p.solucao}`);
  l.push("</artigo>");
  return l.join("\n");
}
