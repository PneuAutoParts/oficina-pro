// F8 — leitura de extrato bancário no navegador: OFX (padrão dos bancos brasileiros, SGML ou XML) e CSV.
import { lerCSV, lerData, lerNumero, normalizarCabecalho } from "@/lib/csv";

export interface LinhaExtrato { data: string; descricao: string; valor: number; id?: string | undefined }
export interface Extrato { banco: string; linhas: LinhaExtrato[]; saldoFinal: number | null; ignoradas: number }

/** valor do extrato: "1.250,00", "-1250.00", "1.250,00 D", "C 150,00", "(150,00)" → número com sinal (D/débito e parênteses = negativo) */
export function lerValorExtrato(v: string | undefined): number | null {
  if (!v) return null;
  let s = v.trim(), neg = false;
  const cd = s.match(/^([CD])\s+(.+)$/i) ?? s.match(/^(.+?)\s*([CD])$/i);
  if (cd) { const letra = (/^[CD]$/i.test(cd[1]!) ? cd[1]! : cd[2]!).toUpperCase(); s = /^[CD]$/i.test(cd[1]!) ? cd[2]! : cd[1]!; neg = letra === "D"; }
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  const n = lerNumero(s);
  if (n == null) return null;
  return neg ? -Math.abs(n) : n;
}

const tag = (bloco: string, nome: string) => {
  // OFX SGML não fecha as tags: <TRNAMT>-10.50 (fim na próxima tag ou quebra de linha)
  const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, "i"));
  return m ? m[1]!.trim() : "";
};
const dataOFX = (s: string) => (/^\d{8}/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : null);

export function lerOFX(texto: string): Extrato {
  const banco = tag(texto, "ORG") || tag(texto, "BANKID");
  const blocos = texto.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>/i)[0]!);
  const linhas: LinhaExtrato[] = [];
  let ignoradas = 0;
  for (const b of blocos) {
    const data = dataOFX(tag(b, "DTPOSTED"));
    const valor = lerValorExtrato(tag(b, "TRNAMT"));
    if (valor === 0) continue;
    if (!data || valor == null) { ignoradas++; continue; }
    const desc = [tag(b, "NAME"), tag(b, "MEMO")].filter(Boolean).join(" · ") || tag(b, "TRNTYPE");
    linhas.push({ data, descricao: desc, valor: Math.round(valor * 100) / 100, id: tag(b, "FITID") || undefined });
  }
  const ledger = texto.split(/<LEDGERBAL>/i)[1];
  const saldo = ledger ? lerValorExtrato(tag(ledger, "BALAMT")) : null;
  return { banco, linhas, saldoFinal: saldo, ignoradas };
}

/** CSV: colunas Data, Descrição/Histórico e Valor (com sinal) — ou Crédito e Débito separados */
export function lerExtratoCSV(texto: string): Extrato {
  const { linhas } = lerCSV(texto);
  const col = (l: Record<string, string>, ...n: string[]) => { for (const c of n) { const v = l[normalizarCabecalho(c)]; if (v) return v; } return ""; };
  const out: LinhaExtrato[] = [];
  let ignoradas = 0;
  for (const l of linhas) {
    const data = lerData(col(l, "data", "data lancamento", "data do lancamento", "dt"));
    let valor = lerValorExtrato(col(l, "valor", "valor (r$)", "montante"));
    if (valor == null) {
      const cred = lerValorExtrato(col(l, "credito", "entrada")); const deb = lerValorExtrato(col(l, "debito", "saida"));
      if (cred) valor = Math.abs(cred); else if (deb) valor = -Math.abs(deb);
    }
    if (valor === 0) continue;
    if (!data || valor == null) { if (Object.values(l).some((x) => x && x.trim())) ignoradas++; continue; }
    out.push({ data, descricao: col(l, "descricao", "historico", "lancamento", "detalhe") || "(sem descrição)", valor: Math.round(valor * 100) / 100, id: col(l, "id", "documento", "fitid") || undefined });
  }
  return { banco: "", linhas: out, saldoFinal: null, ignoradas };
}

export function lerExtrato(nome: string, texto: string): Extrato {
  return /\.ofx$/i.test(nome) || /<OFX>|OFXHEADER/i.test(texto.slice(0, 2000)) ? lerOFX(texto) : lerExtratoCSV(texto);
}
