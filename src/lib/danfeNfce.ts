// PDV-002 — DANFE NFC-e (Documento Auxiliar da Nota Fiscal de Consumidor Eletrônica) em bobina de 80 mm,
// no leiaute do Manual de Especificações Técnicas do DANFE NFC-e e QR Code (SEFAZ):
//   I emitente · II título · III itens · IV totais e pagamento · V tributos (Lei 12.741/2012, quando informados)
//   VI consulta pela chave · VII consumidor · VIII número, série, emissão e protocolo · IX QR Code.
// O QR Code e a URL de consulta vêm do provedor na autorização (nf_emissoes.qrcode_url / url_consulta).
// Antes da autorização sai como PRÉ-VISUALIZAÇÃO, sem QR Code e sem valor fiscal. Em homologação, a frase obrigatória
// "EMITIDA EM AMBIENTE DE HOMOLOGAÇÃO – SEM VALOR FISCAL".
import qrcode from "qrcode-generator";
import { imprimirHtml } from "@/lib/cupom";
import { logoOficina } from "@/lib/logoOficina";
import { supabase } from "@/lib/supabase";

export interface NotaNfce {
  id: string; filial_id?: string | null; status: string; ambiente: string | null; numero: string | null; serie: string | null; chave: string | null; protocolo: string | null;
  emitida_em: string | null; created_at: string; qrcode_url: string | null; url_consulta: string | null; pdf_url: string | null;
  tomador: { nome?: string; cpf_cnpj?: string } | null;
  itens: Array<{ codigo?: string | null; descricao: string; quantidade: number; unidade?: string | null; valor_unitario: number; valor_total: number }>;
  totais: { valor_produtos?: number; desconto?: number; valor_total?: number; emitente_ie?: string | null; emitente_cnpj?: string | null; pagamentos?: Array<{ forma: string; valor: number }>; tributos_aproximados?: number | null } | null;
}
export interface EmitenteNfce { nome: string; cnpj?: string | null; endereco?: string | null; telefone?: string | null; logo?: string | null }

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const brl = (v: number) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtd = (v: number) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const so = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const doc = (v: string) => (v.length === 11 ? v.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : v.length === 14 ? v.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5") : v);
const quando = (s: string | null) => (s ? new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" }) : "—");
// códigos do grupo de pagamento da NF-e/NFC-e (tPag) com os nomes do manual
const FORMA: Record<string, string> = { dinheiro: "Dinheiro", cheque: "Cheque", credito: "Cartão de Crédito", debito: "Cartão de Débito", parcelado: "Crédito Loja",
  boleto: "Boleto Bancário", pix: "PIX", transferencia: "Transferência bancária" };

/** chave de acesso em 11 blocos de 4 dígitos, como pede o manual */
export const chaveEmBlocos = (c: string | null) => (so(c).match(/.{1,4}/g) ?? []).join(" ");

function qrSvg(conteudo: string): string {
  const q = qrcode(0, "M");
  q.addData(conteudo);
  q.make();
  return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
}

export function htmlDanfeNfce(n: NotaNfce, e: EmitenteNfce): string {
  const autorizada = n.status === "autorizada";
  const homolog = (n.ambiente ?? "homologacao") !== "producao";
  const t = n.totais ?? {};
  const itens = n.itens ?? [];
  const totalItens = itens.reduce((s, i) => s + Number(i.quantidade || 0), 0);
  const bruto = Number(t.valor_produtos ?? itens.reduce((s, i) => s + Number(i.valor_total || 0), 0));
  const desconto = Number(t.desconto ?? 0);
  const total = Number(t.valor_total ?? bruto - desconto);
  const pags = (t.pagamentos ?? []).length ? (t.pagamentos ?? []) : [{ forma: "outro", valor: total }];
  const cpf = so(n.tomador?.cpf_cnpj);
  const aviso = homolog ? `<div class="c b av">EMITIDA EM AMBIENTE DE HOMOLOGAÇÃO – SEM VALOR FISCAL</div>` : "";
  const previa = autorizada ? "" : `<div class="c b av">PRÉ-VISUALIZAÇÃO – NOTA AINDA NÃO AUTORIZADA<br>SEM VALOR FISCAL</div>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>DANFE NFC-e ${esc(n.numero ?? "")}</title><style>
    @page { size: 80mm auto; margin: 3mm; } * { box-sizing: border-box; }
    body { width: 74mm; margin: 0 auto; font: 11px/1.3 Arial, Helvetica, sans-serif; color: #000; }
    .c { text-align: center; } .b { font-weight: bold; } .m { font-size: 9.5px; } .av { margin: 4px 0; font-size: 10.5px; }
    hr { border: 0; border-top: 1px dashed #000; margin: 5px 0; } table { width: 100%; border-collapse: collapse; } td, th { padding: 1px 2px; vertical-align: top; } td:first-child, th:first-child { padding-left: 0; } td:last-child, th:last-child { padding-right: 0; }
    th { font-size: 9.5px; text-align: left; border-bottom: 1px solid #000; } .r { text-align: right; } .l { display: flex; justify-content: space-between; gap: 6px; }
    .qr { width: 38mm; height: 38mm; margin: 4px auto; } .qr svg { width: 100%; height: 100%; } img.logo { max-width: 46mm; max-height: 16mm; }
    .chave { font-family: "Courier New", monospace; font-size: 10.5px; letter-spacing: .2px; word-break: break-all; }
    @media screen { body { padding: 8px; } }
  </style></head><body>
    <div class="c">${e.logo ? `<img class="logo" src="${esc(e.logo)}" alt="">` : ""}
      <div class="b">${esc(e.nome)}</div>
      <div class="m">CNPJ: ${esc(doc(so(t.emitente_cnpj || e.cnpj)) || "—")}${t.emitente_ie ? ` · IE: ${esc(t.emitente_ie)}` : ""}</div>
      ${e.endereco ? `<div class="m">${esc(e.endereco)}</div>` : ""}</div>
    <hr><div class="c b m">DANFE NFC-e – Documento Auxiliar da Nota Fiscal de Consumidor Eletrônica</div>${previa}${aviso}<hr>
    <table><thead><tr><th>Código</th><th>Descrição</th><th class="r">Qtde</th><th>UN</th><th class="r">Vl Unit</th><th class="r">Vl Total</th></tr></thead><tbody>
      ${itens.map((i) => `<tr><td class="m">${esc(i.codigo ?? "")}</td><td>${esc(i.descricao)}</td><td class="r">${qtd(i.quantidade)}</td><td>${esc(i.unidade || "UN")}</td><td class="r">${brl(i.valor_unitario)}</td><td class="r">${brl(i.valor_total)}</td></tr>`).join("")}
    </tbody></table><hr>
    <div class="l"><span>Qtde. total de itens</span><span>${qtd(totalItens)}</span></div>
    <div class="l"><span>Valor total R$</span><span>${brl(bruto)}</span></div>
    ${desconto > 0 ? `<div class="l"><span>Desconto R$</span><span>${brl(desconto)}</span></div>` : ""}
    <div class="l b"><span>Valor a pagar R$</span><span>${brl(total)}</span></div>
    <div class="l m b" style="margin-top:3px"><span>FORMA PAGAMENTO</span><span>VALOR PAGO R$</span></div>
    ${pags.map((p) => `<div class="l"><span>${esc(FORMA[p.forma] ?? "Outros")}</span><span>${brl(p.valor)}</span></div>`).join("")}
    ${t.tributos_aproximados != null ? `<hr><div class="m">Tributos totais incidentes (Lei Federal 12.741/2012): R$ ${brl(Number(t.tributos_aproximados))}</div>` : ""}
    <hr><div class="c m b">Consulte pela Chave de Acesso em</div>
    <div class="c m">${esc(n.url_consulta || "site da SEFAZ do seu estado")}</div>
    <div class="c chave">${esc(chaveEmBlocos(n.chave)) || "(a chave sai na autorização)"}</div>
    <hr><div class="c b m">${cpf ? `CONSUMIDOR – ${cpf.length === 14 ? "CNPJ" : "CPF"}: ${esc(doc(cpf))}${n.tomador?.nome ? ` – ${esc(n.tomador.nome)}` : ""}` : "CONSUMIDOR NÃO IDENTIFICADO"}</div>
    <hr><div class="c b">NFC-e nº ${esc(n.numero ?? "—")} Série ${esc(n.serie ?? "—")} ${esc(quando(n.emitida_em ?? n.created_at))}</div>
    ${n.protocolo ? `<div class="c m">Protocolo de Autorização: ${esc(n.protocolo)}<br>Data de Autorização: ${esc(quando(n.emitida_em))}</div>` : ""}
    ${aviso}
    ${autorizada && n.qrcode_url ? `<div class="c m b" style="margin-top:4px">Consulta via leitor de QR Code</div><div class="qr">${qrSvg(n.qrcode_url)}</div>` : ""}
  </body></html>`;
}

// consulta sem os tipos gerados (nf_emissoes ganhou colunas novas na migration 111)
type Resp<T> = Promise<{ data: T; error: { message: string } | null }>;
interface Consulta<T> { eq(c: string, v: string): Consulta<T>; not(c: string, op: string, v: string): Consulta<T>; order(c: string, o: { ascending: boolean }): Consulta<T>; limit(n: number): Consulta<T>; maybeSingle(): Resp<T | null> }
const de = <T,>(tabela: string, colunas: string) => (supabase.from as unknown as (t: string) => { select: (c: string) => Consulta<T> })(tabela).select(colunas);

/** busca a NFC-e da venda e a configuração da oficina e imprime; devolve a mensagem de erro, ou null quando deu certo */
export async function imprimirDanfeDaVenda(osId: string): Promise<string | null> {
  const { data: nota, error } = await de<NotaNfce>("nf_emissoes", "id,filial_id,status,ambiente,numero,serie,chave,protocolo,emitida_em,created_at,qrcode_url,url_consulta,pdf_url,tomador,itens,totais")
    .eq("os_id", osId).eq("tipo", "nfce").not("status", "in", "(descartada,cancelada)").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) return error.message;
  if (!nota) return "Esta venda não tem NFC-e.";
  return imprimirDanfe(nota);
}

export async function imprimirDanfe(nota: NotaNfce): Promise<string | null> {
  let q = de<Record<string, unknown>>("config_oficina", "*");
  if (nota.filial_id) q = q.eq("filial_id", nota.filial_id);
  const { data: cfg } = await q.limit(1).maybeSingle();
  const c = cfg as { nome_oficina?: string; cnpj?: string | null; endereco?: string | null; telefone?: string | null } | null;
  const ok = imprimirHtml(htmlDanfeNfce(nota, { nome: c?.nome_oficina ?? "Oficina", cnpj: c?.cnpj ?? null, endereco: c?.endereco ?? null, telefone: c?.telefone ?? null, logo: logoOficina(cfg as never) }));
  return ok ? null : "O navegador bloqueou a janela da DANFE. Permita pop-ups para o sistema.";
}
