// FEAT-EST-006 — sugestão de compra v1: ruptura com demanda + abaixo do mínimo.
// Quantidade sugerida só quando há mínimo (mínimo − saldo); sem mínimo fica em branco para o gestor.
// Agrupa/exporta/imprime por MARCA (FEAT-PECA-002); mostra o fornecedor da última NF quando houver.
// A entrada de nota marca os aprovados como comprados.
import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Download, Loader2, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { NumericInput } from "@/components/layout/NumericInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { baixarCSV } from "@/hooks/useInventario";
import { PrazoReposicaoDialog } from "@/components/estoque/PrazoReposicaoDialog";
import {
  MOTIVO_COMPRA_LABEL, STATUS_COMPRA_LABEL, useAtualizarItens, useConsumoMensal, useDefinirMinimo,
  useEncerrarSugestao, useGerarSugestao, useItensSugestao, useSugestoes, type ItemCompra, type StatusItemCompra,
} from "@/hooks/useCompras";
import { formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/_app/estoque/compras")({
  head: () => ({ meta: [{ title: "Sugestão de compra | OficinaCalc Pro" }] }),
  component: ComprasPage,
});

const STATUS_CLASS: Record<StatusItemCompra, string> = {
  sugerida: "bg-slate-500/20 text-slate-300",
  aprovada: "bg-blue-500/20 text-blue-300",
  comprada: "bg-success-strong/20 text-success-soft",
  descartada: "bg-danger-strong/15 text-danger-soft",
};
const fmtData = (d: string | null | undefined) => (d ? d.split("-").reverse().join("/") : "—");
const qtdFinal = (i: ItemCompra) => i.quantidade_aprovada ?? i.quantidade_sugerida;

