// FEAT-IMP-002 — modelos de folha de etiquetas Pimaco (Inkjet + Laser) e formatos de marketplace.
//
// FONTE OFICIAL (todas as medidas Pimaco abaixo): documento "Parâmetros de Impressão InkJet+Laser – Microsoft Word",
// CódFax 07.003, última revisão 06/08/09, publicado pela Pimaco em
//   https://editor.pimaco.com.br/downloads/parametros  →
//   https://editor.pimaco.com.br/documents/parametros/inkjet_a4/params_inkjet_a4_especiais_word_2007.doc
// A tabela TABELA_CARTA / TABELA_A4 abaixo é a tabela do documento copiada linha a linha, em centímetros, na ordem
// das colunas do documento: Código Pimaco | Margem Superior | Margem Lateral | Densidade Vertical |
// Densidade horizontal | Altura da Etiqueta | Largura da Etiqueta | Etiqueta por Linha | Linha por Página.
// Conversão: cm × 10 = mm. Densidade = passo (início de uma etiqueta ao início da seguinte).
// Onde o documento traz passo 0 ou "-" (modelos de 1 coluna/1 linha: 6085, 6086, 8099L, A4267, A4268) o passo
// não é usado; aqui fica igual ao tamanho da etiqueta só para a validação.
// Nenhum valor foi estimado: modelo sem medida na fonte oficial não entra na lista.

export type TamanhoFolha = "A4" | "Carta" | "Rolo";
export type GrupoModelo = "A4" | "Carta" | "Marketplace";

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
  grupo?: GrupoModelo;
  /** texto extra para a busca e a dica (ex.: "Mercado Livre, Shopee") */
  observacao?: string;
}

export const FONTE_PIMACO =
  "https://editor.pimaco.com.br/documents/parametros/inkjet_a4/params_inkjet_a4_especiais_word_2007.doc";

export const FOLHAS: Record<Exclude<TamanhoFolha, "Rolo">, { largura: number; altura: number }> = {
  A4: { largura: 210, altura: 297 }, // "FOLHAS TAMANHO A4 – 21,0 X 29,7 cm"
  Carta: { largura: 215.9, altura: 279.4 }, // "FOLHAS TAMANHO CARTA - 21,59 X 27,94 cm"
};

// [id usado no sistema, códigos como no documento, linha do documento em cm]
const TABELA_CARTA: [string, string, string][] = [
  ["3180", "3080/3180", "1,27 0,48 2,54 6,98 2,54 6,67 3 10"],
  ["3181", "3081/3181", "1,27 0,40 2,54 10,68 2,54 10,16 2 10"],
  ["3182", "3082/3182", "2,12 0,40 3,39 10,68 3,39 10,16 2 7"],
  ["5580A", "5580A/5580M/5580V", "1,27 0,48 2,54 6,98 2,54 6,67 3 10"],
  ["6180", "6080/6180/6280/62580", "1,27 0,48 2,54 6,98 2,54 6,67 3 10"],
  ["6181", "6081/6181/6281/62581", "1,27 0,40 2,54 10,68 2,54 10,16 2 10"],
  ["6182", "6082/6182/6282/62582", "2,12 0,40 3,39 10,68 3,39 10,16 2 7"],
  ["6183", "6083/6183/6283", "1,27 0,40 5,08 10,68 5,08 10,16 2 5"],
  ["6184", "6084/6184/6284", "1,27 0,40 8,47 10,68 8,47 10,16 2 3"],
  ["6185", "6085/6185/6285", "0 0 0 0 27,94 21,59 1 1"],
  ["6286", "6086/6286", "0,16 0,16 13,81 0 13,81 21,27 1 2"],
  ["6187", "6087/6187/6287", "1,27 1,45 1,27 4,75 1,27 4,44 4 20"],
  ["6288", "6088/6288", "0,16 0,16 13,81 10,64 13,81 10,64 2 2"],
  ["6089", "6089", "1,27 1,45 1,69 4,75 1,69 4,44 4 15"],
  ["6092", "6092", "1,69 1,30 2,89 2,91 1,70 1,70 7 9"],
  ["6293", "6093/6293", "1,51 1,45 4,41 5,20 2,74 3,10 4 6"],
  ["6094", "6094", "1,67 1,90 6,60 6,75 4,85 4,35 3 4"],
  ["6095", "6095", "2,12 1,70 5,93 9,63 5,93 8,57 2 4"],
  ["7188", "7088/7188/7089", "1,27 1,90 5,08 8,89 5,08 8,89 2 5"],
  ["8096", "8096/8196/8296", "1,27 0,32 7,62 6,98 6,98 6,98 3 3"],
  ["8098", "8098", "1,27 1,27 4,23 10,16 4,23 8,89 2 6"],
  ["8099F", "8099F", "2,33 2,72 4,66 8,38 4,66 7,78 2 5"],
  ["8099L", "8099L", "1,27 3,41 1,69 - 1,69 14,76 1 15"],
];
const TABELA_A4: [string, string, string][] = [
  ["A4248", "A4048/A4248/A4348", "1,25 0,7 1,70 3,30 1,70 3,10 6 16"],
  ["A4249", "A4049/A4249/A4349", "1,35 0,8 1,50 2,80 1,50 2,60 7 18"],
  ["A4250", "A4050/A4250/A4350", "0,9 0,47 5,58 10,16 5,58 9,90 2 5"],
  ["A4251", "A4051/A4251/A4351", "1,07 0,45 2,12 4,07 2,12 3,82 5 13"],
  ["A4254", "A4054/A4254/A4354/A4054R", "0,88 0,47 2,54 10,16 2,54 9,90 2 11"],
  ["A4255", "A4055/A4255/A4355", "0,9 0,72 3,10 6,61 3,10 6,35 3 9"],
  ["A4256", "A4056/A4256/A4356/A4056R", "0,88 0,72 2,54 6,61 2,54 6,35 3 11"],
  ["A4260", "A4060/A4260/A4360", "1,52 0,72 3,81 6,61 3,81 6,35 3 7"],
  ["A4261", "A4261/A4361", "0,91 0,72 4,65 6,61 4,65 6,35 3 6"],
  ["A4262", "A4062/A4262/A4362", "1,29 0,47 3,39 10,16 3,39 9,90 2 8"],
  ["A4263", "A4063/A4263/A4363/A4063R", "1,52 0,47 3,81 10,16 3,81 9,90 2 7"],
  ["A4264", "A4264/A4364", "0,47 0,72 7,19 6,61 7,19 6,35 3 4"],
  ["A4265", "A4265/A4365", "1,30 0,47 6,78 10,16 6,78 9,90 2 4"],
  ["A4267", "A4067/A4267/A4367", "0,43 0,50 28,85 20,00 28,85 20,00 1 1"],
  ["A4268", "A4268/A4368", "0,51 0,51 14,34 19,99 14,34 19,99 1 2"],
];

