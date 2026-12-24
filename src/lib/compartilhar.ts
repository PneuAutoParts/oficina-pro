// FEAT-ENVIO-DOC-001 — gera PDF / imagem a partir da folha de impressão (a mesma do "Imprimir") para enviar ao cliente.
// Bibliotecas carregadas só na hora (html-to-image + jspdf). A folha é clonada num contêiner fora da tela, em A4 e cores claras.

const A4_LARGURA_PX = 794; // 210 mm a 96 dpi
const MM_PX = A4_LARGURA_PX / 210;

export interface DocumentoGerado {
  pdf: File;
  imagem: File;
  /** data URL da 1ª página, para a prévia */
  previa: string;
  paginas: number;
}

/** código do país padrão (Brasil); cada empresa configura o seu em Configurações > Oficina (config_oficina.ddi_padrao) */
export const DDI_PADRAO = "55";
export const PAISES: Array<{ ddi: string; nome: string }> = [
  { ddi: "55", nome: "Brasil (+55)" },
  { ddi: "351", nome: "Portugal (+351)" },
  { ddi: "54", nome: "Argentina (+54)" },
  { ddi: "595", nome: "Paraguai (+595)" },
  { ddi: "598", nome: "Uruguai (+598)" },
  { ddi: "591", nome: "Bolívia (+591)" },
  { ddi: "56", nome: "Chile (+56)" },
  { ddi: "1", nome: "Estados Unidos / Canadá (+1)" },
];
export function ddiEmpresa(cfg: { ddi_padrao?: unknown } | null | undefined): string {
  const d = typeof cfg?.ddi_padrao === "string" ? cfg.ddi_padrao : "";
  return /^[1-9]\d{0,2}$/.test(d) ? d : DDI_PADRAO;
}

/** telefone para wa.me (só dígitos, com o código do país da empresa); null se não parece telefone */
export function telefoneWhatsapp(tel: string | null | undefined, ddi: string = DDI_PADRAO): string | null {
  const d = (tel ?? "").replace(/\D/g, "");
  if (ddi === "55") {
    // Brasil: DDD + número (10 ou 11 dígitos), com ou sem o 55 na frente
    if (d.length === 10 || d.length === 11) return `55${d}`;
    if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d;
    return null;
  }
  if (d.startsWith(ddi) && d.length - ddi.length >= 6 && d.length <= 15) return d;
  if (d.length >= 6 && d.length + ddi.length <= 15) return `${ddi}${d}`;
  return null;
}

/** nome de arquivo seguro: "Orcamento OR-2026-0007" → "Orcamento-OR-2026-0007" */
export const nomeArquivo = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "documento";

async function esperarImagens(el: HTMLElement) {
  const imgs = Array.from(el.querySelectorAll("img"));
  await Promise.all(imgs.map((img) => (img.complete && img.naturalWidth > 0 ? Promise.resolve() : new Promise<void>((ok) => {
    img.addEventListener("load", () => ok(), { once: true });
    img.addEventListener("error", () => ok(), { once: true });
    setTimeout(ok, 8000);
  }))));
}

/** pontos onde dá para quebrar a página sem cortar uma linha (fim de linhas de tabela, parágrafos, blocos) */
function pontosDeQuebra(raiz: HTMLElement): number[] {
  const topo = raiz.getBoundingClientRect().top;
  const s = new Set<number>();
  raiz.querySelectorAll("tr, p, li, figure, header, table, svg, img, h1, h2, h3, .break-inside-avoid, [data-quebra]").forEach((e) => {
    const r = (e as HTMLElement).getBoundingClientRect();
    if (r.height > 0) s.add(Math.round(r.bottom - topo));
  });
  return [...s].sort((a, b) => a - b);
}

/**
 * Clona a folha de impressão (elemento "hidden print:block"), renderiza em A4 com cores claras
 * e devolve PDF (A4, várias páginas se precisar) e imagem PNG (documento inteiro).
 */