function imprimir(marca: string, itens: ItemCompra[]) {
  const linhas = itens.map((i) => `<tr><td>${i.pecas?.codigo ?? ""}</td><td>${i.pecas?.nome ?? ""}${i.fornecedor_sugerido ? ` <small>(últ. fornecedor: ${i.fornecedor_sugerido})</small>` : ""}</td><td style="text-align:right">${Number(qtdFinal(i) ?? 0)}</td><td style="text-align:right">${formatCurrency(Number(i.custo_unitario ?? 0))}</td><td style="text-align:right">${formatCurrency(Number(qtdFinal(i) ?? 0) * Number(i.custo_unitario ?? 0))}</td></tr>`).join("");
  const total = itens.reduce((s, i) => s + Number(qtdFinal(i) ?? 0) * Number(i.custo_unitario ?? 0), 0);
  const w = window.open("", "_blank");
  if (!w) { toast.error("O navegador bloqueou a janela de impressão."); return; }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Pedido — ${marca}</title>
    <style>body{font-family:Arial,sans-serif;font-size:12px;margin:24px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ccc;padding:6px 4px;text-align:left}h1{font-size:16px}</style></head>
    <body><h1>Pedido de compra — marca ${marca}</h1><p>${new Date().toLocaleDateString("pt-BR")}</p>
    <table><thead><tr><th>Código</th><th>Peça</th><th style="text-align:right">Qtd</th><th style="text-align:right">Custo unit.</th><th style="text-align:right">Total</th></tr></thead>
    <tbody>${linhas}</tbody><tfoot><tr><th colspan="4">Total estimado</th><th style="text-align:right">${formatCurrency(total)}</th></tr></tfoot></table>
    <script>window.onload=()=>{window.print()}</script></body></html>`);
  w.document.close();
}

function ComprasPage() {
  const sugestoes = useSugestoes();
  const [sugId, setSugId] = useState<string | null>(null);
  const itens = useItensSugestao(sugId);
  const gerar = useGerarSugestao();
  const atualizar = useAtualizarItens(sugId);
  const definirMinimo = useDefinirMinimo(sugId);
  const encerrar = useEncerrarSugestao();
  const [filtro, setFiltro] = useState<"ativos" | StatusItemCompra | "todos">("ativos");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [qtd, setQtd] = useState<Record<string, string>>({});
  const [minimo, setMinimo] = useState("");
  const [confirmarEncerrar, setConfirmarEncerrar] = useState(false);

  useEffect(() => {
    if (!sugId && sugestoes.data?.length) setSugId(sugestoes.data[0]!.id);
  }, [sugestoes.data, sugId]);

  const sug = sugestoes.data?.find((s) => s.id === sugId) ?? null;
  const todos = itens.data ?? [];
  const consumo = useConsumoMensal(useMemo(() => todos.map((i) => i.peca_id), [todos]));
  const visiveis = todos.filter((i) => filtro === "todos" || (filtro === "ativos" ? i.status === "sugerida" || i.status === "aprovada" : i.status === filtro));
  const grupos = useMemo(() => {
    const m = new Map<string, ItemCompra[]>();
    for (const i of visiveis) { const k = i.marca || "(sem marca)"; m.set(k, [...(m.get(k) ?? []), i]); }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [visiveis]);
  const semQtd = todos.filter((i) => i.status === "sugerida" && qtdFinal(i) == null).length;
  const aprovados = todos.filter((i) => i.status === "aprovada");
  const totalAprovado = aprovados.reduce((s, i) => s + Number(i.total_estimado ?? 0), 0);
  const selecionados = todos.filter((i) => sel.has(i.id));

  const salvarQtd = (i: ItemCompra) => {
    const v = qtd[i.id];
    if (v === undefined) return;
    const n = v === "" ? null : Number(v);
    if (n != null && !(n > 0)) { toast.error("Quantidade deve ser maior que zero."); return; }
    if (n === i.quantidade_aprovada) return;
    atualizar.mutate({ ids: [i.id], patch: { quantidade_aprovada: n } });
  };
  const aprovar = async (lista: ItemCompra[]) => {
    const semQ = lista.filter((i) => qtdFinal(i) == null);
    if (semQ.length) { toast.error(`${semQ.length} item(ns) sem quantidade: preencha antes de aprovar.`); return; }
    // aprova usando a quantidade aprovada; se vazia, assume a sugerida
    for (const i of lista.filter((x) => x.quantidade_aprovada == null)) {
      await atualizar.mutateAsync({ ids: [i.id], patch: { quantidade_aprovada: i.quantidade_sugerida } });
    }
    await atualizar.mutateAsync({ ids: lista.map((i) => i.id), patch: { status: "aprovada" } });
    setSel(new Set());
    toast.success(`${lista.length} item(ns) aprovado(s).`);
  };
  const exportar = (_marca: string, lista: ItemCompra[]) => {
    const ap = lista.filter((i) => i.status === "aprovada");
    if (!ap.length) { toast.error("Aprove itens desta marca antes de exportar o pedido."); return null; }
    return ap;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sugestão de compra"
        description="v1: ruptura com demanda + peças abaixo do mínimo. Sem mínimo cadastrado a quantidade fica em branco (não chutamos consumo)."
        breadcrumbs={[{ label: "Estoque" }, { label: "Sugestão de compra" }]}
        action={
          <Button onClick={() => gerar.mutate(undefined, { onSuccess: (id) => { setSugId(id); toast.success("Sugestão gerada."); } })} disabled={gerar.isPending}>
            {gerar.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Plus className="mr-2 size-4" />} Gerar sugestão
          </Button>
        }
      />

      {sugestoes.isLoading ? <Skeleton className="h-10 w-full" /> : !sugestoes.data?.length ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Nenhuma sugestão ainda. "Gerar sugestão" lista as peças em ruptura com venda recente e as abaixo do mínimo.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={sugId ?? ""} onValueChange={(v) => { setSugId(v); setSel(new Set()); }}>
              <SelectTrigger className="w-72"><SelectValue /></SelectTrigger>
              <SelectContent>
                {sugestoes.data.map((s) => <SelectItem key={s.id} value={s.id}>{s.titulo}{s.status === "encerrada" ? " (encerrada)" : ""}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filtro} onValueChange={(v) => setFiltro(v as typeof filtro)}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ativos">Sugeridas + aprovadas</SelectItem>
                {(Object.keys(STATUS_COMPRA_LABEL) as StatusItemCompra[]).map((s) => <SelectItem key={s} value={s}>{STATUS_COMPRA_LABEL[s]}</SelectItem>)}
                <SelectItem value="todos">Todos</SelectItem>
              </SelectContent>
            </Select>
            {sug?.status === "aberta" && <Button variant="ghost" size="sm" onClick={() => setConfirmarEncerrar(true)}>Encerrar sugestão</Button>}
            <PrazoReposicaoDialog />
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Mini t="Itens" v={String(todos.length)} />
            <Mini t="Sem quantidade" v={String(semQtd)} s="preencher ou definir mínimo" />
            <Mini t="Aprovados" v={String(aprovados.length)} />
            <Mini t="Total aprovado (custo)" v={formatCurrency(totalAprovado)} />
          </div>

          {selecionados.length > 0 && sug?.status === "aberta" && (
            <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-background/95 p-3 backdrop-blur">
              <span className="text-sm">{selecionados.length} selecionado(s)</span>
              <Button size="sm" onClick={() => void aprovar(selecionados)}><Check className="mr-1 size-4" /> Aprovar</Button>
              <Button size="sm" variant="outline" onClick={() => atualizar.mutate({ ids: selecionados.map((i) => i.id), patch: { status: "descartada" } }, { onSuccess: () => setSel(new Set()) })}>
                <Trash2 className="mr-1 size-4" /> Descartar
              </Button>
              <NumericInput min={0} placeholder="Mínimo" className="h-8 w-24" value={minimo} onChange={(e) => setMinimo(e.target.value)} />
              <Button size="sm" variant="outline" disabled={minimo === ""}
                onClick={() => {
                  const m = Number(minimo);
                  definirMinimo.mutate({ pecaIds: selecionados.map((i) => i.peca_id), minimo: m }, {
                    onSuccess: async () => {
                      // regra v1: com mínimo, sugerida = mínimo − saldo (só preenche onde estava em branco)
                      for (const i of selecionados.filter((x) => x.quantidade_sugerida == null)) {
                        const q = m - Number(i.pecas?.quantidade_estoque ?? 0);
                        if (q > 0) await atualizar.mutateAsync({ ids: [i.id], patch: { quantidade_sugerida: q } as never });
                      }
                      setMinimo("");
                    },
                  });
                }}>
                Definir mínimo
              </Button>
            </div>
          )}

          {itens.isLoading && <Skeleton className="h-40 w-full" />}
          {grupos.map(([forn, lista]) => {
            const totalG = lista.reduce((s, i) => s + Number(i.total_estimado ?? 0), 0);
            return (
              <section key={forn} className="rounded-xl border border-border bg-card">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
                  <div className="flex items-center gap-2">
                    <Checkbox checked={lista.every((i) => sel.has(i.id))}
                      onCheckedChange={(v) => setSel((s) => { const n = new Set(s); lista.forEach((i) => (v ? n.add(i.id) : n.delete(i.id))); return n; })} />
                    <h3 className="font-semibold">{forn}</h3>
                    <span className="text-xs text-muted-foreground">marca · {lista.length} item(ns) · {formatCurrency(totalG)}</span>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => { const ap = exportar(forn, lista); if (ap) baixarCSV(`pedido_marca_${forn.replace(/\W+/g, "_")}.csv`, [["Código", "Peça", "Marca", "Último fornecedor (NF)", "Quantidade", "Custo unit.", "Total"], ...ap.map((i) => [i.pecas?.codigo, i.pecas?.nome, i.marca, i.fornecedor_sugerido, Number(qtdFinal(i)), i.custo_unitario, Number(i.total_estimado)])]); }}>
                      <Download className="mr-1 size-4" /> CSV
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => { const ap = exportar(forn, lista); if (ap) imprimir(forn, ap); }}>
                      <Printer className="mr-1 size-4" /> Imprimir
                    </Button>
                  </div>
                </header>
                <ul className="divide-y divide-border">
                  {lista.map((i) => {
                    const cm = consumo.data?.[i.peca_id];
                    const editavel = sug?.status === "aberta" && (i.status === "sugerida" || i.status === "aprovada");
                    return (
                      <li key={i.id} className="grid gap-2 p-3 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                        <Checkbox checked={sel.has(i.id)} disabled={!editavel}
                          onCheckedChange={(v) => setSel((s) => { const n = new Set(s); v ? n.add(i.id) : n.delete(i.id); return n; })} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{i.pecas?.nome}</p>
                          <p className="text-xs text-muted-foreground">
                            {i.pecas?.codigo} · saldo {i.pecas?.quantidade_estoque ?? "não inf."} · mínimo {i.pecas?.quantidade_minima || "—"}
                            {i.fornecedor_sugerido ? ` · últ. fornecedor ${i.fornecedor_sugerido}` : ""}
                            {" · "}últ. venda {fmtData(i.pecas?.data_ultima_venda)}
                            {" · "}consumo/mês {cm == null ? <span title="menos de 3 meses de dados">s/ dados</span> : cm}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <Badge variant="outline" className="text-[11px]">{MOTIVO_COMPRA_LABEL[i.motivo]}</Badge>
                            <Badge className={`text-[11px] ${STATUS_CLASS[i.status]}`}>{STATUS_COMPRA_LABEL[i.status]}</Badge>
                            {i.status === "comprada" && <span className="text-[11px] text-success">comprado: {Number(i.quantidade_comprada)}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right text-xs text-muted-foreground">
                            <p>sugerida {i.quantidade_sugerida ?? "—"}</p>
                            <p>{i.custo_unitario != null ? formatCurrency(i.custo_unitario) : "sem custo"}</p>
                          </div>
                          <NumericInput min={1} step={1} className="h-9 w-20" placeholder="Qtd" disabled={!editavel}
                            value={qtd[i.id] ?? (i.quantidade_aprovada ?? "")}
                            onChange={(e) => setQtd((q) => ({ ...q, [i.id]: e.target.value.replace(/^0+(?=\d)/, "") }))}
                            onBlur={() => salvarQtd(i)} aria-label="Quantidade aprovada" />
                          <span className="w-24 text-right text-sm font-medium">{formatCurrency(Number(i.total_estimado ?? 0))}</span>
                          {editavel && i.status === "sugerida" && (
                            <Button size="icon" variant="ghost" title="Aprovar" aria-label="Aprovar" onClick={() => void aprovar([i])}><Check className="size-4" /></Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          {!itens.isLoading && !visiveis.length && <p className="py-6 text-center text-sm text-muted-foreground">Nenhum item neste filtro.</p>}
        </>
      )}

      <ConfirmDialog
        open={confirmarEncerrar}
        onOpenChange={setConfirmarEncerrar}
        title="Encerrar sugestão"
        description="Itens não comprados ficam registrados; a próxima geração poderá sugerir essas peças de novo."
        confirmLabel="Encerrar"
        onConfirm={() => sug && encerrar.mutate(sug.id, { onSettled: () => setConfirmarEncerrar(false) })}
      />
    </div>
  );
}

function Mini({ t, v, s }: { t: string; v: string; s?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">{t}</p>
      <p className="text-lg font-semibold">{v}</p>
      {s && <p className="text-[11px] text-muted-foreground">{s}</p>}
    </div>
  );
}
