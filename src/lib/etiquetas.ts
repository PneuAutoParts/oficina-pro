// FEAT-IMP-002 — etiquetas de peças: configuração, leitura da lista de códigos e ajuste do texto na etiqueta.
import type { ModeloEtiqueta } from "./pimacoModelos";

export interface PecaEtiqueta {
  id: string;
  codigo: string | null;
  nome: string;
  localizacao: string | null;
  marca?: string | null;
  valor_venda?: number | null;
  quantidade_estoque?: number | null;
}

export interface CamposEtiqueta {
  marca: boolean;
  preco: boolean;
  barras: boolean;
}

export interface ConfigEtiquetas {
  modeloId: string;
  personalizado: ModeloEtiqueta | null;
  campos: CamposEtiqueta;
  posicaoInicial: number; // 1-based
  bordas: boolean;
  fonteMinimaPt: number;
  incluirSemLocalizacao: boolean;
  limiteSelecao: number;
}

export const CONFIG_PADRAO: ConfigEtiquetas = {
  modeloId: "A4251",
  personalizado: null,
  campos: { marca: false, preco: false, barras: false },
  posicaoInicial: 1,
  bordas: false,
  fonteMinimaPt: 5,
  incluirSemLocalizacao: true,
  limiteSelecao: 2000,
};

const CHAVE = "oficinacalc.etiquetas.config.v1";

/** lê a última configuração; sem localStorage (ou com erro) volta ao padrão */
export function lerConfig(): ConfigEtiquetas {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(CHAVE) : null;
    if (!raw) return CONFIG_PADRAO;
    const c = JSON.parse(raw) as Partial<ConfigEtiquetas>;
    return { ...CONFIG_PADRAO, ...c, campos: { ...CONFIG_PADRAO.campos, ...(c.campos ?? {}) } };
  } catch {
    return CONFIG_PADRAO;
  }
}

export function salvarConfig(c: ConfigEtiquetas): void {
  try { window.localStorage.setItem(CHAVE, JSON.stringify(c)); } catch { /* sem localStorage: segue sem lembrar */ }
}

/** separa uma lista colada (Excel, ; , espaço, TAB, quebra de linha) em códigos, sem repetir, na ordem */
export function separarCodigos(texto: string): string[] {
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const t of texto.split(/[;,\s]+/)) {
    const c = t.trim();
    if (!c) continue;
    const k = normalizarCodigo(c);
    if (!k || vistos.has(k)) continue;
    vistos.add(k);
    out.push(c);
  }
  return out;
}

/** mesma normalização do banco (normalizar_codigo_peca): maiúsculas, sem acento, sem - . / e espaços */
export function normalizarCodigo(c: string): string {
  return c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[-./\s]/g, "");
}

// ---------------------------------------------------------------- ajuste do texto na etiqueta
export const PT_POR_MM = 72 / 25.4;
export type Medidor = (texto: string, fontePt: number, negrito: boolean) => number; // largura em pt

let ctx: CanvasRenderingContext2D | null = null;
export const FONTE_ETIQUETA = "Arial, Helvetica, sans-serif";
/** mede com canvas (mesma fonte usada na etiqueta) */
export const medidorCanvas: Medidor = (texto, fontePt, negrito) => {
  if (!ctx) ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return texto.length * fontePt * 0.55;
  ctx.font = `${negrito ? "bold " : ""}${fontePt}pt ${FONTE_ETIQUETA}`;
  return ctx.measureText(texto).width * 0.75; // canvas mede em px (96/in); 1pt = 1,333px
};

