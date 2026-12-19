// FEAT-IMP-002 — desenho "tutorial" das medidas do modelo de etiqueta, atualizado ao vivo.
// Vista ampliada do canto superior esquerdo da folha (2 colunas × 2 linhas) com as cotas numeradas,
// a mesma numeração dos campos do formulário; a cota do campo em edição fica destacada.
// Ao lado, miniatura da folha inteira.
import { etiquetasPorFolha, posicaoEtiqueta, type ModeloEtiqueta } from "@/lib/pimacoModelos";

export type CotaEtiqueta = "margemSuperior" | "margemEsquerda" | "largura" | "altura" | "passoHorizontal" | "passoVertical" | "grade" | "folha";

export const COTAS: { k: CotaEtiqueta; n: number; rotulo: string; ajuda: string }[] = [
  { k: "margemSuperior", n: 1, rotulo: "Margem superior", ajuda: "da borda de cima da folha até o topo da 1ª linha de etiquetas" },
  { k: "margemEsquerda", n: 2, rotulo: "Margem esquerda", ajuda: "da borda esquerda da folha até o lado esquerdo da 1ª coluna" },
  { k: "largura", n: 3, rotulo: "Largura", ajuda: "largura de uma etiqueta" },
  { k: "altura", n: 4, rotulo: "Altura", ajuda: "altura de uma etiqueta" },
  { k: "passoHorizontal", n: 5, rotulo: "Passo horizontal", ajuda: "do início de uma etiqueta ao início da vizinha da direita (largura + espaço entre colunas)" },
  { k: "passoVertical", n: 6, rotulo: "Passo vertical", ajuda: "do início de uma etiqueta ao início da de baixo (altura + espaço entre linhas)" },
  { k: "grade", n: 7, rotulo: "Colunas × linhas", ajuda: "quantas etiquetas por linha e quantas linhas por folha" },
  { k: "folha", n: 8, rotulo: "Folha", ajuda: "tamanho do papel (A4, Carta ou rolo com o tamanho da página)" },
];
export const numeroCota = (k: CotaEtiqueta) => COTAS.find((c) => c.k === k)!.n;

const COR = "#2563eb";
const CINZA = "#64748b";
const fmt = (v: number) => (Math.round(v * 100) / 100).toLocaleString("pt-BR");

function Cota({ x1, y1, x2, y2, n, ativo, u, rotulo }: { x1: number; y1: number; x2: number; y2: number; n: number; ativo: boolean; u: number; rotulo: string }) {
  const cor = ativo ? COR : CINZA;
  const horiz = Math.abs(y2 - y1) < Math.abs(x2 - x1);
  const a = u * 0.9; // tamanho da seta
  const setas = horiz
    ? `M${x1 + a},${y1 - a / 2} L${x1},${y1} L${x1 + a},${y1 + a / 2} M${x2 - a},${y2 - a / 2} L${x2},${y2} L${x2 - a},${y2 + a / 2}`
    : `M${x1 - a / 2},${y1 + a} L${x1},${y1} L${x1 + a / 2},${y1 + a} M${x2 - a / 2},${y2 - a} L${x2},${y2} L${x2 + a / 2},${y2 - a}`;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const r = u * 1.25;
  return (
    <g data-cota={n} opacity={ativo ? 1 : 0.85}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={cor} strokeWidth={ativo ? 2.2 : 1.2} vectorEffect="non-scaling-stroke" />
      <path d={setas} fill="none" stroke={cor} strokeWidth={ativo ? 2.2 : 1.2} vectorEffect="non-scaling-stroke" />
      <circle cx={mx} cy={my} r={r} fill={ativo ? COR : "#fff"} stroke={cor} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
      <text x={mx} y={my} fontSize={u * 1.4} textAnchor="middle" dominantBaseline="central" fill={ativo ? "#fff" : cor} fontWeight={700}>{n}</text>
      <title>{rotulo}</title>
    </g>
  );
}

