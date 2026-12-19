// FEAT-IMP-002 — folhas de etiquetas em milímetros (mesma marcação na prévia e na impressão).
import { useMemo } from "react";
import { code128Barras, code128Modulos, code128Suportado } from "@/lib/code128";
import {
  FONTE_ETIQUETA, layoutEtiqueta, medidorCanvas,
  type CamposEtiqueta, type EmpresaEtiqueta, type PecaEtiqueta,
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
  /** logo/nome da empresa (opcional) */
  empresa?: EmpresaEtiqueta | null;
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

function Etiqueta({ p, m, campos, minPt, empresa }: { p: PecaEtiqueta; m: ModeloEtiqueta; campos: CamposEtiqueta; minPt: number; empresa?: EmpresaEtiqueta | null }) {
  const l = useMemo(() => layoutEtiqueta(p, m, campos, minPt, medidorCanvas, empresa), [p, m, campos, minPt, empresa]);
  const linha = (fontePt: number, negrito = false): React.CSSProperties => ({
    fontSize: `${fontePt}pt`, lineHeight: 1.15, fontWeight: negrito ? 700 : 400, whiteSpace: "nowrap", overflow: "hidden",
  });
  const e = l.empresa;
  const logo = e?.logoLarguraMm && empresa?.logo
    ? <img data-campo="logo" src={empresa.logo} alt="" draggable={false}
        style={{ width: `${e.logoLarguraMm}mm`, height: `${e.logoAlturaMm}mm`, objectFit: "contain", flexShrink: 0, display: "block" }} />
    : null;
  const nomeEmp = e?.nome
    ? <div data-campo="empresa" style={{ flexShrink: 0 }}>{e.nome.linhas.map((t, i) => <div key={i} style={linha(e.nome!.fontePt, true)}>{t}</div>)}</div>
    : null;
  const local = l.local
    ? <div data-campo="localizacao" style={{ flex: 1, minWidth: 0, textAlign: l.localCentro ? "center" : "left" }}>
        {l.local.linhas.map((t, i) => <div key={i} style={linha(l.local!.fontePt, true)}>{t}</div>)}
      </div>
    : null;
  return (
    <div style={{ padding: `${l.padding}mm`, height: "100%", display: "flex", flexDirection: "column", fontFamily: FONTE_ETIQUETA, color: "#000" }}>
      {e?.posicao === "topo" && (
        <div data-bloco="empresa-topo" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "1mm", height: `${e.alturaMm}mm`, marginBottom: "0.5mm", flexShrink: 0 }}>
          {logo}{nomeEmp}
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", gap: "1mm" }}>
        <div data-campo="codigo">{l.codigo.linhas.map((t, i) => <div key={i} style={linha(l.codigo.fontePt, true)}>{t}</div>)}</div>
        {l.preco && <div data-campo="preco" style={linha(l.preco.fontePt, true)}>{l.preco.texto}</div>}
      </div>
      {l.marca && <div data-campo="marca" style={linha(l.marca.fontePt)}>{l.marca.texto}</div>}
      <div data-campo="descricao" style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
        {l.descricao.linhas.map((t, i) => <div key={i} style={linha(l.descricao.fontePt)}>{t}</div>)}
      </div>
      {e?.posicao === "rodape" ? (
        <div data-bloco="empresa-rodape" style={{ display: "flex", alignItems: "center", gap: "1mm", minHeight: `${e.alturaMm}mm`, flexShrink: 0 }}>
          {logo}{nomeEmp}{local}
        </div>
      ) : local && <div style={{ display: "flex", flexShrink: 0 }}>{local}</div>}
      {l.barras && p.codigo && <div style={{ marginTop: "0.6mm" }}><CodigoBarras texto={p.codigo} alturaMm={l.barras.alturaMm} /></div>}
    </div>
  );
}

/** desenha as folhas; cada folha tem exatamente o tamanho do papel em mm */
export function FolhasEtiquetas({ modelo: m, etiquetas, campos, posicaoInicial, bordas, fonteMinimaPt, calibracao, maxFolhas, empresa }: PropsFolhas) {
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
                ) : <Etiqueta p={p!} m={m} campos={campos} minPt={fonteMinimaPt} empresa={empresa ?? null} />}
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
