// AJUDA-001 — base de conhecimento: junta os artigos e liga cada tela ao seu artigo.
import type { ArtigoAjuda } from "./tipos";
import { ARTIGOS_OS } from "./artigos/os";
import { ARTIGOS_ORC_CAD } from "./artigos/orcamentos-cadastros";
import { ARTIGOS_ESTOQUE } from "./artigos/estoque";
import { ARTIGOS_FINANCEIRO } from "./artigos/financeiro";
import { ARTIGOS_CRM_MKT } from "./artigos/crm-marketing";
import { ARTIGOS_RELATORIOS } from "./artigos/relatorios";
import { ARTIGOS_CONFIG } from "./artigos/configuracoes";

export type { ArtigoAjuda } from "./tipos";
export { buscarArtigos } from "./busca";

export const ARTIGOS: ArtigoAjuda[] = [
  ...ARTIGOS_OS, ...ARTIGOS_ORC_CAD, ...ARTIGOS_ESTOQUE, ...ARTIGOS_FINANCEIRO,
  ...ARTIGOS_CRM_MKT, ...ARTIGOS_RELATORIOS, ...ARTIGOS_CONFIG,
];

/** id de rota do roteador ("/_app/os/$id_/checklist") → padrão usado nos artigos ("/os/$id/checklist") */
export function normalizarRota(routeId: string): string {
  const r = routeId.replace(/^\/_app/, "").replace(/_(?=\/|$)/g, "").replace(/\/+$/, "");
  return r === "" ? "/" : r;
}

const PORTA: Map<string, ArtigoAjuda> = new Map();
for (const a of ARTIGOS) for (const r of a.rotas) PORTA.set(normalizarRota(r), a);

/** artigo da tela atual (pelo id da rota do roteador) */
export function artigoDaRota(routeId: string | undefined): ArtigoAjuda | undefined {
  return routeId ? PORTA.get(normalizarRota(routeId)) : undefined;
}

export const artigoPorId = (id: string) => ARTIGOS.find((a) => a.id === id);

/** para onde o botão "Ir para a tela" leva: a própria tela, ou (se ela depende de uma OS/orçamento) a lista para escolher */
export function linkDaTela(a: ArtigoAjuda): { rota: string; rotulo: string } | null {
  const r = a.rotas.map(normalizarRota).find((x) => !x.includes("$"));
  if (r) return { rota: r, rotulo: "Ir para a tela" };
  return a.irPara ?? null;
}

/** rota "de exemplo" para conferir perfil e plano (troca parâmetros por um valor qualquer) */
export const rotaParaChecar = (a: ArtigoAjuda) => normalizarRota(a.rotas[0] ?? "/").replace(/\$[a-zA-Z_]+/g, "x");