export function DiagramaEtiqueta({ m, ativo }: { m: ModeloEtiqueta; ativo?: CotaEtiqueta | null }) {
  const temCol2 = m.colunas > 1;
  const temLin2 = m.linhas > 1;
  // região ampliada: canto da folha com até 2×2 etiquetas e uma folga
  const folgaX = Math.max(4, m.largura * 0.25), folgaY = Math.max(4, m.altura * 0.25);
  let vbW = Math.min(m.folhaLargura, m.margemEsquerda + (temCol2 ? m.passoHorizontal : 0) + m.largura + folgaX);
  let vbH = Math.min(m.folhaAltura, m.margemSuperior + (temLin2 ? m.passoVertical : 0) + m.altura + folgaY);
  // etiquetas muito largas ou muito altas: corta a 2ª etiqueta para o desenho não ficar achatado
  if (temCol2 && vbW / vbH > 2.2) vbW = Math.max(vbH * 2.2, m.margemEsquerda + m.passoHorizontal + Math.min(m.largura * 0.35, 20));
  if (temLin2 && vbH / vbW > 2.2) vbH = Math.max(vbW * 2.2, m.margemSuperior + m.passoVertical + Math.min(m.altura * 0.35, 20));
  const pad = Math.max(vbW, vbH) * 0.08; // espaço fora da folha para as cotas de margem
  const u = Math.max(vbW, vbH) / 40; // unidade para texto/setas
  const ox = -pad, oy = -pad;
  const e = (k: CotaEtiqueta) => ativo === k;
  const x0 = m.margemEsquerda, y0 = m.margemSuperior;
  // passo horizontal: acima das etiquetas se a margem de cima comporta o marcador; senão, dentro da 1ª linha
  const yPassoH = y0 >= u * 3 ? y0 - Math.min(y0 * 0.45, u * 2.2) : y0 + m.altura * 0.75;

  const etiquetasDetalhe = [{ x: x0, y: y0, n: 1 }];
  if (temCol2) etiquetasDetalhe.push({ x: x0 + m.passoHorizontal, y: y0, n: 2 });
  if (temLin2) etiquetasDetalhe.push({ x: x0, y: y0 + m.passoVertical, n: m.colunas + 1 });
  if (temCol2 && temLin2) etiquetasDetalhe.push({ x: x0 + m.passoHorizontal, y: y0 + m.passoVertical, n: m.colunas + 2 });

  // miniatura
  const porFolha = etiquetasPorFolha(m);
  const desenharTodas = porFolha <= 400;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3" data-testid="diagrama-etiqueta">
      <figure className="min-w-0">
        <svg viewBox={`${ox} ${oy} ${vbW + pad * 1.2} ${vbH + pad * 1.2}`} className="h-auto w-full max-h-[340px] rounded-md bg-muted/40"
          role="img" aria-label="Desenho das medidas do modelo de etiqueta">
          {/* folha (canto) */}
          <rect x={0} y={0} width={vbW} height={vbH} fill="#fff" stroke={e("folha") ? COR : "#94a3b8"} strokeWidth={e("folha") ? 2.2 : 1} vectorEffect="non-scaling-stroke" />
          <text x={vbW - u * 0.5} y={vbH - u * 0.6} fontSize={u * 1.1} textAnchor="end" fill={CINZA}>folha {m.folha}{vbW < m.folhaLargura || vbH < m.folhaAltura ? " (canto ampliado)" : ""}</text>
          {/* etiquetas */}
          {etiquetasDetalhe.map((t) => (
            <g key={t.n}>
              <rect x={t.x} y={t.y} width={m.largura} height={m.altura} rx={Math.min(m.largura, m.altura) * 0.06}
                fill={t.n === 1 ? "#dbeafe" : "#f1f5f9"} stroke={t.n === 1 ? COR : "#94a3b8"} strokeWidth={1} vectorEffect="non-scaling-stroke" />
              <text x={t.x + u * 0.5} y={t.y + u * 1.3} fontSize={u * 1.1} fill={CINZA}>#{t.n}</text>
            </g>
          ))}
          {/* cotas */}
          {y0 > 0 && <Cota n={1} rotulo="Margem superior" ativo={e("margemSuperior")} u={u}
            x1={x0 + m.largura * 0.18} y1={0} x2={x0 + m.largura * 0.18} y2={y0} />}
          {x0 > 0 && <Cota n={2} rotulo="Margem esquerda" ativo={e("margemEsquerda")} u={u}
            x1={0} y1={y0 + m.altura * 0.5} x2={x0} y2={y0 + m.altura * 0.5} />}
          <Cota n={3} rotulo="Largura" ativo={e("largura")} u={u}
            x1={x0} y1={y0 + m.altura * 0.25} x2={x0 + m.largura} y2={y0 + m.altura * 0.25} />
          <Cota n={4} rotulo="Altura" ativo={e("altura")} u={u}
            x1={x0 + m.largura * 0.82} y1={y0} x2={x0 + m.largura * 0.82} y2={y0 + m.altura} />
          {temCol2 && (
            <Cota n={5} rotulo="Passo horizontal" ativo={e("passoHorizontal")} u={u}
              x1={x0} y1={yPassoH} x2={x0 + m.passoHorizontal} y2={yPassoH} />
          )}
          {temLin2 && (
            <Cota n={6} rotulo="Passo vertical" ativo={e("passoVertical")} u={u}
              x1={x0 + m.largura * 0.3} y1={y0} x2={x0 + m.largura * 0.3} y2={y0 + m.passoVertical} />
          )}
        </svg>
        <figcaption className="mt-1 text-[11px] text-muted-foreground">
          Desenho em escala do canto da folha. Os números correspondem aos campos.
        </figcaption>
      </figure>

      <div className="w-24 space-y-1 sm:w-28">
        <svg viewBox={`0 0 ${m.folhaLargura} ${m.folhaAltura}`} className="h-auto w-full rounded-sm shadow-sm" aria-label="Folha inteira">
          <rect x={0} y={0} width={m.folhaLargura} height={m.folhaAltura} fill="#fff" stroke={e("folha") ? COR : "#94a3b8"} strokeWidth={e("folha") ? 2 : 0.8} vectorEffect="non-scaling-stroke" />
          {desenharTodas && Array.from({ length: porFolha }, (_, i) => {
            const { x, y } = posicaoEtiqueta(m, i);
            return <rect key={i} x={x} y={y} width={m.largura} height={m.altura} fill={i === 0 ? "#93c5fd" : "#e2e8f0"}
              stroke={e("grade") ? COR : "#94a3b8"} strokeWidth={e("grade") ? 1.2 : 0.4} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        <p className="text-center text-[10px] leading-tight text-muted-foreground">
          {m.folha === "Rolo" ? `rolo ${fmt(m.folhaLargura)}×${fmt(m.folhaAltura)}` : m.folha} · {m.colunas}×{m.linhas} = {porFolha}
        </p>
      </div>

      <dl className="col-span-2 grid gap-x-3 gap-y-0.5 text-[11px] sm:grid-cols-2">
        {COTAS.filter((c) => (c.k !== "passoHorizontal" || temCol2) && (c.k !== "passoVertical" || temLin2)).map((c) => {
          const v = c.k === "grade" ? `${m.colunas} × ${m.linhas}`
            : c.k === "folha" ? `${m.folha} ${fmt(m.folhaLargura)} × ${fmt(m.folhaAltura)} mm`
            : `${fmt(m[c.k])} mm`;
          return (
            <div key={c.k} className={`flex gap-1.5 rounded px-1 ${ativo === c.k ? "bg-primary/15 text-foreground" : "text-muted-foreground"}`} data-legenda={c.n}>
              <dt className="font-semibold tabular-nums">{c.n}.</dt>
              <dd><span className="font-medium">{c.rotulo}: {v}</span>{ativo === c.k && <> — {c.ajuda}</>}</dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
