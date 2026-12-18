// FEAT-IMP-002 — folhas de etiquetas em milímetros (mesma marcação na prévia e na impressão).
import { useMemo } from "react";
import { code128Barras, code128Modulos, code128Suportado } from "@/lib/code128";
import {
  FONTE_ETIQUETA, layoutEtiqueta, medidorCanvas,
  type CamposEtiqueta, type PecaEtiqueta,
} from "@/lib/etiquetas";
import { etiquetasPorFolha, posicaoEtiqueta, type ModeloEtiqueta } from "@/lib/pimacoModelos";

export interface PropsFolhas {
  modelo: ModeloEtiqueta;
  /** uma entrada por etiqueta (já multiplicada pela quantidade) */
  etiquetas: PecaEtiqueta[];
  campos: CamposEtiqueta;
  posicaoInicial: number;
  bordas: boolean;
  fonteMinimaPt: number;
  /** página de calibração: só os contornos numerados, sem dados */
  calibracao?: boolean;
  /** limita o nº de folhas desenhadas (prévia) */
  maxFolhas?: number;
}

function CodigoBarras({ texto, alturaMm }: { texto: string; alturaMm: number }) {
  if (!code128Suportado(texto)) return null;
  const silencio = 10; // zona de silêncio de 10 módulos de cada lado
  const total = code128Modulos(texto) + silencio * 2;
  return (
    <svg data-barras viewBox={`0 0 ${total} 10`} preserveAspectRatio="none"
      style={{ width: "100%", height: `${alturaMm}mm`, display: "block" }} aria-label={`Código de barras ${texto}`}>
      {code128Barras(texto).map(([x, w]) => <rect key={x} x={x + silencio} y={0} width={w} height={10} fill="#000" />)}
    </svg>
  );
}

function Etiqueta({ p, m, campos, minPt }: { p: PecaEtiqueta; m: ModeloEtiqueta; campos: CamposEtiqueta; minPt: number }) {
  const l = useMemo(() => layoutEtiqueta(p, m, campos, minPt, medidorCanvas), [p, m, campos, minPt]);
  const linha = (fontePt: number, negrito = false): React.CSSProperties => ({
    fontSize: `${fontePt}pt`, lineHeight: 1.15, fontWeight: negrito ? 700 : 400, whiteSpace: "nowrap", overflow: "hidden",
  });
  return (
    <div style={{ padding: `${l.padding}mm`, height: "100%", display: "flex", flexDirection: "column", fontFamily: FONTE_ETIQUETA, color: "#000" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "1mm" }}>
        <div data-campo="codigo">{l.codigo.linhas.map((t, i) => <div key={i} style={linha(l.codigo.fontePt, true)}>{t}</div>)}</div>
        {l.preco && <div data-campo="preco" style={linha(l.preco.fontePt, true)}>{l.preco.texto}</div>}
      </div>
      {l.marca && <div data-campo="marca" style={linha(l.marca.fontePt)}>{l.marca.texto}</div>}
      <div data-campo="descricao" style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
        {l.descricao.linhas.map((t, i) => <div key={i} style={linha(l.descricao.fontePt)}>{t}</div>)}
      </div>
      {l.local && <div data-campo="localizacao">{l.local.linhas.map((t, i) => <div key={i} style={linha(l.local!.fontePt, true)}>{t}</div>)}</div>}
      {l.barras && p.codigo && <div style={{ marginTop: "0.6mm" }}><CodigoBarras texto={p.codigo} alturaMm={l.barras.alturaMm} /></div>}
    </div>
  );
}

/** desenha as folhas; cada folha tem exatamente o tamanho do papel em mm */
export function FolhasEtiquetas({ modelo: m, etiquetas, campos, posicaoInicial, bordas, fonteMinimaPt, calibracao, maxFolhas }: PropsFolhas) {
  const porFolha = etiquetasPorFolha(m);
  const pular = Math.max(0, Math.min(porFolha - 1, posicaoInicial - 1));
  const slots = calibracao ? porFolha : etiquetas.length + pular;
  const nFolhas = Math.max(1, Math.ceil(slots / porFolha));
  const desenhar = maxFolhas ? Math.min(nFolhas, maxFolhas) : nFolhas;

  return (
    <>
      {Array.from({ length: desenhar }, (_, f) => (
        <div key={f} className="folha-etiquetas" data-folha={f + 1}
          style={{ position: "relative", width: `${m.folhaLargura}mm`, height: `${m.folhaAltura}mm`, background: "#fff", overflow: "hidden" }}>
          {Array.from({ length: porFolha }, (_, k) => {
            const slot = f * porFolha + k;
            const p = calibracao ? null : etiquetas[slot - pular];
            if (!calibracao && (slot < pular || !p)) return null;
            const { x, y } = posicaoEtiqueta(m, k);
            return (
              <div key={k} data-etiqueta={k + 1}
                style={{
                  position: "absolute", left: `${x}mm`, top: `${y}mm`, width: `${m.largura}mm`, height: `${m.altura}mm`,
                  boxSizing: "border-box", overflow: "hidden",
                  outline: bordas || calibracao ? "0.2mm solid #888" : "none", outlineOffset: "-0.1mm",
                }}>
                {calibracao ? (
                  <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", fontFamily: FONTE_ETIQUETA, fontSize: "7pt", color: "#444" }}>
                    {k + 1}
                  </div>
                ) : <Etiqueta p={p!} m={m} campos={campos} minPt={fonteMinimaPt} />}
              </div>
            );
          })}
          {calibracao && (
            <div style={{ position: "absolute", left: "2mm", top: "1.5mm", fontFamily: FONTE_ETIQUETA, fontSize: "6pt", color: "#666" }}>
              Calibração Pimaco {m.id} — {m.largura} × {m.altura} mm, {m.colunas} × {m.linhas}. Imprima em 100% (tamanho real) e sobreponha a uma folha de etiquetas contra a luz.
            </div>
          )}
        </div>
      ))}
    </>
  );
}