const cmParaMm = (v: string) => (v === "-" ? 0 : Math.round(Number(v.replace(",", ".")) * 100) / 10);
const fmt = (n: number) => String(n).replace(".", ",");

function deTabela(folha: "A4" | "Carta", [id, codigos, linha]: [string, string, string]): ModeloEtiqueta {
  const [sup, lat, dv, dh, alt, larg, col, lin] = linha.split(" ");
  const altura = cmParaMm(alt!), largura = cmParaMm(larg!);
  const colunas = Number(col), linhas = Number(lin);
  const porFolha = colunas * linhas;
  return {
    id,
    nome: `${id} — ${fmt(largura)} × ${fmt(altura)} mm (${porFolha}/folha${folha === "Carta" ? ", Carta" : ""})`,
    equivalentes: codigos.split("/").join(" / "),
    folha, folhaLargura: FOLHAS[folha].largura, folhaAltura: FOLHAS[folha].altura,
    largura, altura, colunas, linhas,
    margemSuperior: cmParaMm(sup!), margemEsquerda: cmParaMm(lat!),
    passoHorizontal: cmParaMm(dh!) || largura, passoVertical: cmParaMm(dv!) || altura,
    fonte: FONTE_PIMACO, grupo: folha,
  };
}

/** modelos Pimaco do documento oficial (A4 primeiro, depois Carta) */
export const MODELOS_PIMACO: ModeloEtiqueta[] = [
  ...TABELA_A4.map((l) => deTabela("A4", l)),
  ...TABELA_CARTA.map((l) => deTabela("Carta", l)),
];

const pimaco = (id: string) => MODELOS_PIMACO.find((m) => m.id === id)!;

/**
 * Formatos usados nas etiquetas de pedidos de marketplace.
 * - Térmica 10 × 15 cm (100 × 150 mm), rolo, 1 por página: formato das etiquetas de envio "personalizadas"
 *   de Mercado Livre/Shopee e da DANFE simplificada em impressora térmica (Zebra, Elgin, Argox…).
 *   Fonte: guias de envio UpSeller (Shopee: etiqueta padrão A4 ou personalizada 10×15 cm) e fabricantes de
 *   etiqueta térmica 10×15; o marketplace não publica medida diferente.
 * - Em folha: os modelos Pimaco oficiais de 1 por folha (A4267), 2 por folha (A4268) e 4 por folha (6288),
 *   para quem imprime o PDF do marketplace em jato de tinta/laser.
 */
