// FEAT-IMP-002 — seletor de modelo com busca: modelos salvos da oficina, formatos de marketplace,
// tabela oficial Pimaco (A4 e Carta) e "Personalizado". Busca por qualquer código equivalente ou medida.
import { useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { buscarModelos, MODELO_PERSONALIZADO_ID, MODELOS_MARKETPLACE, MODELOS_PIMACO, type ModeloEtiqueta } from "@/lib/pimacoModelos";

export function SeletorModeloEtiqueta({ valor, nomeAtual, salvos, onEscolher }: {
  valor: string; nomeAtual: string; salvos: ModeloEtiqueta[]; onEscolher: (id: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [termo, setTermo] = useState("");
  const grupos = useMemo(() => [
    { titulo: "Modelos salvos da oficina", itens: buscarModelos(salvos, termo) },
    { titulo: "Marketplace / etiqueta de envio", itens: buscarModelos(MODELOS_MARKETPLACE, termo) },
    { titulo: "Pimaco A4", itens: buscarModelos(MODELOS_PIMACO.filter((m) => m.folha === "A4"), termo) },
    { titulo: "Pimaco Carta", itens: buscarModelos(MODELOS_PIMACO.filter((m) => m.folha === "Carta"), termo) },
  ], [salvos, termo]);
  const escolher = (id: string) => { onEscolher(id); setAberto(false); setTermo(""); };

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" aria-expanded={aberto} aria-label="Modelo da etiqueta" className="w-full justify-between font-normal">
          <span className="truncate">{nomeAtual}</span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(92vw,480px)] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Buscar: código Pimaco (6180, A4056…), medida (63,5x25,4; 10x15) ou marketplace" value={termo} onValueChange={setTermo} />
          <CommandList className="max-h-[360px]">
            <CommandEmpty>
              Nenhum modelo encontrado. Use “Personalizado” e informe as medidas da caixa da etiqueta (o desenho mostra cada medida).
            </CommandEmpty>
            {grupos.filter((g) => g.itens.length).map((g) => (
              <CommandGroup key={g.titulo} heading={g.titulo}>
                {g.itens.map((m) => (
                  <CommandItem key={m.id} value={m.id} onSelect={() => escolher(m.id)}>
                    <Check className={`mr-2 size-4 ${valor === m.id ? "opacity-100" : "opacity-0"}`} />
                    <div className="min-w-0">
                      <div className="truncate">{m.nome}</div>
                      <div className="truncate text-[11px] text-muted-foreground">{m.observacao ?? m.equivalentes}</div>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
            <CommandGroup heading="Outro">
              <CommandItem value={MODELO_PERSONALIZADO_ID} onSelect={() => escolher(MODELO_PERSONALIZADO_ID)}>
                <Check className={`mr-2 size-4 ${valor === MODELO_PERSONALIZADO_ID ? "opacity-100" : "opacity-0"}`} />
                Personalizado (informar medidas)
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
