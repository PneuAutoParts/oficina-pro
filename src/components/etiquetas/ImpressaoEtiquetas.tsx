// FEAT-IMP-002 — área de impressão: só ela aparece no papel (o resto do app some em @media print).
// @page com o tamanho exato da folha (A4 210×297 / Carta 215,9×279,4 mm) e margem 0.
import { createPortal } from "react-dom";
import { FolhasEtiquetas, type PropsFolhas } from "./FolhasEtiquetas";

export function ImpressaoEtiquetas(props: PropsFolhas) {
  if (typeof document === "undefined") return null;
  const { folhaLargura: w, folhaAltura: h } = props.modelo;
  return createPortal(
    <div id="etiquetas-print">
      <style>{`
        @media screen { #etiquetas-print { display: none; } }
        @media print {
          @page { size: ${w}mm ${h}mm; margin: 0; }
          html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
          body > *:not(#etiquetas-print) { display: none !important; }
          #etiquetas-print { display: block; }
          #etiquetas-print .folha-etiquetas { break-after: page; page-break-after: always; }
          #etiquetas-print .folha-etiquetas:last-child { break-after: auto; page-break-after: auto; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
      <FolhasEtiquetas {...props} />
    </div>,
    document.body,
  );
}