/** quebra em palavras; palavra maior que a linha é partida */
export function quebrarLinhas(texto: string, larguraPt: number, fontePt: number, negrito: boolean, medir: Medidor): string[] {
  const linhas: string[] = [];
  let atual = "";
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    const tentativa = atual ? `${atual} ${palavra}` : palavra;
    if (medir(tentativa, fontePt, negrito) <= larguraPt) { atual = tentativa; continue; }
    if (atual) linhas.push(atual);
    if (medir(palavra, fontePt, negrito) <= larguraPt) { atual = palavra; continue; }
    let pedaco = "";
    for (const ch of palavra) {
      if (medir(pedaco + ch, fontePt, negrito) <= larguraPt) pedaco += ch;
      else { linhas.push(pedaco); pedaco = ch; }
    }
    atual = pedaco;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/** cabe numa linha: reduz a fonte até caber (nunca corta); devolve fonte e linhas (quebra só se nem no piso couber) */
export function ajustarUmaLinha(texto: string, larguraPt: number, maxPt: number, pisoPt: number, negrito: boolean, medir: Medidor) {
  for (let f = maxPt; f >= pisoPt; f -= 0.25) {
    if (medir(texto, f, negrito) <= larguraPt) return { fontePt: f, linhas: [texto] };
  }
  return { fontePt: pisoPt, linhas: quebrarLinhas(texto, larguraPt, pisoPt, negrito, medir) };
}

/** descrição: maior fonte (máx → mínimo) em que todas as linhas cabem na altura; no mínimo, trunca com "…" no fim */
export function ajustarDescricao(texto: string, larguraPt: number, alturaPt: number, maxPt: number, minPt: number, medir: Medidor) {
  const entrelinha = 1.15;
  for (let f = maxPt; f >= minPt; f -= 0.25) {
    const linhas = quebrarLinhas(texto, larguraPt, f, false, medir);
    if (linhas.length * f * entrelinha <= alturaPt) return { fontePt: f, linhas, truncado: false };
  }
  const f = minPt;
  const max = Math.max(1, Math.floor(alturaPt / (f * entrelinha)));
  const linhas = quebrarLinhas(texto, larguraPt, f, false, medir);
  if (linhas.length <= max) return { fontePt: f, linhas, truncado: false };
  const corte = linhas.slice(0, max);
  let ultima = corte[max - 1]!;
  while (ultima.length > 0 && medir(`${ultima}…`, f, false) > larguraPt) ultima = ultima.slice(0, -1).trimEnd();
  corte[max - 1] = `${ultima}…`;
  return { fontePt: f, linhas: corte, truncado: true };
}

export interface LayoutEtiqueta {
  padding: number; // mm
  codigo: { fontePt: number; linhas: string[] };
  local: { fontePt: number; linhas: string[] } | null;
  marca: { fontePt: number; texto: string } | null;
  preco: { fontePt: number; texto: string } | null;
  descricao: { fontePt: number; linhas: string[]; truncado: boolean };
  barras: { alturaMm: number } | null;
}

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** calcula o layout de uma etiqueta (fontes e linhas) para o tamanho do modelo */
export function layoutEtiqueta(p: PecaEtiqueta, m: Pick<ModeloEtiqueta, "largura" | "altura">, campos: CamposEtiqueta, minPt: number, medir: Medidor): LayoutEtiqueta {
  const padding = Math.min(1.5, Math.max(0.8, m.altura * 0.06));
  const largPt = (m.largura - padding * 2) * PT_POR_MM;
  let restantePt = (m.altura - padding * 2) * PT_POR_MM;
  const piso = Math.min(minPt, 4); // código e localização nunca são cortados: podem descer até 4 pt
  const maxCod = Math.max(minPt, Math.min(14, m.altura * 0.42));

  const codigo = ajustarUmaLinha(p.codigo ?? "", largPt * (campos.preco ? 0.6 : 1), maxCod, piso, true, medir);
  restantePt -= codigo.linhas.length * codigo.fontePt * 1.15;

  const locTexto = (p.localizacao ?? "").trim();
  const local = locTexto ? ajustarUmaLinha(locTexto, largPt, Math.max(minPt, Math.min(11, m.altura * 0.32)), piso, true, medir) : null;
  if (local) restantePt -= local.linhas.length * local.fontePt * 1.15;

  const marca = campos.marca && p.marca ? { fontePt: Math.max(minPt, Math.min(8, m.altura * 0.22)), texto: p.marca } : null;
  if (marca) restantePt -= marca.fontePt * 1.15;
  const preco = campos.preco && p.valor_venda != null ? { fontePt: codigo.fontePt, texto: moeda(Number(p.valor_venda)) } : null;

  const barras = campos.barras ? { alturaMm: Math.max(3.5, Math.min(10, m.altura * 0.28)) } : null;
  if (barras) restantePt -= (barras.alturaMm + 0.6) * PT_POR_MM;

  const descricao = ajustarDescricao(p.nome, largPt, Math.max(restantePt, minPt * 1.15), Math.max(minPt, Math.min(10, m.altura * 0.45)), minPt, medir);
  return { padding, codigo, local, marca, preco, descricao, barras };
}
