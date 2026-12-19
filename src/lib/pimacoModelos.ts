// FEAT-IMP-002 — modelos de folha de etiquetas Pimaco (Inkjet + Laser).
//
// FONTE OFICIAL (todas as medidas abaixo): documento "Parâmetros de Impressão InkJet+Laser – Microsoft Word",
// CódFax 07.003, última revisão 06/08/09, publicado pela Pimaco em
//   https://editor.pimaco.com.br/downloads/parametros  →
//   https://editor.pimaco.com.br/documents/parametros/inkjet_a4/params_inkjet_a4_especiais_word_2007.doc
// (mesmos valores na versão "Word 2000, XP/2003", CódFax 015, revisão 06/07/2009, do mesmo endereço).
// O documento traz as medidas em centímetros; aqui estão convertidas para milímetros (×10), sem arredondar.
// Colunas do documento → campos: Margem Superior → margemSuperior; Margem Lateral → margemEsquerda;
// Densidade/Distância Vertical (passo de uma linha de etiquetas à seguinte) → passoVertical;
// Densidade/Distância Horizontal (passo de uma coluna à seguinte) → passoHorizontal;
// Altura/Largura da Etiqueta; Etiqueta por Linha → colunas; Linha por Página → linhas.
// Nenhum valor foi estimado: modelo sem medida na fonte oficial não entra na lista.
// 8096: "8096/8196/8296 | 1,27 | 0,32 | 7,62 | 6,98 | 6,98 | 6,98 | 3 | 3"; 6092: "6092 | 1,69 | 1,30 | 2,89 | 2,91 | 1,70 | 1,70 | 7 | 9".

export type TamanhoFolha = "A4" | "Carta";

export interface ModeloEtiqueta {
  id: string;
  /** como aparece na tela */
  nome: string;
  /** códigos Pimaco equivalentes (mesma medida) segundo a fonte */
  equivalentes: string;
  folha: TamanhoFolha;
  folhaLargura: number; // mm
  folhaAltura: number; // mm
  largura: number; // mm — largura da etiqueta
  altura: number; // mm — altura da etiqueta
  colunas: number;
  linhas: number;
  margemSuperior: number; // mm
  margemEsquerda: number; // mm
  passoHorizontal: number; // mm (início de uma coluna ao início da seguinte)
  passoVertical: number; // mm (início de uma linha ao início da seguinte)
  fonte: string;
}

export const FONTE_PIMACO =
  "https://editor.pimaco.com.br/documents/parametros/inkjet_a4/params_inkjet_a4_especiais_word_2007.doc";

export const FOLHAS: Record<TamanhoFolha, { largura: number; altura: number }> = {
  A4: { largura: 210, altura: 297 }, // "FOLHAS TAMANHO A4 – 21,0 X 29,7 cm"
  Carta: { largura: 215.9, altura: 279.4 }, // "FOLHAS TAMANHO CARTA - 21,59 X 27,94 cm"
};

type Def = Omit<ModeloEtiqueta, "folhaLargura" | "folhaAltura" | "fonte">;
const def = (d: Def): ModeloEtiqueta => ({
  ...d,
  folhaLargura: FOLHAS[d.folha].largura,
  folhaAltura: FOLHAS[d.folha].altura,
  fonte: FONTE_PIMACO,
});