export async function gerarDocumento(alvo: HTMLElement, opts: { nome: string; margemMm?: number }): Promise<DocumentoGerado> {
  // jspdf: versão de navegador direto (o build do servidor não resolve o pacote, e o PDF só é gerado no navegador)
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf/dist/jspdf.es.min.js")]);
  const margem = (opts.margemMm ?? 10) * MM_PX;
  // na troca de página: pelo menos 10 mm em cima e embaixo, mesmo quando a folha tem margem própria só na 1ª página
  const margemQuebra = Math.max(margem, 10 * MM_PX);

  const caixa = document.createElement("div");
  caixa.className = "doc-captura";
  caixa.style.cssText = `position:fixed;left:-20000px;top:0;width:${A4_LARGURA_PX}px;padding:${margem}px;background:#fff;color:#000;box-sizing:border-box;z-index:-1;`;
  const copia = alvo.cloneNode(true) as HTMLElement;
  copia.classList.remove("hidden");
  copia.style.display = "block";
  copia.querySelectorAll("style").forEach((st) => st.remove()); // @page não se aplica aqui
  caixa.appendChild(copia);
  document.body.appendChild(caixa);
  try {
    await esperarImagens(caixa);
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const quebras = pontosDeQuebra(caixa);
    const escala = 2;
    // a caixa fica fora da tela; na captura ela volta para a posição normal (senão a imagem sai em branco)
    const canvas = await toCanvas(caixa, {
      pixelRatio: escala, backgroundColor: "#ffffff", skipFonts: true, cacheBust: false,
      width: caixa.offsetWidth, height: caixa.offsetHeight,
      style: { position: "static", left: "0", top: "0", zIndex: "auto" },
    });

    // ---- PDF A4: fatia a imagem em páginas, quebrando no fim de uma linha quando possível
    const alturaPaginaCss = (A4_LARGURA_PX * 297) / 210;
    const alturaTotalCss = canvas.height / escala;
    const cortes: number[] = [0];
    // 1ª página: cabe a folha inteira (a margem de cima já está no conteúdo); nas seguintes desconta a margem de cima repetida
    const cabe = () => (cortes.length === 1 ? alturaPaginaCss : alturaPaginaCss - margemQuebra);
    while (alturaTotalCss - cortes[cortes.length - 1]! > cabe() + 1) {
      const inicio = cortes[cortes.length - 1]!;
      const limite = inicio + cabe() - margemQuebra; // deixa a margem de baixo livre
      const melhor = quebras.filter((q) => q <= limite && q > inicio + alturaPaginaCss * 0.5).pop();
      cortes.push(melhor ?? limite);
    }
    cortes.push(alturaTotalCss);

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    let previa = "";
    for (let i = 0; i < cortes.length - 1; i++) {
      const y0 = cortes[i]!, y1 = cortes[i + 1]!;
      // a partir da 2ª página, repete a margem de cima
      const topo = i === 0 ? 0 : margemQuebra;
      const pagina = document.createElement("canvas");
      pagina.width = canvas.width;
      pagina.height = Math.round(alturaPaginaCss * escala);
      const ctx = pagina.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, pagina.width, pagina.height);
      ctx.drawImage(canvas, 0, Math.round(y0 * escala), canvas.width, Math.round((y1 - y0) * escala), 0, Math.round(topo * escala), canvas.width, Math.round((y1 - y0) * escala));
      const jpg = pagina.toDataURL("image/jpeg", 0.92);
      if (i === 0) previa = jpg;
      if (i > 0) pdf.addPage();
      pdf.addImage(jpg, "JPEG", 0, 0, 210, 297);
    }
    const nome = nomeArquivo(opts.nome);
    const pdfFile = new File([pdf.output("blob")], `${nome}.pdf`, { type: "application/pdf" });

    // ---- imagem: documento inteiro (bom para mandar como "print" no WhatsApp)
    const png = await new Promise<Blob>((ok, erro) => canvas.toBlob((b) => (b ? ok(b) : erro(new Error("Falha ao gerar a imagem."))), "image/png"));
    const imgFile = new File([png], `${nome}.png`, { type: "image/png" });

    return { pdf: pdfFile, imagem: imgFile, previa, paginas: cortes.length - 1 };
  } finally {
    caixa.remove();
  }
}

export function baixar(arquivo: File) {
  const url = URL.createObjectURL(arquivo);
  const a = document.createElement("a");
  a.href = url;
  a.download = arquivo.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** o aparelho consegue compartilhar arquivos (celular; Chrome/Edge no Windows e macOS) */
export function podeCompartilharArquivo(arquivo: File): boolean {
  try {
    return typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [arquivo] });
  } catch {
    return false;
  }
}

/**
 * Envia o arquivo: no celular abre o "Compartilhar" do aparelho (escolhe WhatsApp e o contato).
 * Sem isso (ex.: navegador no computador): baixa o arquivo e abre a conversa do cliente no WhatsApp com uma saudação,
 * para arrastar o arquivo para a conversa. Deve ser chamado direto do clique (o iPhone exige).
 */
export async function enviarArquivo(arquivo: File, d: { titulo: string; mensagem: string; telefone: string | null | undefined; ddi?: string | undefined }): Promise<"compartilhado" | "cancelado" | "baixado"> {
  if (podeCompartilharArquivo(arquivo)) {
    try {
      await navigator.share({ files: [arquivo], title: d.titulo, text: d.mensagem });
      return "compartilhado";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelado";
      // outros erros: cai no plano B
    }
  }
  baixar(arquivo);
  const tel = telefoneWhatsapp(d.telefone, d.ddi);
  window.open(`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(d.mensagem)}`, "_blank", "noopener");
  return "baixado";
}
