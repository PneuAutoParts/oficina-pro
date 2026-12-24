import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Truck, Car, ChevronLeft, ChevronRight, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Link } from "@tanstack/react-router";
import { useOrdensBusca, PAGE_SIZE } from "@/hooks/useOrdensBusca";
import type { FiltrosOS, TipoItem, CampoData, CampoOrdemOS } from "@/hooks/useOrdensBusca";
import { CabecalhoColuna, FiltroFaixa, FiltroOpcoes, FiltroTexto, type Ordem } from "@/components/shared/ColunaTabela";
import { statusEfetivo, useStatusConfig } from "@/hooks/useStatusConfig";
import type { OSStatus } from "@/hooks/useOrdens";
import { useAreas, useGruposEMarcas } from "@/hooks/useTaxonomiaPecas";
import { CATEGORIAS_SERVICO, titleCase } from "@/lib/placa";

const STATUS_VALIDOS: OSStatus[] = ["aberta", "em_execucao", "aguardando_peca", "aguardando_aprovacao", "concluida", "faturada", "cancelada"];
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const data = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export const Route = createFileRoute("/_app/os/lista")({
  validateSearch: (s: Record<string, unknown>): FiltrosOS => {
    const out: FiltrosOS = {};
    const q = str(s["q"]); if (q) out.q = q;
    const de = data(s["de"]); if (de) out.de = de;
    const ate = data(s["ate"]); if (ate) out.ate = ate;
    if (s["campo"] === "conclusao") out.campo = "conclusao";
    const produto = str(s["produto"]); if (produto) out.produto = produto;
    if (s["tipo"] === "servicos" || s["tipo"] === "produtos") out.tipo = s["tipo"];
    if (STATUS_VALIDOS.includes(s["status"] as OSStatus)) out.status = s["status"] as OSStatus;
    const cliente = str(s["cliente"]); if (cliente) out.cliente = cliente;
    const catServico = str(s["catServico"]); if (catServico) out.catServico = catServico;
    const grupo = str(s["grupo"]); if (grupo) out.grupo = grupo;
    const area = str(s["area"]); if (area) out.area = area;
    const page = Number(s["page"]); if (Number.isInteger(page) && page > 0) out.page = page;
    // FEAT-LISTAS-001: status cadastrados, faixa de total e ordenação por coluna
    const sts = str(s["sts"]); if (sts && /^[0-9a-f,-]+$/i.test(sts)) out.sts = sts;
    const num = (v: unknown) => (typeof v === "string" || typeof v === "number") && String(v).trim() !== "" && Number.isFinite(Number(v)) ? String(v) : undefined;
    const tmin = num(s["tmin"]); if (tmin) out.tmin = tmin;
    const tmax = num(s["tmax"]); if (tmax) out.tmax = tmax;
    if (["numero", "abertura", "status", "total"].includes(s["ord"] as string)) out.ord = s["ord"] as CampoOrdemOS;
    if (s["dir"] === "desc") out.dir = "desc";
    return out;
  },
  head: () => ({
    meta: [
      { title: "Consulta de OS | OficinaCalc Pro" },
      { name: "description", content: "Busque ordens de serviço por número, placa, veículo, produto, cliente e período." },
      { property: "og:title", content: "Consulta de OS | OficinaCalc Pro" },
      { property: "og:description", content: "Busca e filtros combinados de ordens de serviço." },
    ],
  }),
  component: OSListaPage,
});

const STATUS_LABEL: Record<OSStatus, string> = {
  aberta: "Aberta", em_execucao: "Em Execução", aguardando_peca: "Aguardando Peça", aguardando_aprovacao: "Aguardando Aprovação",
  concluida: "Concluída", faturada: "Faturada", cancelada: "Cancelada",
};
const STATUS_COLOR: Record<OSStatus, string> = {
  aberta: "bg-slate-500", em_execucao: "bg-blue-500", aguardando_peca: "bg-amber-500", aguardando_aprovacao: "bg-orange-500",
  concluida: "bg-emerald-500", faturada: "bg-purple-500", cancelada: "bg-red-500",
};

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtData = (d: string) => new Date(d).toLocaleDateString("pt-BR");

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function atalho(tipo: "hoje" | "7d" | "mes" | "mesPassado"): { de: string; ate: string } {
  const h = new Date();
  if (tipo === "hoje") return { de: iso(h), ate: iso(h) };
  if (tipo === "7d") { const d = new Date(h); d.setDate(h.getDate() - 6); return { de: iso(d), ate: iso(h) }; }
  if (tipo === "mes") return { de: iso(new Date(h.getFullYear(), h.getMonth(), 1)), ate: iso(h) };
  return { de: iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)), ate: iso(new Date(h.getFullYear(), h.getMonth(), 0)) };
}
const TIPO_LABEL: Record<TipoItem, string> = { todos: "Todos", servicos: "Só serviços", produtos: "Só produtos" };

