// PDV-001 — cupom de venda em bobina de 80 mm (impressora térmica comum, pelo próprio navegador).
// É COMPROVANTE NÃO FISCAL: o documento fiscal do PDV é a NFC-e (modelo 65), emitida à parte pelo provedor de notas.
// Abre uma janela só com o cupom (assim a página do sistema não muda de tamanho) e chama a impressão.
export interface CupomDados {
  oficina: { nome: string; cnpj?: string | null; endereco?: string | null; telefone?: string | null; logo?: string | null };
  numero: string;
  quando: Date;
  cliente?: string | null;
  vendedor?: string | null;
  itens: Array<{ nome: string; codigo?: string | null; quantidade: number; valor_unitario: number }>;
  desconto: number;
  total: number;
  pagamentos: Array<{ forma: string; valor: number; vencimento?: string; recebido?: boolean }>;
  recebido?: number | null;
  troco?: number | null;
  observacao?: string | null;
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const qtd = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const NOME_FORMA: Record<string, string> = { pix: "PIX", dinheiro: "Dinheiro", debito: "Débito", credito: "Crédito", boleto: "Boleto", transferencia: "Transferência", cheque: "Cheque" };

export function htmlCupom(d: CupomDados): string {
  const itens = d.itens.map((i) => `
    <div class="item"><div>${esc(i.nome)}${i.codigo ? ` <span class="m">(${esc(i.codigo)})</span>` : ""}</div>
    <div class="l"><span>${qtd(i.quantidade)} x ${brl(i.valor_unitario)}</span><b>${brl(Math.round(i.quantidade * i.valor_unitario * 100) / 100)}</b></div></div>`).join("");
  const pags = d.pagamentos.map((p) => `<div class="l"><span>${esc(NOME_FORMA[p.forma] ?? p.forma)}${p.recebido === false && p.vencimento ? ` · vence ${new Date(`${p.vencimento}T12:00:00`).toLocaleDateString("pt-BR")}` : ""}</span><span>${brl(p.valor)}</span></div>`).join("");
  const subtotal = d.itens.reduce((s, i) => s + Math.round(i.quantidade * i.valor_unitario * 100) / 100, 0);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(d.numero)}</title><style>
    @page { size: 80mm auto; margin: 3mm; }
    * { box-sizing: border-box; }
    body { width: 74mm; margin: 0 auto; font: 12px/1.35 "Courier New", monospace; color: #000; }
    .c { text-align: center; } .m { font-size: 10px; } .l { display: flex; justify-content: space-between; gap: 6px; }
    hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; } .item { margin: 3px 0; } h1 { font-size: 14px; margin: 2px 0; }
    .t { font-size: 15px; font-weight: bold; } img { max-width: 50mm; max-height: 18mm; }
    @media screen { body { padding: 8px; background: #fff; } }
  </style></head><body>
    <div class="c">${d.oficina.logo ? `<img src="${esc(d.oficina.logo)}" alt="">` : ""}<h1>${esc(d.oficina.nome)}</h1>
      ${d.oficina.cnpj ? `<div class="m">CNPJ ${esc(d.oficina.cnpj)}</div>` : ""}${d.oficina.endereco ? `<div class="m">${esc(d.oficina.endereco)}</div>` : ""}
      ${d.oficina.telefone ? `<div class="m">${esc(d.oficina.telefone)}</div>` : ""}</div>
    <hr><div class="c"><b>COMPROVANTE DE VENDA</b><div class="m">NÃO É DOCUMENTO FISCAL</div></div>
    <div class="l m"><span>${esc(d.numero)}</span><span>${d.quando.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span></div>
    <div class="m">Cliente: ${esc(d.cliente || "Consumidor final")}</div>${d.vendedor ? `<div class="m">Vendedor: ${esc(d.vendedor)}</div>` : ""}
    <hr>${itens}<hr>
    <div class="l"><span>Subtotal</span><span>${brl(subtotal)}</span></div>
    ${d.desconto > 0 ? `<div class="l"><span>Desconto</span><span>- ${brl(d.desconto)}</span></div>` : ""}
    <div class="l t"><span>TOTAL</span><span>${brl(d.total)}</span></div><hr>${pags}
    ${d.recebido != null && d.recebido > 0 ? `<div class="l"><span>Recebido</span><span>${brl(d.recebido)}</span></div>` : ""}
    ${d.troco != null && d.troco > 0 ? `<div class="l"><b>Troco</b><b>${brl(d.troco)}</b></div>` : ""}
    ${d.observacao ? `<hr><div class="m">${esc(d.observacao)}</div>` : ""}
    <hr><div class="c m">Obrigado pela preferência!</div>
  </body></html>`;
}

/** abre o cupom numa janela e imprime; devolve false se o navegador bloqueou a janela */
export function imprimirCupom(d: CupomDados): boolean { return imprimirHtml(htmlCupom(d)); }

/** abre um documento de bobina (cupom, DANFE NFC-e) numa janela e imprime; false se o navegador bloqueou a janela */
export function imprimirHtml(html: string): boolean {
  const w = window.open("", "_blank", "width=420,height=640");
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  const imprimir = () => { w.focus(); w.print(); };
  if (w.document.readyState === "complete") setTimeout(imprimir, 250); else w.addEventListener("load", () => setTimeout(imprimir, 150));
  return true;
}
