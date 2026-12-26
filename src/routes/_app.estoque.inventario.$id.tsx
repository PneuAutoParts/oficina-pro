// FEAT-EST-004 — inventário: contagem (celular) e revisão/aprovação (gestor).
// Itens não contados não são zerados. Peças que tiveram movimento depois do snapshot exigem que o
// gestor escolha o modo de ajuste (diferença ou contado) — nada é ajustado às cegas.
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Download, Loader2, RotateCcw, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { NumericInput } from "@/components/layout/NumericInput";
import { PecaBuscaInput } from "@/components/pecas/PecaBuscaInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/context/AuthContext";
import { useBuscaPecas } from "@/hooks/useBuscaPecas";
import {
  baixarCSV, ESCOPO_LABEL, STATUS_INVENTARIO_LABEL, useContarItem, useFinalizarInventario, useInventario,
  useInventarioItens, useMovimentosPosteriores, useRecontar, useStatusInventario, type InventarioItem,
} from "@/hooks/useInventario";
import { formatCurrency } from "@/lib/format";
import { podeGerirEstoque } from "@/lib/permissoes";

export const Route = createFileRoute("/_app/estoque/inventario/$id")({
  head: () => ({ meta: [{ title: "Inventário | OficinaCalc Pro" }] }),
  component: InventarioPage,
});

type FiltroContagem = "nao_contados" | "contados" | "todos";
type Decisao = { aprovado: boolean; motivo: string; modo: "diferenca" | "contado" | "" };
const POR_PAGINA = 40;

