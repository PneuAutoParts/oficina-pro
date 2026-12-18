// FEAT-IMP-002 — gerador de código de barras Code 128 (subconjunto B), sem dependência externa.
// O código interno da peça (pecas.codigo) é a fonte; pecas.codigo_barras não é usado (0 preenchidos).
// Implementação da tabela padrão do Code 128 (ISO/IEC 15417): cada símbolo = 6 elementos (barra/espaço)
// somando 11 módulos; STOP = 7 elementos (13 módulos). Conferido no teste contra a biblioteca python-barcode.

const PADROES = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];
const START_B = 104;
const STOP = 106;

/** true se todos os caracteres cabem no Code 128 B (ASCII 32–126) */
export function code128Suportado(texto: string): boolean {
  return texto.length > 0 && [...texto].every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) <= 126);
}

/** valores dos símbolos (start, dados, checksum, stop) */
export function code128Valores(texto: string): number[] {
  if (!code128Suportado(texto)) throw new Error("Código com caractere não suportado pelo Code 128.");
  const dados = [...texto].map((c) => c.charCodeAt(0) - 32);
  let soma = START_B;
  dados.forEach((v, i) => { soma += v * (i + 1); });
  return [START_B, ...dados, soma % 103, STOP];
}

/** sequência de larguras (em módulos) alternando barra, espaço, barra… — inclui a barra final do STOP */
export function code128Larguras(texto: string): number[] {
  return code128Valores(texto).flatMap((v) => [...PADROES[v]!].map(Number));
}

/** nº total de módulos (sem zonas de silêncio) */
export function code128Modulos(texto: string): number {
  return code128Larguras(texto).reduce((a, b) => a + b, 0);
}

/** retângulos das barras em módulos: [x, largura][] */
export function code128Barras(texto: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let x = 0;
  code128Larguras(texto).forEach((w, i) => {
    if (i % 2 === 0) out.push([x, w]);
    x += w;
  });
  return out;
}