export const MODELOS_MARKETPLACE: ModeloEtiqueta[] = [
  {
    id: "TERMICA-100x150", nome: "Térmica 10 × 15 cm — rolo, 1 por página", equivalentes: "rolo térmico 100 × 150 mm",
    folha: "Rolo", folhaLargura: 100, folhaAltura: 150, largura: 100, altura: 150, colunas: 1, linhas: 1,
    margemSuperior: 0, margemEsquerda: 0, passoHorizontal: 100, passoVertical: 150,
    fonte: "padrão de mercado das etiquetas de envio (Mercado Livre, Shopee, DANFE simplificada)", grupo: "Marketplace",
    observacao: "Mercado Livre, Shopee, Amazon, DANFE simplificada, Zebra, Elgin, Argox",
  },
  { ...pimaco("A4267"), id: "MKT-A4267", nome: "A4 inteira — 1 por folha (Pimaco A4267)", grupo: "Marketplace", observacao: "etiqueta de envio em folha A4" },
  { ...pimaco("A4268"), id: "MKT-A4268", nome: "A4 meia folha — 2 por folha (Pimaco A4268)", grupo: "Marketplace", observacao: "etiqueta de envio em folha A4" },
  { ...pimaco("6288"), id: "MKT-6288", nome: "Carta — 4 por folha (Pimaco 6288)", grupo: "Marketplace", observacao: "etiqueta de envio em folha Carta" },
];

/** todos os modelos prontos (marketplace + Pimaco), para a lista com busca */
export const MODELOS_PRONTOS: ModeloEtiqueta[] = [...MODELOS_MARKETPLACE, ...MODELOS_PIMACO];

/** busca por código (qualquer equivalente), medida ("63,5", "63.5x25", "10x15") ou texto da observação */
export function buscarModelos(modelos: ModeloEtiqueta[], termo: string): ModeloEtiqueta[] {
  const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/,/g, ".").replace(/\s+/g, "");
  const partes = norm(termo).split(/[×x*]/).filter(Boolean);
  if (!partes.length) return modelos;
  return modelos.filter((m) => {
    const alvo = norm(`${m.id} ${m.nome} ${m.equivalentes} ${m.observacao ?? ""} ${m.largura}x${m.altura} ${m.largura / 10}x${m.altura / 10}`);
    return partes.every((p) => alvo.includes(p));
  });
}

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

/** prefixo do id de modelo salvo pela oficina (config_oficina.etiqueta_modelos_salvos) */
export const PREFIXO_SALVO = "salvo-";

/** lê a lista salva (jsonb) aceitando só modelos completos e válidos */
export function lerModelosSalvos(raw: unknown): ModeloEtiqueta[] {
  if (!Array.isArray(raw)) return [];
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);
  const out: ModeloEtiqueta[] = [];
  for (const r of raw as Partial<Record<keyof ModeloEtiqueta, unknown>>[]) {
    if (!r || typeof r !== "object" || typeof r.id !== "string" || !r.id.startsWith(PREFIXO_SALVO)) continue;
    const folha = r.folha === "A4" || r.folha === "Carta" || r.folha === "Rolo" ? r.folha : null;
    if (!folha) continue;
    const m: ModeloEtiqueta = {
      id: r.id, nome: typeof r.nome === "string" && r.nome.trim() ? r.nome.trim().slice(0, 60) : "Modelo salvo",
      equivalentes: "modelo salvo da oficina", folha,
      folhaLargura: folha === "Rolo" ? num(r.folhaLargura) : FOLHAS[folha].largura,
      folhaAltura: folha === "Rolo" ? num(r.folhaAltura) : FOLHAS[folha].altura,
      largura: num(r.largura), altura: num(r.altura), colunas: Math.floor(num(r.colunas)), linhas: Math.floor(num(r.linhas)),
      margemSuperior: num(r.margemSuperior), margemEsquerda: num(r.margemEsquerda),
      passoHorizontal: num(r.passoHorizontal), passoVertical: num(r.passoVertical),
      fonte: "medidas informadas pela oficina",
    };
    if (validarModelo(m).length === 0) out.push(m);
  }
  return out;
}

/** o que é gravado no banco para um modelo salvo (só medidas, sem textos derivados) */
export function paraGravar(m: ModeloEtiqueta) {
  const { id, nome, folha, folhaLargura, folhaAltura, largura, altura, colunas, linhas, margemSuperior, margemEsquerda, passoHorizontal, passoVertical } = m;
  return { id, nome, folha, folhaLargura, folhaAltura, largura, altura, colunas, linhas, margemSuperior, margemEsquerda, passoHorizontal, passoVertical };
}
