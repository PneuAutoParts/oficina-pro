// FEAT-BUSCA-001 — seletor de peça para orçamento (novo e edição): busca no banco com a regra da
// planilha (RPC buscar_pecas) em vez de baixar o estoque inteiro e filtrar só nome/código no navegador.
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/format";
import { MSG_BUSCA_VAZIA } from "@/lib/buscaPecas";
import { useBuscaPecas, type PecaBusca } from "@/hooks/useBuscaPecas";
import { PecaBuscaInput, Destaque } from "./PecaBuscaInput";

interface PecaSeletorProps {
  onSelecionar: (peca: PecaBusca) => void;
  /** mostra a opção "peça não cadastrada (avulsa)" no topo */
  onAvulsa?: () => void;
}

export function PecaSeletor({ onSelecionar, onAvulsa }: PecaSeletorProps) {
  const [termo, setTermo] = useState("");
  const busca = useBuscaPecas({ termo, filtro: "ativas", tamanho: 30 });
  const pecas = busca.data?.rows ?? [];

  return (
    <div className="flex max-h-[70vh] flex-col">
      <div className="border-b border-border p-2">
        <PecaBuscaInput autoFocus carregando={busca.isFetching} onBuscar={setTermo} />
      </div>
      <div className="flex-1 overflow-y-auto p-1">
        {onAvulsa && (
          <button type="button" onClick={onAvulsa}
            className="w-full rounded-md px-2 py-2 text-left hover:bg-accent">
            <p className="text-sm font-medium">+ Peça não cadastrada (avulsa)</p>
            <p className="text-xs text-muted-foreground">Descrição, código (opcional) e valor</p>
          </button>
        )}
        {busca.isLoading && (
          <div className="space-y-2 p-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
        )}
        {!busca.isLoading && pecas.length === 0 && (
          <p className="px-2 py-4 text-center text-sm text-muted-foreground">
            {termo.trim() ? MSG_BUSCA_VAZIA : "Nenhuma peça no estoque."}
          </p>
        )}
        {pecas.map((p) => {
          const qtd = p.quantidade_estoque ?? 0;
          return (
            <button key={p.id} type="button" onClick={() => onSelecionar(p)}
              className="w-full rounded-md px-2 py-2 text-left hover:bg-accent">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm"><Destaque texto={p.nome} termo={termo} /></p>
                <span className="shrink-0 text-sm font-medium">{formatCurrency(p.valor_venda ?? 0)}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                <Destaque texto={[p.codigo, p.referencia_fabricante].filter(Boolean).join(" · ")} termo={termo} />
                {p.marca ? <> · <Destaque texto={p.marca} termo={termo} /></> : null}
                {" · "}
                <span className={qtd > 0 ? "text-leve" : "text-destructive"}>{qtd > 0 ? `${qtd} em estoque` : "sem estoque"}</span>
              </p>
            </button>
          );
        })}
        {(busca.data?.count ?? 0) > pecas.length && (
          <p className="px-2 py-1 text-center text-[11px] text-muted-foreground">
            Mostrando {pecas.length} de {busca.data?.count}; refine a busca.
          </p>
        )}
      </div>
    </div>
  );
}