export const MODELOS_PIMACO: ModeloEtiqueta[] = [
  // ---- A4 ----
  def({ id: "A4249", nome: "A4249 — 26 × 15 mm (126/folha)", equivalentes: "A4049 / A4249 / A4349", folha: "A4",
    largura: 26, altura: 15, colunas: 7, linhas: 18, margemSuperior: 13.5, margemEsquerda: 8, passoHorizontal: 28, passoVertical: 15 }),
  def({ id: "A4248", nome: "A4248 — 31 × 17 mm (96/folha)", equivalentes: "A4048 / A4248 / A4348", folha: "A4",
    largura: 31, altura: 17, colunas: 6, linhas: 16, margemSuperior: 12.5, margemEsquerda: 7, passoHorizontal: 33, passoVertical: 17 }),
  def({ id: "A4251", nome: "A4251 — 38,2 × 21,2 mm (65/folha)", equivalentes: "A4051 / A4251 / A4351", folha: "A4",
    largura: 38.2, altura: 21.2, colunas: 5, linhas: 13, margemSuperior: 10.7, margemEsquerda: 4.5, passoHorizontal: 40.7, passoVertical: 21.2 }),
  def({ id: "A4256", nome: "A4256 — 63,5 × 25,4 mm (33/folha)", equivalentes: "A4056 / A4256 / A4356 / A4056R", folha: "A4",
    largura: 63.5, altura: 25.4, colunas: 3, linhas: 11, margemSuperior: 8.8, margemEsquerda: 7.2, passoHorizontal: 66.1, passoVertical: 25.4 }),
  def({ id: "A4260", nome: "A4260 — 63,5 × 38,1 mm (21/folha)", equivalentes: "A4060 / A4260 / A4360", folha: "A4",
    largura: 63.5, altura: 38.1, colunas: 3, linhas: 7, margemSuperior: 15.2, margemEsquerda: 7.2, passoHorizontal: 66.1, passoVertical: 38.1 }),
  def({ id: "A4262", nome: "A4262 — 99 × 33,9 mm (16/folha)", equivalentes: "A4062 / A4262 / A4362", folha: "A4",
    largura: 99, altura: 33.9, colunas: 2, linhas: 8, margemSuperior: 12.9, margemEsquerda: 4.7, passoHorizontal: 101.6, passoVertical: 33.9 }),
  // ---- Carta ----
  def({ id: "6187", nome: "6187 — 44,4 × 12,7 mm (80/folha, Carta)", equivalentes: "6087 / 6187 / 6287", folha: "Carta",
    largura: 44.4, altura: 12.7, colunas: 4, linhas: 20, margemSuperior: 12.7, margemEsquerda: 14.5, passoHorizontal: 47.5, passoVertical: 12.7 }),
  def({ id: "6180", nome: "6180 — 66,7 × 25,4 mm (30/folha, Carta)", equivalentes: "6080 / 6180 / 6280 / 62580", folha: "Carta",
    largura: 66.7, altura: 25.4, colunas: 3, linhas: 10, margemSuperior: 12.7, margemEsquerda: 4.8, passoHorizontal: 69.8, passoVertical: 25.4 }),
  def({ id: "6181", nome: "6181 — 101,6 × 25,4 mm (20/folha, Carta)", equivalentes: "6081 / 6181 / 6281 / 62581", folha: "Carta",
    largura: 101.6, altura: 25.4, colunas: 2, linhas: 10, margemSuperior: 12.7, margemEsquerda: 4, passoHorizontal: 106.8, passoVertical: 25.4 }),
  def({ id: "6182", nome: "6182 — 101,6 × 33,9 mm (14/folha, Carta)", equivalentes: "6082 / 6182 / 6282 / 62582", folha: "Carta",
    largura: 101.6, altura: 33.9, colunas: 2, linhas: 7, margemSuperior: 21.2, margemEsquerda: 4, passoHorizontal: 106.8, passoVertical: 33.9 }),
  // ---- quadradas (as únicas quadradas do documento oficial) ----
  def({ id: "8096", nome: "8096 — 69,8 × 69,8 mm (9/folha, Carta)", equivalentes: "8096 / 8196 / 8296", folha: "Carta",
    largura: 69.8, altura: 69.8, colunas: 3, linhas: 3, margemSuperior: 12.7, margemEsquerda: 3.2, passoHorizontal: 69.8, passoVertical: 76.2 }),
  def({ id: "6092", nome: "6092 — 17 × 17 mm (63/folha, Carta)", equivalentes: "6092", folha: "Carta",
    largura: 17, altura: 17, colunas: 7, linhas: 9, margemSuperior: 16.9, margemEsquerda: 13, passoHorizontal: 29.1, passoVertical: 28.9 }),
];

export const MODELO_PERSONALIZADO_ID = "personalizado";

export function etiquetasPorFolha(m: Pick<ModeloEtiqueta, "colunas" | "linhas">): number {
  return m.colunas * m.linhas;
}

/** posição (mm) do canto superior esquerdo da etiqueta de índice i (0-based) na folha */
export function posicaoEtiqueta(m: ModeloEtiqueta, i: number): { x: number; y: number; coluna: number; linha: number } {
  const porFolha = etiquetasPorFolha(m);
  const k = i % porFolha;
  const linha = Math.floor(k / m.colunas);
  const coluna = k % m.colunas;
  return { x: m.margemEsquerda + coluna * m.passoHorizontal, y: m.margemSuperior + linha * m.passoVertical, coluna, linha };
}

/** nº de folhas: posições puladas (posição inicial − 1) + total de etiquetas */
export function folhasNecessarias(m: Pick<ModeloEtiqueta, "colunas" | "linhas">, totalEtiquetas: number, posicaoInicial: number): number {
  if (totalEtiquetas <= 0) return 0;
  return Math.ceil((totalEtiquetas + Math.max(1, posicaoInicial) - 1) / etiquetasPorFolha(m));
}

/** valida um modelo personalizado: etiquetas dentro da folha e sem sobreposição */
export function validarModelo(m: ModeloEtiqueta): string[] {
  const erros: string[] = [];
  const pos = [m.largura, m.altura, m.colunas, m.linhas, m.passoHorizontal, m.passoVertical];
  if (pos.some((v) => !(v > 0))) erros.push("Largura, altura, colunas, linhas e passos devem ser maiores que zero.");
  if (m.margemSuperior < 0 || m.margemEsquerda < 0) erros.push("Margens não podem ser negativas.");
  if (m.colunas > 1 && m.passoHorizontal < m.largura) erros.push("Passo horizontal menor que a largura: etiquetas se sobrepõem.");
  if (m.linhas > 1 && m.passoVertical < m.altura) erros.push("Passo vertical menor que a altura: etiquetas se sobrepõem.");
  const direita = m.margemEsquerda + (m.colunas - 1) * m.passoHorizontal + m.largura;
  const baixo = m.margemSuperior + (m.linhas - 1) * m.passoVertical + m.altura;
  if (direita > m.folhaLargura + 0.05) erros.push(`As etiquetas passam da largura da folha (${direita.toFixed(1)} > ${m.folhaLargura} mm).`);
  if (baixo > m.folhaAltura + 0.05) erros.push(`As etiquetas passam da altura da folha (${baixo.toFixed(1)} > ${m.folhaAltura} mm).`);
  return erros;
}
