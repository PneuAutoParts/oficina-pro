// F9 / FEAT-NF-002 — leitura e validação do XML da NF-e (modelo 55, layout 4.00) no navegador.
// Confere: estrutura, chave de acesso (44 dígitos + dígito verificador módulo 11, igual ao Id e ao protocolo),
// CNPJ do emitente (dígitos), destinatário = CNPJ da empresa (quando cadastrado), autorização da SEFAZ (cStat 100),
// soma dos itens × total, total da nota × duplicatas, e avisa nota de homologação (sem valor fiscal).
// A assinatura digital é conferida só quanto à PRESENÇA (a verificação criptográfica fica com a consulta à SEFAZ, fase 2).

export type Gravidade = "erro" | "aviso" | "ok";
export interface Checagem { gravidade: Gravidade; texto: string }
export interface ItemNFe { n: number; codigo: string; ean: string | null; descricao: string; ncm: string; cfop: string; unidade: string; quantidade: number; valor_unitario: number; valor_total: number }
export interface Duplicata { numero: string; vencimento: string; valor: number }
export interface NFe {
  chave: string; numero: string; serie: string; emissao: string; natureza: string; protocolo: string | null; cStat: string | null; motivo: string | null; ambiente: "producao" | "homologacao";
  emitente: { cnpj: string; razao_social: string; nome_fantasia: string | null; ie: string | null; uf: string | null; municipio: string | null; telefone: string | null };
  destinatario: { cnpj: string | null; nome: string | null };
  itens: ItemNFe[]; duplicatas: Duplicata[];
  totais: { vProd: number; vFrete: number; vSeg: number; vDesc: number; vIPI: number; vST: number; vOutro: number; vICMS: number; vNF: number; vFCPST: number; vII: number; vIPIDevol: number; vICMSDeson: number };
  checagens: Checagem[];
}

const soDig = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");
/** elementos com a tag (qualquer namespace), como array — funciona em qualquer leitor de XML */
const todos = (el: Element | Document | null | undefined, tag: string): Element[] => {
  if (!el) return [];
  const l = el.getElementsByTagNameNS("*", tag); const out: Element[] = [];
  for (let i = 0; i < l.length; i++) out.push(l.item(i)!);
  return out;
};
const num = (s: string | null | undefined) => { const n = Number((s ?? "").trim()); return Number.isFinite(n) ? n : 0; };
const r2 = (n: number) => Math.round(n * 100) / 100;

export function dvChave(c43: string): string {
  const pesos = [2, 3, 4, 5, 6, 7, 8, 9];
  let s = 0;
  [...c43].reverse().forEach((d, i) => { s += Number(d) * pesos[i % 8]!; });
  const r = s % 11;
  return r < 2 ? "0" : String(11 - r);
}
export const chaveValida = (c: string) => /^\d{44}$/.test(c) && dvChave(c.slice(0, 43)) === c[43];

