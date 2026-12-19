// FEAT-IMP-002 — logo da empresa para etiquetas.
// Regra do dono (2026-12-18): o logo só existe em dois formatos padronizados.
// - quadrado 1:1, guardado em até 400×400 px
// - retangular 3:1, guardado em até 900×300 px
// A imagem enviada é recortada (tira bordas brancas/transparentes) e encaixada sem distorcer
// (contain, fundo transparente), depois exportada como PNG em data URL (limite do banco: 400.000 caracteres).
import { PIXELS_LOGO, type FormatoLogo } from "./etiquetas";

export const LIMITE_LOGO_CHARS = 400_000; // mesmo limite da constraint config_oficina_logos_etiqueta (migration 037)
export const TIPOS_LOGO = ["image/png", "image/jpeg", "image/webp", "image/svg+xml", "image/gif", "image/bmp"];

function carregarImagem(arquivo: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Não foi possível ler a imagem.")); };
    img.src = url;
  });
}

/** caixa útil da imagem: ignora pixels transparentes ou quase brancos nas bordas */
function caixaUtil(img: HTMLImageElement): { x: number; y: number; w: number; h: number } {
  const W = img.naturalWidth || img.width;
  const H = img.naturalHeight || img.height;
  const escala = Math.min(1, 1200 / Math.max(W, H)); // análise numa cópia reduzida
  const w = Math.max(1, Math.round(W * escala));
  const h = Math.max(1, Math.round(H * escala));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { x: 0, y: 0, w: W, h: H };
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = d[i + 3]!;
      const branco = d[i]! > 245 && d[i + 1]! > 245 && d[i + 2]! > 245;
      if (a > 16 && !branco) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return { x: 0, y: 0, w: W, h: H }; // imagem toda branca/transparente: usa inteira
  return { x: x0 / escala, y: y0 / escala, w: (x1 - x0 + 1) / escala, h: (y1 - y0 + 1) / escala };
}

/** encaixa o logo no formato escolhido e devolve o PNG (data URL) */
export async function prepararLogo(arquivo: File, formato: FormatoLogo): Promise<string> {
  if (arquivo.type && !TIPOS_LOGO.includes(arquivo.type)) throw new Error("Envie uma imagem PNG, JPG, WEBP ou SVG.");
  if (arquivo.size > 10 * 1024 * 1024) throw new Error("Imagem muito grande (máx. 10 MB).");
  const img = await carregarImagem(arquivo);
  const r = caixaUtil(img);
  let { w: W, h: H } = PIXELS_LOGO[formato];
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Navegador sem suporte a canvas.");
    const k = Math.min(W / r.w, H / r.h);
    const dw = r.w * k, dh = r.h * k;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, r.x, r.y, r.w, r.h, (W - dw) / 2, (H - dh) / 2, dw, dh);
    const url = c.toDataURL("image/png");
    if (url.length <= LIMITE_LOGO_CHARS) return url;
    W = Math.round(W * 0.8); H = Math.round(H * 0.8); // foto pesada: reduz até caber
  }
  throw new Error("Não foi possível reduzir o logo ao limite. Use uma imagem mais simples (PNG com fundo transparente).");
}