function InventarioPage() {
  const { id } = Route.useParams();
  const { role } = useAuth();
  const gestor = podeGerirEstoque(role);
  const inv = useInventario(id);
  const itens = useInventarioItens(id);
  const contar = useContarItem(id);
  const status = useStatusInventario(id);
  const recontar = useRecontar(id);
  const finalizar = useFinalizarInventario(id);

  const [termo, setTermo] = useState("");
  const [local, setLocal] = useState("");
  const [filtro, setFiltro] = useState<FiltroContagem>("nao_contados");
  const [limite, setLimite] = useState(POR_PAGINA);
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [decisoes, setDecisoes] = useState<Record<string, Decisao>>({});
  const [confirmar, setConfirmar] = useState<"finalizar" | "cancelar" | null>(null);

  const finalizado = inv.data?.status === "finalizado" || inv.data?.status === "cancelado";
  const cega = !!inv.data?.contagem_cega;
  const posteriores = useMovimentosPosteriores(id, gestor && !!inv.data);
  const postMap = useMemo(() => new Map((posteriores.data ?? []).map((p) => [p.item_id, p])), [posteriores.data]);

  // busca multi-palavra (mesma regra da planilha) → ids de peças; cruza com os itens do inventário
  const busca = useBuscaPecas({ termo, filtro: "todas", pagina: 0, tamanho: 200 });
  const idsBusca = useMemo(() => (termo.trim() ? new Set((busca.data?.rows ?? []).map((p) => p.id)) : null), [termo, busca.data]);

  const todos = itens.data ?? [];
  const contados = todos.filter((i) => i.quantidade_contada != null).length;
  const visiveis = todos.filter((i) => {
    if (idsBusca && !idsBusca.has(i.peca_id)) return false;
    if (local.trim() && !(i.pecas?.localizacao ?? "").toLowerCase().startsWith(local.trim().toLowerCase())) return false;
    if (filtro === "nao_contados" && i.quantidade_contada != null) return false;
    if (filtro === "contados" && i.quantidade_contada == null) return false;
    return true;
  }).sort((a, b) => (a.pecas?.localizacao ?? "").localeCompare(b.pecas?.localizacao ?? "") || (a.pecas?.nome ?? "").localeCompare(b.pecas?.nome ?? ""));

  // revisão: contados com divergência ou com movimento depois do snapshot
  const revisar = todos.filter((i) => i.quantidade_contada != null && (Number(i.divergencia) !== 0 || i.saldo_sistema_snapshot == null || (postMap.get(i.id)?.qtd_movimentos ?? 0) > 0));
  const dec = (i: InventarioItem): Decisao => decisoes[i.id] ?? { aprovado: i.aprovado, motivo: i.motivo_divergencia ?? "", modo: i.modo_ajuste ?? "" };
  const setDec = (i: InventarioItem, patch: Partial<Decisao>) => setDecisoes((d) => ({ ...d, [i.id]: { ...dec(i), ...patch } }));
  const valorDiv = (i: InventarioItem) => Number(i.divergencia ?? 0) * Number(i.valor_custo_snapshot ?? 0);
  const somaFalta = revisar.filter((i) => Number(i.divergencia) < 0).reduce((s, i) => s + valorDiv(i), 0);
  const somaSobra = revisar.filter((i) => Number(i.divergencia) > 0).reduce((s, i) => s + valorDiv(i), 0);
  const pendentesModo = revisar.filter((i) => dec(i).aprovado && (postMap.get(i.id)?.qtd_movimentos ?? 0) > 0 && !dec(i).modo);

  const salvarContagem = (item: InventarioItem) => {
    const v = rascunho[item.id];
    if (v === undefined || v === "") return;
    contar.mutate({ itemId: item.id, quantidade: Number(v) }, {
      onSuccess: () => setRascunho((r) => { const n = { ...r }; delete n[item.id]; return n; }),
    });
  };

  const exportar = () => {
    baixarCSV(`inventario_${(inv.data?.nome ?? id).replace(/\W+/g, "_")}.csv`, [
      ["Código", "Peça", "Localização", "Saldo sistema (snapshot)", "Contado", "Divergência", "Custo unit.", "Valor divergência", "Aprovado", "Modo", "Motivo", "Ajuste aplicado", "Recontagens"],
      ...todos.map((i) => [i.pecas?.codigo, i.pecas?.nome, i.pecas?.localizacao, i.saldo_sistema_snapshot ?? "não informado",
        i.quantidade_contada ?? "não contado", i.divergencia, i.valor_custo_snapshot, i.quantidade_contada == null ? null : valorDiv(i),
        i.aprovado ? "sim" : "não", i.modo_ajuste, i.motivo_divergencia, i.estoque_mov_id ? "sim" : "não", i.recontagens]),
    ]);
  };

  if (inv.isLoading || itens.isLoading) return <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>;
  if (inv.error || !inv.data) return <p className="text-destructive">{(inv.error as Error)?.message ?? "Inventário não encontrado."}</p>;

  return (
    <div className="space-y-4">
      <PageHeader
        title={inv.data.nome}
        breadcrumbs={[{ label: "Inventário", to: "/estoque/inventario" }, { label: inv.data.nome }]}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={exportar}><Download className="mr-1 size-4" /> CSV</Button>
            {gestor && !finalizado && inv.data.status !== "em_revisao" && (
              <Button variant="outline" size="sm" onClick={() => status.mutate("em_revisao")}>Enviar para revisão</Button>
            )}
            {gestor && !finalizado && (
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setConfirmar("cancelar")}>Cancelar</Button>
            )}
          </div>
        }
      />

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">
            {ESCOPO_LABEL[inv.data.escopo]}{inv.data.escopo_valor ? `: ${inv.data.escopo_valor}` : ""}
            {cega ? " · contagem cega" : ""} · saldo congelado em {new Date(inv.data.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
          </span>
          <Badge variant="outline">{STATUS_INVENTARIO_LABEL[inv.data.status]}</Badge>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Progress value={todos.length ? (contados / todos.length) * 100 : 0} className="h-2" />
          <span className="shrink-0 text-sm font-medium">{contados} de {todos.length} contados</span>
        </div>
      </div>

      <Tabs defaultValue={finalizado ? "revisao" : "contagem"}>
        <TabsList className="grid w-full grid-cols-2 sm:w-auto">
          <TabsTrigger value="contagem">Contagem</TabsTrigger>
          <TabsTrigger value="revisao" disabled={!gestor}>Revisão{gestor ? ` (${revisar.length})` : ""}</TabsTrigger>
        </TabsList>

        {/* ---------------------------------------------------------------- contagem */}
        <TabsContent value="contagem" className="space-y-3 pt-3">
          <PecaBuscaInput carregando={busca.isFetching} onBuscar={(t) => { setTermo(t); setLimite(POR_PAGINA); }} />
          <div className="flex flex-wrap gap-2">
            <Input value={local} onChange={(e) => { setLocal(e.target.value); setLimite(POR_PAGINA); }} placeholder="Localização (ex: 01.06)" className="h-9 w-44" />
            <Select value={filtro} onValueChange={(v) => { setFiltro(v as FiltroContagem); setLimite(POR_PAGINA); }}>
              <SelectTrigger className="h-9 w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="nao_contados">Não contados</SelectItem>
                <SelectItem value="contados">Contados</SelectItem>
                <SelectItem value="todos">Todos</SelectItem>
              </SelectContent>
            </Select>
            <span className="self-center text-xs text-muted-foreground">{visiveis.length} item(ns)</span>
          </div>

          <ul className="space-y-2">
            {visiveis.slice(0, limite).map((i) => {
              const contado = i.quantidade_contada != null;
              const valor = rascunho[i.id] ?? "";
              return (
                <li key={i.id} className={`rounded-xl border p-3 ${contado ? "border-success-strong/30 bg-success-strong/5" : "border-border bg-card"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-snug">{i.pecas?.nome}</p>
                      <p className="text-xs text-muted-foreground">
                        {i.pecas?.codigo} · {i.pecas?.localizacao ?? "sem localização"}
                        {!cega && <> · sistema: <strong>{i.saldo_sistema_snapshot ?? "não informado"}</strong></>}
                      </p>
                    </div>
                    {contado && (
                      <Badge className="shrink-0 bg-success-strong/20 text-success-soft">contado: {Number(i.quantidade_contada)}</Badge>
                    )}
                  </div>
                  {!finalizado && (
                    <div className="mt-2 flex gap-2">
                      <NumericInput
                        inputMode="numeric" min={0} step={1} className="h-11 text-base"
                        placeholder={contado ? "Corrigir contagem" : "Quantidade contada"}
                        value={valor}
                        onChange={(e) => setRascunho((r) => ({ ...r, [i.id]: e.target.value.replace(/^0+(?=\d)/, "") }))}
                        onKeyDown={(e) => { if (e.key === "Enter") salvarContagem(i); }}
                      />
                      <Button className="h-11 shrink-0" disabled={valor === "" || contar.isPending} onClick={() => salvarContagem(i)} aria-label="Salvar contagem">
                        <Check className="size-4" />
                      </Button>
                      {contado && (
                        <Button variant="ghost" className="h-11 shrink-0" title="Desfazer contagem" aria-label="Desfazer contagem"
                          onClick={() => contar.mutate({ itemId: i.id, quantidade: null })}>
                          <Undo2 className="size-4" />
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {visiveis.length > limite && (
            <Button variant="outline" className="w-full" onClick={() => setLimite((l) => l + POR_PAGINA)}>Mostrar mais ({visiveis.length - limite})</Button>
          )}
          {!visiveis.length && <p className="py-6 text-center text-sm text-muted-foreground">Nenhum item neste filtro.</p>}
        </TabsContent>

        {/* ---------------------------------------------------------------- revisão */}
        <TabsContent value="revisao" className="space-y-3 pt-3">
          <div className="grid gap-2 sm:grid-cols-4">
            <Resumo titulo="Contados" valor={`${contados} / ${todos.length}`} />
            <Resumo titulo="Para revisar" valor={String(revisar.length)} />
            <Resumo titulo="Falta (a custo)" valor={formatCurrency(somaFalta)} cor="text-danger" />
            <Resumo titulo="Sobra (a custo)" valor={formatCurrency(somaSobra)} cor="text-success" />
          </div>
          <p className="text-xs text-muted-foreground">
            Não contados ({todos.length - contados}) ficam como estão — não são zerados.
            Em peças com movimento depois do início, escolha: <strong>diferença</strong> (aplica contado − sistema sobre o saldo atual) ou <strong>contado</strong> (saldo = contado).
          </p>

          <ul className="space-y-2">
            {revisar.map((i) => {
              const d = dec(i);
              const post = postMap.get(i.id);
              const div = Number(i.divergencia ?? 0);
              return (
                <li key={i.id} className="space-y-2 rounded-xl border border-border bg-card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{i.pecas?.nome}</p>
                      <p className="text-xs text-muted-foreground">{i.pecas?.codigo} · {i.pecas?.localizacao ?? "—"}{i.recontagens ? ` · ${i.recontagens} recontagem(ns)` : ""}</p>
                    </div>
                    <div className="shrink-0 text-right text-sm">
                      <p>{i.saldo_sistema_snapshot ?? "não inf."} → <strong>{Number(i.quantidade_contada)}</strong></p>
                      <p className={div < 0 ? "text-danger" : div > 0 ? "text-success" : "text-muted-foreground"}>
                        {div > 0 ? `+${div}` : div} · {formatCurrency(valorDiv(i))}
                      </p>
                    </div>
                  </div>
                  {post && post.qtd_movimentos > 0 && (
                    <p className="rounded bg-warning-strong/10 px-2 py-1 text-xs text-warning-soft">
                      {post.qtd_movimentos} movimento(s) depois do início (soma {Number(post.soma_delta) > 0 ? "+" : ""}{Number(post.soma_delta)}); saldo atual {post.saldo_atual ?? "não informado"}.
                    </p>
                  )}
                  {finalizado ? (
                    <p className="text-xs text-muted-foreground">
                      {i.estoque_mov_id ? `Ajuste aplicado (${i.modo_ajuste})` : i.aprovado ? "Aprovado sem ajuste" : "Não aprovado — sem ajuste"}
                      {i.motivo_divergencia ? ` · ${i.motivo_divergencia}` : ""}
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox checked={d.aprovado} onCheckedChange={(v) => setDec(i, { aprovado: v === true })} /> Aprovar
                      </label>
                      {post && post.qtd_movimentos > 0 && (
                        <Select value={d.modo} onValueChange={(v) => setDec(i, { modo: v as Decisao["modo"] })}>
                          <SelectTrigger className="h-8 w-36"><SelectValue placeholder="Modo *" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="diferenca">Diferença</SelectItem>
                            <SelectItem value="contado">Contado</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      <Input className="h-8 min-w-[10rem] flex-1" placeholder="Motivo (opcional)" value={d.motivo} onChange={(e) => setDec(i, { motivo: e.target.value })} />
                      <Button variant="ghost" size="sm" onClick={() => recontar.mutate(i.id)}><RotateCcw className="mr-1 size-3" /> Recontar</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {!revisar.length && <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma divergência entre os itens contados.</p>}

          {gestor && !finalizado && (
            <div className="sticky bottom-2 flex flex-wrap gap-2 rounded-xl border border-border bg-background/95 p-3 backdrop-blur">
              <Button variant="outline" onClick={() => setDecisoes(Object.fromEntries(revisar.map((i) => [i.id, { ...dec(i), aprovado: true }])))}>
                Aprovar todos
              </Button>
              <Button className="flex-1" disabled={finalizar.isPending || pendentesModo.length > 0 || contados === 0} onClick={() => setConfirmar("finalizar")}>
                {finalizar.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                Aprovar e finalizar{pendentesModo.length ? ` (escolha o modo de ${pendentesModo.length})` : ""}
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={confirmar === "finalizar"}
        onOpenChange={(o) => !o && setConfirmar(null)}
        title="Aprovar e finalizar inventário"
        description={`${revisar.filter((i) => dec(i).aprovado).length} ajuste(s) aprovado(s) serão aplicados no estoque (kardex tipo inventário). ${todos.length - contados} item(ns) não contado(s) ficam como estão. Depois de finalizado o inventário não pode ser alterado.`}
        confirmLabel="Finalizar"
        onConfirm={() => finalizar.mutate(
          revisar.map((i) => ({ item_id: i.id, aprovado: dec(i).aprovado, motivo: dec(i).motivo || undefined, modo: dec(i).modo || null })),
          { onSettled: () => setConfirmar(null) },
        )}
      />
      <ConfirmDialog
        open={confirmar === "cancelar"}
        onOpenChange={(o) => !o && setConfirmar(null)}
        title="Cancelar inventário"
        description="Nenhum ajuste será aplicado. As contagens ficam registradas, mas o inventário não poderá mais ser alterado."
        confirmLabel="Cancelar inventário"
        destructive
        onConfirm={() => status.mutate("cancelado", { onSettled: () => setConfirmar(null) })}
      />
    </div>
  );
}

function Resumo({ titulo, valor, cor }: { titulo: string; valor: string; cor?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`text-lg font-semibold ${cor ?? ""}`}>{valor}</p>
    </div>
  );
}