export function cnpjValido(c: string): boolean {
  const d = soDig(c);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (base: string, pesos: number[]) => { const s = [...base].reduce((a, x, i) => a + Number(x) * pesos[i]!, 0); const r = s % 11; return r < 2 ? 0 : 11 - r; };
  const d1 = calc(d.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calc(d.slice(0, 12) + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d.endsWith(`${d1}${d2}`);
}

/** lê o XML e devolve a nota com a lista de checagens; lança erro só quando não é uma NF-e */
export function lerNFe(xml: string, cnpjEmpresa?: string | null): NFe {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length || !doc.documentElement) throw new Error("O arquivo não é um XML válido.");
  const inf = todos(doc, "infNFe")[0];
  if (!inf) throw new Error("Este XML não é de uma NF-e (não tem o grupo infNFe). Confira se é o XML da nota e não de outro documento.");
  const q = (el: Element | Document | undefined | null, tag: string) => todos(el, tag)[0]?.textContent?.trim() ?? null;
  const grupo = (tag: string, el: Element | Document = inf) => todos(el, tag)[0] ?? null;
  const checagens: Checagem[] = [];
  const add = (gravidade: Gravidade, texto: string) => checagens.push({ gravidade, texto });

  const ide = grupo("ide"); const emit = grupo("emit"); const dest = grupo("dest"); const tot = grupo("ICMSTot");
  const prot = todos(doc, "infProt")[0] ?? null;
  const idChave = (inf.getAttribute("Id") ?? "").replace(/^NFe/, "");
  const chaveProt = q(prot, "chNFe");
  const chave = idChave || chaveProt || "";
  const modelo = q(ide, "mod");
  if (modelo && modelo !== "55") add("erro", `Modelo ${modelo}: esta importação é para NF-e (modelo 55). NFC-e (65) é cupom de consumidor.`);
  if ((inf.getAttribute("versao") ?? "") !== "4.00") add("aviso", `Layout ${inf.getAttribute("versao") ?? "?"} (o atual é 4.00). Os dados podem vir incompletos.`);

  if (!chaveValida(chave)) add("erro", `Chave de acesso inválida (dígito verificador não confere): ${chave || "ausente"}.`);
  else add("ok", "Chave de acesso válida (44 dígitos, dígito verificador confere).");
  if (chaveProt && idChave && chaveProt !== idChave) add("erro", "A chave do protocolo é diferente da chave da nota.");

  const emitCnpj = soDig(q(emit, "CNPJ") ?? q(emit, "CPF"));
  if (emitCnpj.length === 14 && !cnpjValido(emitCnpj)) add("erro", `CNPJ do emitente inválido: ${emitCnpj}.`);
  else if (emitCnpj.length === 14) add("ok", "CNPJ do emitente válido.");
  if (chaveValida(chave) && emitCnpj && chave.slice(6, 20) !== emitCnpj.padStart(14, "0")) add("erro", "O CNPJ dentro da chave é diferente do CNPJ do emitente.");

  const destCnpj = soDig(q(dest, "CNPJ") ?? q(dest, "CPF")) || null;
  const emp = soDig(cnpjEmpresa);
  if (!emp) add("aviso", "CNPJ da empresa não cadastrado (Configurações → Oficina): não deu para conferir se a nota foi emitida para você.");
  else if (destCnpj !== emp) add("erro", `Nota emitida para outro destinatário (${destCnpj ?? "sem CNPJ"}), não para a sua empresa (${emp}).`);
  else add("ok", "Destinatário é a sua empresa.");

  const cStat = q(prot, "cStat"); const motivo = q(prot, "xMotivo");
  if (!prot) add("aviso", "XML sem o protocolo de autorização (nfeProc). Peça ao fornecedor o XML autorizado.");
  else if (cStat === "100" || cStat === "150") add("ok", `Autorizada pela SEFAZ (protocolo ${q(prot, "nProt")}).`);
  else add("erro", `A SEFAZ não autorizou esta nota: ${cStat} — ${motivo ?? ""}.`);
  const ambiente = q(ide, "tpAmb") === "2" ? "homologacao" : "producao";
  if (ambiente === "homologacao") add("aviso", "Nota de HOMOLOGAÇÃO (teste, sem valor fiscal).");
  if (!todos(doc, "Signature").length) add("aviso", "XML sem assinatura digital.");

  const itens: ItemNFe[] = todos(inf, "det").map((det, i) => {
    const prod = todos(det, "prod")[0]!;
    const ean = q(prod, "cEAN");
    return {
      n: Number(det.getAttribute("nItem") ?? i + 1), codigo: q(prod, "cProd") ?? "", ean: ean && /^\d{8,14}$/.test(ean) ? ean : null,
      descricao: q(prod, "xProd") ?? "", ncm: q(prod, "NCM") ?? "", cfop: q(prod, "CFOP") ?? "", unidade: q(prod, "uCom") ?? "",
      quantidade: num(q(prod, "qCom")), valor_unitario: num(q(prod, "vUnCom")), valor_total: num(q(prod, "vProd")),
    };
  });
  if (!itens.length) add("erro", "Nota sem itens.");
  const totais = {
    vProd: num(q(tot, "vProd")), vFrete: num(q(tot, "vFrete")), vSeg: num(q(tot, "vSeg")), vDesc: num(q(tot, "vDesc")), vIPI: num(q(tot, "vIPI")),
    vST: num(q(tot, "vST")), vOutro: num(q(tot, "vOutro")), vICMS: num(q(tot, "vICMS")), vNF: num(q(tot, "vNF")),
    // também entram no vNF (layout 4.00): FCP-ST, imposto de importação, IPI devolvido; o ICMS desonerado sai
    vFCPST: num(q(tot, "vFCPST")), vII: num(q(tot, "vII")), vIPIDevol: num(q(tot, "vIPIDevol")), vICMSDeson: num(q(tot, "vICMSDeson")),
  };
  const somaItens = r2(itens.reduce((s, i) => s + i.valor_total, 0));
  if (Math.abs(somaItens - totais.vProd) > 0.02) add("erro", `Soma dos itens (${somaItens.toFixed(2)}) diferente do total de produtos (${totais.vProd.toFixed(2)}).`);
  const esperado = r2(totais.vProd + totais.vFrete + totais.vSeg + totais.vOutro + totais.vIPI + totais.vST + totais.vFCPST + totais.vII + totais.vIPIDevol - totais.vDesc - totais.vICMSDeson);
  if (Math.abs(esperado - totais.vNF) > 0.05) add("erro", `O total da nota (${totais.vNF.toFixed(2)}) não fecha com produtos + frete + seguro + outras + IPI + ST + FCP-ST + II − desconto − ICMS desonerado (${esperado.toFixed(2)}).`);
  else add("ok", "Totais da nota conferem.");
  for (const it of itens) if (Math.abs(r2(it.quantidade * it.valor_unitario) - it.valor_total) > 0.05) add("aviso", `Item ${it.n}: quantidade × valor unitário diferente do valor do item.`);

  const duplicatas: Duplicata[] = todos(inf, "dup").map((d) => ({ numero: q(d, "nDup") ?? "", vencimento: (q(d, "dVenc") ?? "").slice(0, 10), valor: num(q(d, "vDup")) }));
  if (duplicatas.length) {
    const somaDup = r2(duplicatas.reduce((s, d) => s + d.valor, 0));
    if (Math.abs(somaDup - totais.vNF) > 0.05) add("aviso", `Soma das duplicatas (${somaDup.toFixed(2)}) diferente do total da nota: as parcelas serão ajustadas na importação.`);
    else add("ok", `${duplicatas.length} duplicata(s) somando o total da nota.`);
  } else add("aviso", "Nota sem duplicatas: informe o vencimento da conta a pagar.");

  return {
    chave, numero: q(ide, "nNF") ?? "", serie: q(ide, "serie") ?? "", emissao: (q(ide, "dhEmi") ?? q(ide, "dEmi") ?? "").slice(0, 10), natureza: q(ide, "natOp") ?? "",
    protocolo: q(prot, "nProt"), cStat, motivo, ambiente,
    emitente: { cnpj: emitCnpj, razao_social: q(emit, "xNome") ?? "", nome_fantasia: q(emit, "xFant"), ie: q(emit, "IE"), uf: q(grupo("enderEmit"), "UF"), municipio: q(grupo("enderEmit"), "xMun"), telefone: q(grupo("enderEmit"), "fone") },
    destinatario: { cnpj: destCnpj, nome: q(dest, "xNome") },
    itens, duplicatas, totais, checagens,
  };
}

export const temErro = (n: NFe) => n.checagens.some((c) => c.gravidade === "erro");
