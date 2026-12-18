// FEAT-IMP-002 — seleção de peças por busca (até 5 palavras) + filtros combináveis.
// A seleção fica no componente pai e persiste ao mudar busca, filtro ou página.
import { useState } from "react";
import { CheckSquare, Loader2, Square } from "lucide-react";
import { toast } from "sonner";
import { PecaBuscaInput, Destaque } from "@/components/pecas/PecaBuscaInput";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { buscarTodasPecas, useBuscaPecas, type ParametrosBuscaPecas } from "@/hooks/useBuscaPecas";
import { COLUNAS_ETIQUETA } from "@/hooks/useEtiquetas";
import { useAreas, useGrupoArea, useGruposEMarcas } from "@/hooks/useTaxonomiaPecas";
import type { PecaEtiqueta } from "@/lib/etiquetas";

const TAM = 25;

export function SelecaoPecasEtiquetas({
  selecionados, onAlternar, onAdicionar, limite,
}: {
  selecionados: Record<string, unknown>;
  onAlternar: (p: PecaEtiqueta) => void;
  onAdicionar: (ps: PecaEtiqueta[]) => void;
  limite: number;
}) {
  const [termo, setTermo] = useState("");
  const [area, setArea] = useState("");
  const [grupo, setGrupo] = useState("");
  const [marca, setMarca] = useState("");
  const [locModo, setLocModo] = useState<"inicio" | "contem">("inicio");
  const [loc, setLoc] = useState("");
  const [comEstoque, setComEstoque] = useState(false);
  const [comLocal, setComLocal] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [carregandoTodos, setCarregandoTodos] = useState(false);

  const areas = useAreas();
  const grupoArea = useGrupoArea();
  const { grupos, marcas } = useGruposEMarcas();
  const mapeados = [...(grupoArea.data?.keys() ?? [])];

  const params: ParametrosBuscaPecas = {
    termo, filtro: "ativas", pagina, tamanho: TAM,
    marca: marca || undefined, categoria: grupo || undefined,
    categorias: area && area !== "__sem__" ? mapeados.filter((c) => grupoArea.data?.get(c) === area) : undefined,
    semAreaExcluir: area === "__sem__" ? mapeados : undefined,
    localizacao: loc.trim() ? { modo: locModo, valor: loc } : undefined,
    comEstoque, comLocalizacao: comLocal,
  };
  const q = useBuscaPecas({ ...params, enabled: !area || !!grupoArea.data });
  const rows = (q.data?.rows ?? []) as unknown as PecaEtiqueta[];
  const total = q.data?.count ?? 0;
  const paginas = Math.max(1, Math.ceil(total / TAM));
  const resetar = <T,>(f: (v: T) => void) => (v: T) => { f(v); setPagina(0); };
  const todosDaPagina = rows.length > 0 && rows.every((p) => selecionados[p.id]);

  const selecionarTodos = async () => {
    if (total > limite) toast.warning(`O filtro tem ${total} peças; serão selecionadas as primeiras ${limite} (limite de segurança).`);
    setCarregandoTodos(true);
    try {
      const { rows: todas } = await buscarTodasPecas({ ...params, pagina: 0 }, COLUNAS_ETIQUETA, Math.min(total, limite));
      onAdicionar(todas as unknown as PecaEtiqueta[]);
      toast.success(`${todas.length} peças do filtro adicionadas à seleção.`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao selecionar."); }
    finally { setCarregandoTodos(false); }
  };

  return (
    <div className="space-y-3">
      <PecaBuscaInput carregando={q.isFetching} onBuscar={resetar(setTermo)} />
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <Select value={area || "__todas__"} onValueChange={(v) => resetar(setArea)(v === "__todas__" ? "" : v)}>
          <SelectTrigger aria-label="Área"><SelectValue placeholder="Área" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__todas__">Todas as áreas</SelectItem>
            {(areas.data ?? []).map((a) => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}
            <SelectItem value="__sem__">Sem área</SelectItem>
          </SelectContent>
        </Select>
        <Select value={grupo || "__todos__"} onValueChange={(v) => resetar(setGrupo)(v === "__todos__" ? "" : v)}>
          <SelectTrigger aria-label="Grupo"><SelectValue placeholder="Grupo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__todos__">Todos os grupos</SelectItem>
            {grupos.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={marca || "__todas__"} onValueChange={(v) => resetar(setMarca)(v === "__todas__" ? "" : v)}>
          <SelectTrigger aria-label="Marca"><SelectValue placeholder="Marca" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__todas__">Todas as marcas</SelectItem>
            <SelectItem value="__sem__">Sem marca</SelectItem>
            {marcas.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-2">
          <Select value={locModo} onValueChange={(v) => resetar(setLocModo)(v as "inicio" | "contem")}>
            <SelectTrigger className="w-40" aria-label="Modo da localização"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="inicio">Localização começa com</SelectItem>
              <SelectItem value="contem">Localização contém</SelectItem>
            </SelectContent>
          </Select>
          <Input value={loc} onChange={(e) => resetar(setLoc)(e.target.value)} placeholder="Ex.: 01.06 (corredor inteiro)" aria-label="Localização" />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={comEstoque} onCheckedChange={(v) => resetar(setComEstoque)(v === true)} /> Com estoque &gt; 0</label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={comLocal} onCheckedChange={(v) => resetar(setComLocal)(v === true)} /> Com localização</label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2">
        <span className="text-sm font-medium" data-testid="total-filtro">{q.isFetching ? "Buscando…" : `${total} peças no filtro`}</span>
        <Button size="sm" variant="outline" disabled={!rows.length}
          onClick={() => (todosDaPagina ? rows.forEach((p) => onAlternar(p)) : onAdicionar(rows.filter((p) => !selecionados[p.id])))}>
          {todosDaPagina ? <CheckSquare className="mr-1 size-4" /> : <Square className="mr-1 size-4" />} {todosDaPagina ? "Desmarcar a página" : "Selecionar a página"}
        </Button>
        <Button size="sm" variant="outline" disabled={!total || carregandoTodos} onClick={() => void selecionarTodos()}>
          {carregandoTodos && <Loader2 className="mr-1 size-4 animate-spin" />} Selecionar todos os {Math.min(total, limite)}{total > limite ? ` (de ${total})` : ""}
        </Button>
      </div>

      <ul className="divide-y divide-border rounded-lg border border-border">
        {q.isLoading && Array.from({ length: 5 }).map((_, i) => <li key={i} className="p-2"><Skeleton className="h-8 w-full" /></li>)}
        {!q.isLoading && !rows.length && <li className="p-6 text-center text-sm text-muted-foreground">Nenhuma peça neste filtro.</li>}
        {rows.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-start gap-3 p-2 hover:bg-accent/40">
              <Checkbox className="mt-1" checked={!!selecionados[p.id]} onCheckedChange={() => onAlternar(p)} aria-label={`Selecionar ${p.codigo}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-snug"><Destaque texto={p.nome} termo={termo} /></p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono">{p.codigo}</span>
                  {p.marca ? ` · ${p.marca}` : ""} · {p.localizacao?.trim() ? <span className="font-mono">{p.localizacao}</span> : <span className="text-amber-400">sem localização</span>}
                  {` · saldo ${p.quantidade_estoque ?? "não inf."}`}
                </p>
              </div>
            </label>
          </li>
        ))}
      </ul>
      {paginas > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <Button size="sm" variant="outline" disabled={pagina === 0} onClick={() => setPagina((x) => x - 1)}>Anterior</Button>
          <span>{pagina + 1} / {paginas}</span>
          <Button size="sm" variant="outline" disabled={pagina + 1 >= paginas} onClick={() => setPagina((x) => x + 1)}>Próxima</Button>
        </div>
      )}
    </div>
  );
}
