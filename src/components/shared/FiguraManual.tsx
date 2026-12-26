// Figura de manual: imagem da tela (dados pessoais borrados) + legenda numerada igual às marcações laranja da imagem.
/** figura do passo a passo: imagem da tela (dados pessoais borrados) + legenda numerada igual às marcações */
export function FiguraManual({ src, alt, titulo, itens, numerar = true }: { src: string; alt: string; titulo: string; itens: string[]; numerar?: boolean }) {
  return (
    <figure className="space-y-2 rounded-md border p-2" data-testid="manual-figura">
      <figcaption className="text-sm font-medium">{titulo}</figcaption>
      <a href={src} target="_blank" rel="noopener"><img src={src} alt={alt} loading="lazy" className="w-full rounded border" /></a>
      <ol className="space-y-1 text-sm">
        {itens.map((t, i) => (
          <li key={t} className="flex gap-2">
            {numerar && <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-warning-strong text-[11px] font-bold text-black">{i + 1}</span>}
            <span>{t}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

