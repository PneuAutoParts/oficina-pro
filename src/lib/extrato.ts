// F8 — leitura de extrato bancário no navegador: OFX (padrão dos bancos brasileiros, SGML ou XML) e CSV.
import { lerCSV, lerData, lerNumero, normalizarCabecalho } from "@/lib/csv";

export interface LinhaExtrato { data: string; descricao: string; valor: number; id?: string | undefined }
export interface Extrato { banco: string; linhas: LinhaExtrato[]; saldoFinal: number | null }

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
  for (const b of blocos) {
    const data = dataOFX(tag(b, "DTPOSTED"));
    const valor = Number(tag(b, "TRNAMT").replace(",", "."));
    if (!data || !Number.isFinite(valor) || valor === 0) continue;
    const desc = [tag(b, "NAME"), tag(b, "MEMO")].filter(Boolean).join(" · ") || tag(b, "TRNTYPE");
    linhas.push({ data, descricao: desc, valor: Math.round(valor * 100) / 100, id: tag(b, "FITID") || undefined });
  }
  const ledger = texto.split(/<LEDGERBAL>/i)[1];
  const saldo = ledger ? Number(tag(ledger, "BALAMT").replace(",", ".")) : NaN;
  return { banco, linhas, saldoFinal: Number.isFinite(saldo) ? saldo : null };
}

/** CSV: colunas Data, Descrição/Histórico e Valor (com sinal) — ou Crédito e Débito separados */
export function lerExtratoCSV(texto: string): Extrato {
  const { linhas } = lerCSV(texto);
  const col = (l: Record<string, string>, ...n: string[]) => { for (const c of n) { const v = l[normalizarCabecalho(c)]; if (v) return v; } return ""; };
  const out: LinhaExtrato[] = [];
  for (const l of linhas) {
    const data = lerData(col(l, "data", "data lancamento", "data do lancamento", "dt"));
    let valor = lerNumero(col(l, "valor", "valor (r$)", "montante"));
    if (valor == null) {
      const cred = lerNumero(col(l, "credito", "entrada")); const deb = lerNumero(col(l, "debito", "saida"));
      if (cred) valor = Math.abs(cred); else if (deb) valor = -Math.abs(deb);
    }
    if (!data || valor == null || valor === 0) continue;
    out.push({ data, descricao: col(l, "descricao", "historico", "lancamento", "detalhe") || "(sem descrição)", valor: Math.round(valor * 100) / 100, id: col(l, "id", "documento", "fitid") || undefined });
  }
  return { banco: "", linhas: out, saldoFinal: null };
}

export function lerExtrato(nome: string, texto: string): Extrato {
  return /\.ofx$/i.test(nome) || /<OFX>|OFXHEADER/i.test(texto.slice(0, 2000)) ? lerOFX(texto) : lerExtratoCSV(texto);
}
