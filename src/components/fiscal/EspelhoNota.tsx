// NF-EMI-001 — espelho da nota (pré-visualização, sem valor fiscal), com o logo das notas da oficina.
import { forwardRef } from "react";
import { formatCurrency } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface NotaEmissao { id: string; tipo: "nfse" | "nfe" | "nfce"; status: string; ambiente: string; tomador: any; itens: any[]; totais: any; pendencias: Array<{ g: "erro" | "aviso"; t: string }>; numero: string | null; serie: string | null; created_at: string; os?: { numero: string } | null;
  // NF-EMI-002: retorno do provedor
  chave?: string | null; mensagem?: string | null; pdf_url?: string | null; xml_url?: string | null; provedor?: string | null }
interface Emitente { nome: string; cnpj?: string | null | undefined; endereco?: string | null | undefined; telefone?: string | null | undefined; im?: string | null | undefined; ie?: string | null | undefined; logo?: string | null | undefined }

const doc = (d?: string) => (d ? (d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4")) : "—");

export const EspelhoNota = forwardRef<HTMLDivElement, { nota: NotaEmissao; emitente: Emitente }>(function EspelhoNota({ nota, emitente }, ref) {
  const t = nota.tomador ?? {}, tot = nota.totais ?? {};
  const servico = nota.tipo === "nfse";
  const cep = t.cep ? String(t.cep).replace(/^(\d{5})(\d{3})$/, "$1-$2") : null;
  const endereco = [t.endereco, t.numero, t.complemento, t.bairro, t.cidade && `${t.cidade}/${t.uf ?? ""}`, cep].filter(Boolean).join(", ");
  return (
    <div ref={ref} className="espelho bg-white p-6 text-[12px] leading-snug text-black" data-testid="espelho-nota">
      <div className="flex items-start justify-between gap-4 border-b-2 border-black pb-3">
        <div className="flex items-center gap-3">
          {emitente.logo && <img src={emitente.logo} alt="" style={{ height: 48, maxWidth: 180, objectFit: "contain" }} />}
          <div><b className="text-[14px]">{emitente.nome}</b><br />CNPJ {doc(emitente.cnpj ?? undefined)}{servico ? ` · IM ${emitente.im ?? "—"}` : ` · IE ${emitente.ie ?? "—"}`}<br />{emitente.endereco ?? ""} {emitente.telefone ? `· ${emitente.telefone}` : ""}</div>
        </div>
        <div className="text-right"><b className="text-[13px]">{servico ? "NOTA FISCAL DE SERVIÇO ELETRÔNICA" : nota.tipo === "nfce" ? "NOTA FISCAL DE CONSUMIDOR ELETRÔNICA" : "NOTA FISCAL ELETRÔNICA — PEÇAS"}</b><br />{servico ? "NFS-e" : nota.tipo === "nfce" ? "NFC-e" : "NF-e"} nº {nota.numero ?? "(definido na emissão)"} · série {nota.serie ?? "—"}<br />{nota.os ? `Referente à ${nota.os.numero}` : ""}</div>
      </div>
      <div className="my-2 rounded border-2 border-dashed border-red-600 p-1 text-center text-[11px] font-bold text-red-700">ESPELHO — SEM VALOR FISCAL {nota.ambiente === "homologacao" ? "· AMBIENTE DE HOMOLOGAÇÃO" : ""}</div>
      <div className="mb-3 border border-gray-400 p-2">
        <b>{servico ? "TOMADOR DO SERVIÇO" : "DESTINATÁRIO"}</b><br />{t.nome ?? "—"} · CPF/CNPJ {doc(t.cpf_cnpj)}<br />{endereco || "Endereço não informado"}{t.email ? ` · ${t.email}` : ""}
      </div>
      <table className="w-full border-collapse text-[11px]">
        <thead><tr className="border-y border-black text-left">
          <th className="py-1">{servico ? "Serviço" : "Produto"}</th>{!servico && <th>NCM</th>}{!servico && <th>CFOP</th>}<th className="text-right">Qtd</th><th className="text-right">Unitário</th><th className="text-right">Total</th>
        </tr></thead>
        <tbody>{(nota.itens ?? []).map((i, k) => (
          <tr key={k} className="border-b border-gray-300"><td className="py-0.5">{i.descricao}</td>{!servico && <td>{i.ncm ?? "—"}</td>}{!servico && <td>{i.cfop ?? "—"}</td>}
            <td className="text-right">{Number(i.quantidade).toLocaleString("pt-BR")}</td><td className="text-right">{formatCurrency(Number(i.valor_unitario))}</td><td className="text-right">{formatCurrency(Number(i.valor_total))}</td></tr>))}</tbody>
      </table>
      <div className="mt-3 ml-auto w-72 space-y-0.5 text-[11px]">
        {servico ? <>
          <div className="flex justify-between"><span>Valor dos serviços</span><span>{formatCurrency(Number(tot.valor_servicos ?? 0))}</span></div>
          <div className="flex justify-between"><span>Desconto</span><span>{formatCurrency(Number(tot.desconto ?? 0))}</span></div>
          <div className="flex justify-between"><span>Base de cálculo do ISS</span><span>{formatCurrency(Number(tot.base_iss ?? 0))}</span></div>
          <div className="flex justify-between"><span>ISS ({tot.aliquota_iss ?? "—"}%){tot.iss_retido ? " — retido" : ""}</span><span>{formatCurrency(Number(tot.valor_iss ?? 0))}</span></div>
          <div className="flex justify-between border-t border-black pt-0.5 font-bold"><span>Valor da nota</span><span>{formatCurrency(Number(tot.valor_liquido ?? 0))}</span></div>
          <p className="pt-1 text-[10px]">Item LC 116: {tot.item_lista ?? "—"}{tot.codigo_municipal ? ` · código municipal ${tot.codigo_municipal}` : ""}</p>
        </> : <>
          <div className="flex justify-between"><span>Valor dos produtos</span><span>{formatCurrency(Number(tot.valor_produtos ?? 0))}</span></div>
          <div className="flex justify-between"><span>Desconto</span><span>{formatCurrency(Number(tot.desconto ?? 0))}</span></div>
          <div className="flex justify-between border-t border-black pt-0.5 font-bold"><span>Valor total da nota</span><span>{formatCurrency(Number(tot.valor_total ?? 0))}</span></div>
          <p className="pt-1 text-[10px]">CFOP {tot.cfop ?? "—"} · CSOSN/CST {tot.csosn ?? "—"}</p>
        </>}
      </div>
    </div>
  );
});

/** imprime o espelho numa janela própria (mesmo HTML, com estilos mínimos de impressão) */
export function imprimirEspelho(el: HTMLElement | null) {
  if (!el) return;
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) return;
  const estilos = [...document.querySelectorAll("style, link[rel=stylesheet]")].map((n) => n.outerHTML).join("");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Espelho da nota</title>${estilos}<style>body{background:#fff}@page{margin:12mm}</style></head><body>${el.outerHTML}</body></html>`);
  w.document.close();
  w.onload = () => { w.focus(); w.print(); };
}
