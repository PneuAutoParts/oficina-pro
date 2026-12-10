// FEAT-BUSCA-001 — campo de busca de peças reutilizável (catálogo, orçamento e OS).
// Debounce de 300 ms; avisa quando passar de 5 palavras (as demais são ignoradas, como na planilha).
import { useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { destacarTrechos, MAX_PALAVRAS_BUSCA, palavrasDaBusca } from "@/lib/buscaPecas";

interface PecaBuscaInputProps {
  /** recebe o termo já com debounce */
  onBuscar: (termo: string) => void;
  valorInicial?: string;
  placeholder?: string;
  autoFocus?: boolean;
  carregando?: boolean;
  className?: string;
}

export function PecaBuscaInput({
  onBuscar,
  valorInicial = "",
  placeholder = "Peça, veículo, motor, marca ou código (até 5 palavras)",
  autoFocus,
  carregando,
  className,
}: PecaBuscaInputProps) {
  const [valor, setValor] = useState(valorInicial);
  const onBuscarRef = useRef(onBuscar);
  onBuscarRef.current = onBuscar;

  useEffect(() => {
    const id = setTimeout(() => onBuscarRef.current(valor), 300);
    return () => clearTimeout(id);
  }, [valor]);

  const { ignoradas } = palavrasDaBusca(valor);

  return (
    <div className={cn("space-y-1", className)}>
      <div className="relative">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="pr-9 pl-9"
          aria-label="Buscar peças"
        />
        {carregando ? (
          <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        ) : valor ? (
          <button
            type="button"
            onClick={() => setValor("")}
            className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label="Limpar busca"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>
      {ignoradas > 0 && (
        <p className="text-xs text-amber-400">
          Só as {MAX_PALAVRAS_BUSCA} primeiras palavras são usadas; {ignoradas} {ignoradas === 1 ? "foi ignorada" : "foram ignoradas"}.
        </p>
      )}
    </div>
  );
}

/** Texto com os trechos buscados destacados */
export function Destaque({ texto, termo, className }: { texto: string | null | undefined; termo: string; className?: string }) {
  if (!texto) return null;
  return (
    <span className={className}>
      {destacarTrechos(texto, termo).map((t, i) =>
        t.destaque ? (
          <mark key={i} className="rounded-[2px] bg-primary/30 text-foreground">{t.texto}</mark>
        ) : (
          <span key={i}>{t.texto}</span>
        ),
      )}
    </span>
  );
}
