// FEAT-LISTAS-001 — cabeçalho de coluna com ordenação (clique alterna crescente/decrescente/sem) e funil de filtro
// (texto, faixa de datas/valores ou lista de opções). Usado no Atendimento e nas listas de OS e Orçamentos.
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type Direcao = "asc" | "desc";
export interface Ordem<C extends string = string> { campo: C; dir: Direcao }

/** próximo estado da ordenação ao clicar na coluna: sem → crescente → decrescente → sem */
export function proximaOrdem<C extends string>(atual: Ordem<C> | null, campo: C): Ordem<C> | null {
  if (!atual || atual.campo !== campo) return { campo, dir: "asc" };
  return atual.dir === "asc" ? { campo, dir: "desc" } : null;
}

/** ordena no navegador (listas pequenas); valores nulos vão para o fim */
export function ordenar<T, C extends string>(linhas: T[], ordem: Ordem<C> | null, valor: (l: T, campo: C) => string | number | null | undefined): T[] {
  if (!ordem) return linhas;
  const m = ordem.dir === "asc" ? 1 : -1;
  return [...linhas].sort((a, b) => {
    const va = valor(a, ordem.campo); const vb = valor(b, ordem.campo);
    if (va == null || va === "") return 1;
    if (vb == null || vb === "") return -1;
    if (typeof va === "number" && typeof vb === "number") return (va - vb) * m;
    return String(va).localeCompare(String(vb), "pt-BR", { numeric: true, sensitivity: "base" }) * m;
  });
}

/** texto sem acento e minúsculo, para filtrar */
export const normalizar = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function CabecalhoColuna<C extends string>({ rotulo, campo, ordem, onOrdenar, filtroAtivo, filtro, alinhar = "left", testid }: {
  rotulo: string; campo?: C | undefined; ordem?: Ordem<C> | null | undefined; onOrdenar?: ((o: Ordem<C> | null) => void) | undefined;
  filtroAtivo?: boolean | undefined; filtro?: ReactNode | undefined; alinhar?: "left" | "right" | undefined; testid?: string | undefined;
}) {
  const ativa = !!campo && ordem?.campo === campo;
  const Icone = ativa ? (ordem!.dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <div className={`flex items-center gap-0.5 ${alinhar === "right" ? "justify-end" : ""}`} data-testid={testid}>
      {campo && onOrdenar ? (
        <button type="button" className={`flex items-center gap-1 rounded px-1 py-0.5 text-xs font-medium hover:bg-muted ${ativa ? "text-foreground" : "text-muted-foreground"}`}
          onClick={() => onOrdenar(proximaOrdem(ordem ?? null, campo))} aria-label={`Ordenar por ${rotulo}`} data-testid={testid ? `${testid}-ordenar` : undefined}>
          {rotulo} <Icone className={`size-3 ${ativa ? "" : "opacity-40"}`} />
        </button>
      ) : <span className="px-1 text-xs font-medium text-muted-foreground">{rotulo}</span>}
      {filtro && (
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" aria-label={`Filtrar ${rotulo}`} data-testid={testid ? `${testid}-filtro` : undefined}
              className={`rounded p-1 hover:bg-muted ${filtroAtivo ? "text-primary" : "text-muted-foreground opacity-60"}`}>
              <Filter className={`size-3 ${filtroAtivo ? "fill-current" : ""}`} />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-3" align="start">{filtro}</PopoverContent>
        </Popover>
      )}
    </div>
  );
}

/** campo de texto com espera curta antes de aplicar (evita uma busca por letra) */
export function FiltroTexto({ valor, onChange, placeholder = "Contém…" }: { valor: string; onChange: (v: string) => void; placeholder?: string }) {
  const [v, setV] = useState(valor);
  useEffect(() => setV(valor), [valor]);
  useEffect(() => { const t = setTimeout(() => { if (v !== valor) onChange(v); }, 350); return () => clearTimeout(t); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-2">
      <Input autoFocus value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} data-testid="filtro-texto" />
      {valor && <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => { setV(""); onChange(""); }}>Limpar</Button>}
    </div>
  );
}

/** faixa de datas (YYYY-MM-DD) ou de valores */
export function FiltroFaixa({ de, ate, tipo, onChange }: { de: string; ate: string; tipo: "date" | "number"; onChange: (de: string, ate: string) => void }) {
  const [a, setA] = useState(de); const [b, setB] = useState(ate);
  useEffect(() => { setA(de); setB(ate); }, [de, ate]);
  return (
    <div className="space-y-2 text-xs">
      <label className="block space-y-1"><span className="text-muted-foreground">{tipo === "date" ? "De" : "Mínimo"}</span>
        <Input type={tipo} value={a} onChange={(e) => setA(e.target.value)} data-testid="filtro-de" /></label>
      <label className="block space-y-1"><span className="text-muted-foreground">{tipo === "date" ? "Até" : "Máximo"}</span>
        <Input type={tipo} value={b} onChange={(e) => setB(e.target.value)} data-testid="filtro-ate" /></label>
      <div className="flex gap-2">
        <Button size="sm" className="h-7" onClick={() => onChange(a, b)} data-testid="filtro-aplicar">Aplicar</Button>
        {(de || ate) && <Button size="sm" variant="ghost" className="h-7" onClick={() => onChange("", "")}>Limpar</Button>}
      </div>
    </div>
  );
}

/** lista de opções com caixas de marcar; vazio = todas */
export function FiltroOpcoes({ opcoes, valor, onChange }: { opcoes: Array<{ id: string; nome: string; cor?: string | undefined }>; valor: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="space-y-2 text-sm" data-testid="filtro-opcoes">
      <div className="max-h-64 space-y-1 overflow-y-auto">
        {opcoes.map((o) => (
          <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 hover:bg-muted">
            <Checkbox checked={valor.includes(o.id)} onCheckedChange={(c) => onChange(c ? [...valor, o.id] : valor.filter((x) => x !== o.id))} />
            {o.cor && <span className="size-2.5 shrink-0 rounded-full" style={{ background: o.cor }} />}
            <span className="flex-1">{o.nome}</span>
          </label>
        ))}
        {!opcoes.length && <p className="text-xs text-muted-foreground">Nenhuma opção.</p>}
      </div>
      {valor.length > 0 && <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onChange([])}>Limpar ({valor.length})</Button>}
    </div>
  );
}
