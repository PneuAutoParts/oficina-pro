// F7 — CSV para exportar e importar (padrão brasileiro: separador ";", vírgula decimal, BOM para o Excel abrir com acento).

export type Coluna<T> = { titulo: string; valor: (l: T) => string | number | null | undefined };

const celula = (v: string | number | null | undefined) => {
  if (v == null) return "";
  const s = typeof v === "number" ? (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",")) : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** gera e baixa o arquivo .csv */
export function baixarCSV<T>(nome: string, colunas: Coluna<T>[], linhas: T[]) {
  const txt = [colunas.map((c) => celula(c.titulo)).join(";"), ...linhas.map((l) => colunas.map((c) => celula(c.valor(l))).join(";"))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + txt], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = nome.endsWith(".csv") ? nome : `${nome}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** lê CSV (separador ";" ou ",", aspas, quebra de linha dentro de aspas) → linhas como objeto pelo cabeçalho */
export function lerCSV(texto: string): { cabecalho: string[]; linhas: Array<Record<string, string>> } {
  const t = texto.replace(/^\uFEFF/, "");
  const primeira = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = []; let campo = ""; let linha: string[] = []; let aspas = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]!;
    if (aspas) {
      if (ch === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) { linha.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo); campo = "";
      if (linha.some((c) => c.trim() !== "")) linhas.push(linha);
      linha = [];
    } else campo += ch;
  }
  linha.push(campo);
  if (linha.some((c) => c.trim() !== "")) linhas.push(linha);
  const cabecalho = (linhas.shift() ?? []).map((c) => c.trim());
  return { cabecalho, linhas: linhas.map((l) => Object.fromEntries(cabecalho.map((h, i) => [normalizarCabecalho(h), (l[i] ?? "").trim()]))) };
}

/** "Data de Vencimento" → "data de vencimento" (sem acento, minúsculo) para achar a coluna */
export const normalizarCabecalho = (h: string) => h.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** "1.234,56" | "1234.56" | "R$ 10" → número */
export function lerNumero(v: string | undefined): number | null {
  if (!v) return null;
  let s = v.replace(/[R$\s]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** "31/12/2026" | "2026-12-31" → "2026-12-31" */
export function lerData(v: string | undefined): string | null {
  if (!v) return null;
  const br = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  let iso: string | null = null;
  if (br) { const a = br[3]!.length === 2 ? `20${br[3]}` : br[3]!; iso = `${a}-${br[2]!.padStart(2, "0")}-${br[1]!.padStart(2, "0")}`; }
  else if (/^\d{4}-\d{2}-\d{2}$/.test(v)) iso = v;
  if (!iso) return null;
  // confere se a data existe (31/13 ou 30/02 não passam)
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? iso : null;
}

export const dataBR = (iso: string | null | undefined) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("pt-BR") : "");