/** Campo de texto com debounce de 300 ms que grava na URL. */
function useDebouncedField(valor: string | undefined, gravar: (v: string | undefined) => void) {
  const [local, setLocal] = useState(valor ?? "");
  useEffect(() => { setLocal(valor ?? ""); }, [valor]);
  useEffect(() => {
    if ((valor ?? "") === local) return;
    const t = setTimeout(() => gravar(local.trim() ? local : undefined), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local]);
  return [local, setLocal] as const;
}

function OSListaPage() {
  const navigate = useNavigate();
  const filtros = Route.useSearch();
  const page = filtros.page ?? 0;

  const setFiltros = (patch: Partial<FiltrosOS>, manterPagina = false) => {
    navigate({
      to: "/os/lista",
      replace: true,
      search: (prev) => {
        const next: Record<string, unknown> = { ...prev, ...patch };
        if (!manterPagina) delete next["page"];
        for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
        return next as FiltrosOS;
      },
    });
  };

  const [q, setQ] = useDebouncedField(filtros.q, (v) => setFiltros({ q: v }));
  const [produto, setProduto] = useDebouncedField(filtros.produto, (v) => setFiltros({ produto: v }));
  const [cliente, setCliente] = useDebouncedField(filtros.cliente, (v) => setFiltros({ cliente: v }));
  const [maisAberto, setMaisAberto] = useState(!!(filtros.produto || filtros.tipo || filtros.status || filtros.cliente || filtros.catServico || filtros.grupo || filtros.area));
  const areas = useAreas();
  const { grupos } = useGruposEMarcas();

  const configs = useStatusConfig();
  const cfgsOS = (configs.data ?? []).filter((c) => c.tipo === "os");
  const stsSel = (filtros.sts ?? "").split(",").filter(Boolean);
  const statusCfg = cfgsOS.filter((c) => stsSel.includes(c.id));
  const ordem: Ordem<CampoOrdemOS> | null = filtros.ord ? { campo: filtros.ord, dir: filtros.dir ?? "asc" } : null;
  const ordenarPor = (o: Ordem<CampoOrdemOS> | null) => setFiltros({ ord: o?.campo, dir: o?.dir === "desc" ? "desc" : undefined }, true);
  const { data, isLoading, isFetching, error } = useOrdensBusca(filtros, statusCfg);
  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const chips: { label: string; limpar: Partial<FiltrosOS> }[] = [];
  if (filtros.q) chips.push({ label: `Busca: ${filtros.q}`, limpar: { q: undefined } });
  if (filtros.de || filtros.ate) chips.push({
    label: `${filtros.campo === "conclusao" ? "Fechamento" : "Abertura"}: ${filtros.de ? fmtData(filtros.de + "T12:00") : "…"} – ${filtros.ate ? fmtData(filtros.ate + "T12:00") : "…"}`,
    limpar: { de: undefined, ate: undefined, campo: undefined },
  });
  if (filtros.produto) chips.push({ label: `Item: ${filtros.produto}`, limpar: { produto: undefined } });
  if (filtros.tipo) chips.push({ label: TIPO_LABEL[filtros.tipo], limpar: { tipo: undefined } });
  if (filtros.status) chips.push({ label: `Status: ${STATUS_LABEL[filtros.status]}`, limpar: { status: undefined } });
  if (filtros.cliente) chips.push({ label: `Cliente: ${filtros.cliente}`, limpar: { cliente: undefined } });
  if (statusCfg.length) chips.push({ label: `Status: ${statusCfg.map((c) => c.nome).join(", ")}`, limpar: { sts: undefined } });
  if (filtros.tmin || filtros.tmax) chips.push({ label: `Total: ${filtros.tmin ? moeda(Number(filtros.tmin)) : "…"} – ${filtros.tmax ? moeda(Number(filtros.tmax)) : "…"}`, limpar: { tmin: undefined, tmax: undefined } });
  if (filtros.catServico) chips.push({ label: `Serviço: ${titleCase(filtros.catServico)}`, limpar: { catServico: undefined } });
  if (filtros.grupo) chips.push({ label: `Grupo: ${filtros.grupo}`, limpar: { grupo: undefined } });
  if (filtros.area) chips.push({ label: `Área: ${areas.data?.find((a) => a.id === filtros.area)?.nome ?? "…"}`, limpar: { area: undefined } });

  const limparTudo = () => navigate({ to: "/os/lista", replace: true, search: {} });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Consulta de OS"
        description={`${total} ordens de serviço encontradas`}
        breadcrumbs={[{ label: "OS", to: "/os" }, { label: "Lista" }]}
        action={
          <Link to="/os/nova">
            <Button><Plus className="mr-2 size-4" /> Nova OS</Button>
          </Link>
        }
      />

      <div className="space-y-3 rounded-lg border border-border bg-card p-3 sm:p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Nº da OS, placa ou veículo (ex.: H-5997, FHA9J91, ducato 2.3)"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
            aria-label="Buscar OS"
          />
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:items-end">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Data</Label>
              <Select value={filtros.campo ?? "abertura"} onValueChange={(v) => setFiltros({ campo: v === "conclusao" ? "conclusao" as CampoData : undefined })}>
                <SelectTrigger className="lg:w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="abertura">Abertura</SelectItem>
                  <SelectItem value="conclusao">Fechamento</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">De</Label>
              <Input type="date" value={filtros.de ?? ""} onChange={(e) => setFiltros({ de: e.target.value || undefined })} aria-label="Data inicial" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Até</Label>
              <Input type="date" value={filtros.ate ?? ""} onChange={(e) => setFiltros({ ate: e.target.value || undefined })} aria-label="Data final" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {([["hoje", "Hoje"], ["7d", "Últimos 7 dias"], ["mes", "Este mês"], ["mesPassado", "Mês passado"]] as const).map(([k, l]) => (
              <Button key={k} size="sm" variant="outline" onClick={() => setFiltros(atalho(k))}>{l}</Button>
            ))}
          </div>
        </div>

        <Collapsible open={maisAberto} onOpenChange={setMaisAberto}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="px-2">
              <SlidersHorizontal className="mr-2 size-4" /> Mais filtros
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="grid gap-3 pt-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Produto / serviço executado</Label>
              <Input placeholder="Ex.: pastilha freio, correia dentada, 48706" value={produto} onChange={(e) => setProduto(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Tipo de item</Label>
              <Select value={filtros.tipo ?? "todos"} onValueChange={(v) => setFiltros({ tipo: v === "todos" ? undefined : v as TipoItem })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(TIPO_LABEL) as TipoItem[]).map((t) => <SelectItem key={t} value={t}>{TIPO_LABEL[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Tipo de serviço executado</Label>
              <Select value={filtros.catServico ?? "todos"} onValueChange={(v) => setFiltros({ catServico: v === "todos" ? undefined : v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os serviços</SelectItem>
                  {CATEGORIAS_SERVICO.map((c) => <SelectItem key={c} value={c}>{titleCase(c)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Grupo da peça usada</Label>
              <Select value={filtros.grupo ?? "todos"} onValueChange={(v) => setFiltros({ grupo: v === "todos" ? undefined : v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os grupos</SelectItem>
                  {grupos.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Área da peça usada</Label>
              <Select value={filtros.area ?? "todas"} onValueChange={(v) => setFiltros({ area: v === "todas" ? undefined : v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas as áreas</SelectItem>
                  {(areas.data ?? []).map((a) => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Cliente</Label>
              <Input placeholder="Nome ou CPF/CNPJ" value={cliente} onChange={(e) => setCliente(e.target.value)} />
            </div>
          </CollapsibleContent>
        </Collapsible>

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <span className="text-sm font-medium">
            {isFetching ? "Buscando..." : `${total} ${total === 1 ? "resultado" : "resultados"}`}
          </span>
          {chips.map((c) => (
            <Badge key={c.label} variant="secondary" className="gap-1 pr-1">
              {c.label}
              <button type="button" aria-label={`Remover ${c.label}`} onClick={() => setFiltros(c.limpar)} className="rounded-full p-0.5 hover:bg-background/60">
                <X className="size-3" />
              </button>
            </Badge>
          ))}
          {chips.length > 0 && (
            <Button size="sm" variant="ghost" onClick={limparTudo} className="ml-auto">Limpar filtros</Button>
          )}
        </div>
      </div>

      {error && <p className="text-sm text-destructive">Erro na busca: {(error as Error).message}</p>}

      {isLoading ? <LoadingSkeleton /> : (
        <div className="rounded-lg border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-muted/40 border-b border-border">
                <tr>
                  <th className="px-3 py-2 text-left"><CabecalhoColuna testid="osl-col-numero" rotulo="Nº OS" campo="numero" ordem={ordem} onOrdenar={ordenarPor} filtroAtivo={!!filtros.q}
                    filtro={<FiltroTexto valor={filtros.q ?? ""} onChange={(v) => setFiltros({ q: v || undefined })} placeholder="Nº, placa ou veículo" />} /></th>
                  <th className="px-3 py-2 text-left"><CabecalhoColuna testid="osl-col-abertura" rotulo={filtros.campo === "conclusao" ? "Abertura (filtro: fechamento)" : "Abertura"} campo="abertura" ordem={ordem} onOrdenar={ordenarPor} filtroAtivo={!!(filtros.de || filtros.ate)}
                    filtro={<FiltroFaixa tipo="date" de={filtros.de ?? ""} ate={filtros.ate ?? ""} onChange={(de, ate) => setFiltros({ de: de || undefined, ate: ate || undefined })} />} /></th>
                  <th className="px-3 py-2 text-left"><CabecalhoColuna testid="osl-col-cliente" rotulo="Cliente" filtroAtivo={!!filtros.cliente}
                    filtro={<FiltroTexto valor={filtros.cliente ?? ""} onChange={(v) => setFiltros({ cliente: v || undefined })} placeholder="Nome ou CPF/CNPJ" />} /></th>
                  <th className="px-3 py-2 text-left"><CabecalhoColuna testid="osl-col-veiculo" rotulo="Veículo" filtroAtivo={!!filtros.q}
                    filtro={<FiltroTexto valor={filtros.q ?? ""} onChange={(v) => setFiltros({ q: v || undefined })} placeholder="Placa, marca ou modelo" />} /></th>
                  <th className="px-3 py-2 text-left"><CabecalhoColuna testid="osl-col-status" rotulo="Status" campo="status" ordem={ordem} onOrdenar={ordenarPor} filtroAtivo={stsSel.length > 0}
                    filtro={<FiltroOpcoes opcoes={cfgsOS.filter((c) => c.ativo || stsSel.includes(c.id)).map((c) => ({ id: c.id, nome: c.nome, cor: c.cor }))} valor={stsSel}
                      onChange={(v) => setFiltros({ sts: v.length ? v.join(",") : undefined, status: undefined })} />} /></th>
                  <th className="px-3 py-2 text-left"><CabecalhoColuna testid="osl-col-total" rotulo="Total" campo="total" ordem={ordem} onOrdenar={ordenarPor} filtroAtivo={!!(filtros.tmin || filtros.tmax)}
                    filtro={<FiltroFaixa tipo="number" de={filtros.tmin ?? ""} ate={filtros.tmax ?? ""} onChange={(a, b) => setFiltros({ tmin: a || undefined, tmax: b || undefined })} />} /></th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                    Nenhuma OS encontrada.
                  </td></tr>
                )}
                {rows.map((r) => (
                  <tr key={r.id} data-testid="osl-linha" className="hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => navigate({ to: "/os/$id", params: { id: r.id } })}>
                    <td className="px-4 py-3 font-medium">{r.numero}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{fmtData(r.data_abertura)}</td>
                    <td className="px-4 py-3">{r.clientes?.nome ?? "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {r.veiculos?.is_diesel_leve
                          ? <Truck className="size-3 text-amber-400 shrink-0" />
                          : <Car className="size-3 text-emerald-400 shrink-0" />}
                        <span className="text-xs">
                          {r.veiculos?.placa} {r.veiculos?.modelo && `· ${r.veiculos.modelo}`}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {(() => { const st = statusEfetivo(configs.data, "os", r.status, (r as { status_config_id?: string | null }).status_config_id);
                        return st ? <Badge className="text-xs text-white" style={{ background: st.cor }}>{st.nome}</Badge>
                          : <Badge className={`${STATUS_COLOR[r.status]} text-white text-xs`}>{STATUS_LABEL[r.status]}</Badge>; })()}
                    </td>
                    <td className="px-4 py-3 font-semibold">{moeda(r.total_geral)}</td>
                    <td className="px-4 py-3">
                      <Button size="sm" variant="ghost">Ver</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border">
              <p className="text-xs text-muted-foreground">{total} OS · pág {page + 1} de {totalPages}</p>
              <div className="flex gap-1">
                <Button size="icon" variant="outline" onClick={() => setFiltros({ page: Math.max(0, page - 1) || undefined }, true)} disabled={page === 0}>
                  <ChevronLeft className="size-4" />
                </Button>
                <Button size="icon" variant="outline" onClick={() => setFiltros({ page: Math.min(totalPages - 1, page + 1) }, true)} disabled={page >= totalPages - 1}>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
