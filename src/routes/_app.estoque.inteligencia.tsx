// FEAT-EST-005 — inteligência de ruptura e estoque parado.
// Regras e números vêm do banco (estoque_classificacao). Janelas editáveis e salvas em config_oficina.
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Boxes, Download, History, Loader2, Save, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { BotaoMarketplace } from "@/components/layout/BotaoMarketplace";
import { NumericInput } from "@/components/layout/NumericInput";
import { EstoquePecaDialog, type PecaEstoqueResumo } from "@/components/pecas/EstoquePecaDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useIncluirNaSugestao } from "@/hooks/useCompras";
import { baixarCSV } from "@/hooks/useInventario";
import {
  BUCKET_LABEL, todasLinhasBucket, useLinhasBucket, useParadoPorGrupo, useResumoEstoque,
  type BucketEstoque, type Janelas, type LinhaClassificacao,
} from "@/hooks/useEstoqueInteligencia";
import { formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/_app/estoque/inteligencia")({
  head: () => ({ meta: [{ title: "Ruptura e estoque parado | OficinaCalc Pro" }] }),
  component: InteligenciaPage,
});

type Aba = BucketEstoque | "por_categoria" | "por_marca";
const ABAS: Aba[] = ["ruptura_demanda", "parado", "parado_sem_registro", "zerada_sem_demanda", "nao_informado", "por_categoria", "por_marca"];
const ABA_LABEL: Record<Aba, string> = {
  ...BUCKET_LABEL, por_categoria: "Parado por grupo", por_marca: "Parado por marca",
} as Record<Aba, string>;
const fmtData = (d: string | null) => (d ? d.split("-").reverse().join("/") : "—");

function InteligenciaPage() {
  const { config, update } = useConfigOficina();
  const [janelas, setJanelas] = useState<Janelas>({ diasParado: 180, diasVenda: 90 });
  const [form, setForm] = useState({ diasParado: "180", diasVenda: "90" });
  const [aba, setAba] = useState<Aba>("ruptura_demanda");
  const [termo, setTermo] = useState("");
  const [limite, setLimite] = useState(50);
  const [estoquePeca, setEstoquePeca] = useState<PecaEstoqueResumo | null>(null);
  const [estoqueAba, setEstoqueAba] = useState<"ajustar" | "historico">("ajustar");
  const [exportando, setExportando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!config) return;
    const j = { diasParado: config.estoque_dias_parado ?? 180, diasVenda: config.estoque_dias_venda_recente ?? 90 };
    setJanelas(j);
    setForm({ diasParado: String(j.diasParado), diasVenda: String(j.diasVenda) });
  }, [config?.estoque_dias_parado, config?.estoque_dias_venda_recente]); // eslint-disable-line react-hooks/exhaustive-deps

  const incluir = useIncluirNaSugestao();
  const resumo = useResumoEstoque(janelas);
  const bucket = (aba === "por_categoria" || aba === "por_marca") ? null : aba;
  const linhas = useLinhasBucket(janelas, bucket ?? "parado", termo, limite);
  const grupo = useParadoPorGrupo(janelas, aba === "por_marca" ? "marca" : "categoria");
  const r = resumo.data;
  const n = (b: BucketEstoque) => r?.[b]?.itens ?? 0;
  const cap = (b: BucketEstoque) => r?.[b]?.capital ?? 0;

  const aplicar = () => {
    const dp = Number(form.diasParado), dv = Number(form.diasVenda);
    if (!(dp >= 1 && dv >= 1)) { toast.error("Informe janelas válidas (dias ≥ 1)."); return; }
    setJanelas({ diasParado: dp, diasVenda: dv });
  };
  const salvarPadrao = async () => {
    setSalvando(true);
    try {
      await update({ estoque_dias_parado: Number(form.diasParado), estoque_dias_venda_recente: Number(form.diasVenda) });
      aplicar();
      toast.success("Janelas salvas como padrão da oficina.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao salvar."); }
    finally { setSalvando(false); }
  };

  const exportar = async () => {
    setExportando(true);
    try {
      if (!bucket) {
        baixarCSV(`estoque_parado_${aba === "por_marca" ? "marca" : "categoria"}.csv`, [
          [aba === "por_marca" ? "Marca" : "Grupo", "Itens", "Capital a custo", "Sem registro de venda"],
          ...(grupo.data ?? []).map((g) => [g.grupo, Number(g.itens), Number(g.capital), Number(g.sem_registro)]),
        ]);
        return;
      }
      const rows = await todasLinhasBucket(janelas, bucket, termo);
      baixarCSV(`estoque_${bucket}.csv`, [
        ["Classificação", "Código", "Peça", "Grupo", "Marca", "Localização", "Saldo", "Mínimo", "Custo", "Venda", "Capital a custo", "Última venda", "Dias sem venda", "Última compra"],
        ...rows.map((l) => [BUCKET_LABEL[l.bucket], l.codigo, l.nome, l.categoria, l.marca, l.localizacao,
          l.quantidade_estoque ?? "não informado", l.quantidade_minima, l.valor_custo, l.valor_venda, Number(l.capital),
          fmtData(l.data_ultima_venda), l.dias_sem_venda, fmtData(l.data_ultima_compra)]),
      ]);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao exportar."); }
    finally { setExportando(false); }
  };

  const abrir = (l: LinhaClassificacao, a: "ajustar" | "historico") => {
    setEstoqueAba(a);
    setEstoquePeca({ id: l.id, codigo: l.codigo, nome: l.nome, quantidade_estoque: l.quantidade_estoque, valor_custo: l.valor_custo, data_ultima_venda: l.data_ultima_venda, data_ultima_compra: l.data_ultima_compra });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ruptura e estoque parado"
        description="Onde falta peça que vende e onde há dinheiro parado — calculado no banco com as datas de última venda/compra."
        breadcrumbs={[{ label: "Estoque" }, { label: "Ruptura e parado" }]}
        action={<div className="flex flex-wrap gap-2"><BotaoMarketplace /><Button variant="outline" onClick={() => void exportar()} disabled={exportando}>
          {exportando ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Download className="mr-2 size-4" />} CSV
        </Button></div>}
      />

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4">
        <div className="space-y-1">
          <Label className="text-xs">Parado: sem venda há mais de (dias)</Label>
          <NumericInput aria-label="Parado: sem venda há mais de (dias)" min={1} className="h-9 w-32" value={form.diasParado} onChange={(e) => setForm((f) => ({ ...f, diasParado: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Venda recente: últimos (dias)</Label>
          <NumericInput aria-label="Venda recente: últimos (dias)" min={1} className="h-9 w-32" value={form.diasVenda} onChange={(e) => setForm((f) => ({ ...f, diasVenda: e.target.value }))} />
        </div>
        <Button variant="outline" size="sm" onClick={aplicar}>Aplicar</Button>
        <Button variant="ghost" size="sm" onClick={() => void salvarPadrao()} disabled={salvando}>
          <Save className="mr-1 size-4" /> Salvar como padrão
        </Button>
        <p className="w-full text-xs text-muted-foreground">
          Datas da última venda/compra vieram da planilha oficial (até 17/10/2026) e passam a ser atualizadas pelas OS e entradas de nota.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card titulo="Ruptura com demanda" valor={String(n("ruptura_demanda"))} sub={`zerada com venda nos últimos ${janelas.diasVenda} dias`} cor="text-danger" onClick={() => setAba("ruptura_demanda")} />
        <Card titulo="Estoque parado" valor={formatCurrency(cap("parado"))} sub={`${n("parado")} itens sem venda há +${janelas.diasParado} dias`} cor="text-warning" onClick={() => setAba("parado")} />
        <Card titulo="Nunca vendida / sem registro" valor={formatCurrency(cap("parado_sem_registro"))} sub={`${n("parado_sem_registro")} itens com saldo e sem data de venda`} cor="text-warning-soft" onClick={() => setAba("parado_sem_registro")} />
        <Card titulo="Capital parado total" valor={formatCurrency(cap("parado") + cap("parado_sem_registro"))} sub={`${n("parado") + n("parado_sem_registro")} itens`} />
        <Card titulo="Estoque não informado" valor={String(n("nao_informado"))} sub={`não é ruptura · zeradas sem demanda: ${n("zerada_sem_demanda")}`} onClick={() => setAba("nao_informado")} />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={aba} onValueChange={(v) => { setAba(v as Aba); setLimite(50); }}>
          <TabsList className="h-auto flex-wrap justify-start">
            {ABAS.map((a) => <TabsTrigger aria-controls={undefined} key={a} value={a} className="text-xs">{ABA_LABEL[a]}</TabsTrigger>)}
          </TabsList>
        </Tabs>
        {bucket && <Input className="h-9 lg:w-72" placeholder="Filtrar código, nome, grupo, marca" value={termo} onChange={(e) => { setTermo(e.target.value); setLimite(50); }} />}
      </div>

      {!bucket ? (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent">
              <TableHead>{aba === "por_marca" ? "Marca" : "Grupo"}</TableHead>
              <TableHead className="text-right">Itens</TableHead><TableHead className="text-right">Sem registro</TableHead>
              <TableHead className="text-right">Capital a custo</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {grupo.isLoading && <TableRow><TableCell colSpan={4}><Skeleton className="h-6 w-full" /></TableCell></TableRow>}
              {(grupo.data ?? []).slice(0, limite).map((g) => (
                <TableRow key={g.grupo}>
                  <TableCell>{g.grupo}</TableCell>
                  <TableCell className="text-right">{Number(g.itens)}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{Number(g.sem_registro)}</TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(Number(g.capital))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {(grupo.data?.length ?? 0) > limite && <Button variant="ghost" className="w-full" onClick={() => setLimite((l) => l + 50)}>Mostrar mais</Button>}
        </div>
      ) : (
        <>
          <ul className="space-y-2 md:hidden">
            {(linhas.data ?? []).map((l) => <LinhaCard key={l.id} l={l} onAbrir={abrir} onIncluir={(id) => incluir.mutate(id)} />)}
          </ul>
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-card md:block">
            <Table>
              <TableHeader><TableRow className="hover:bg-transparent">
                <TableHead>Código</TableHead><TableHead className="min-w-[260px]">Peça</TableHead><TableHead>Marca</TableHead>
                <TableHead className="text-right">Saldo</TableHead><TableHead className="text-right">Custo</TableHead><TableHead className="text-right">Venda</TableHead>
                <TableHead className="text-right">Capital</TableHead><TableHead>Últ. venda</TableHead><TableHead className="text-right">Dias s/ venda</TableHead>
                <TableHead>Últ. compra</TableHead><TableHead className="text-right">Ações</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {linhas.isLoading && <TableRow><TableCell colSpan={11}><Skeleton className="h-6 w-full" /></TableCell></TableRow>}
                {linhas.error && <TableRow><TableCell colSpan={11} className="text-destructive">{(linhas.error as Error).message}</TableCell></TableRow>}
                {(linhas.data ?? []).map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-mono text-xs">{l.codigo}</TableCell>
                    <TableCell><p className="font-medium">{l.nome}</p><p className="text-xs text-muted-foreground">{l.categoria}{l.localizacao ? ` · ${l.localizacao}` : ""}</p></TableCell>
                    <TableCell className="text-xs">{l.marca ?? "—"}</TableCell>
                    <TableCell className="text-right">{l.quantidade_estoque ?? "—"}{l.abaixo_minimo ? <span className="text-xs text-warning"> (mín {l.quantidade_minima})</span> : null}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{l.valor_custo != null ? formatCurrency(l.valor_custo) : "—"}</TableCell>
                    <TableCell className="text-right">{l.valor_venda != null ? formatCurrency(l.valor_venda) : "—"}</TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(Number(l.capital))}</TableCell>
                    <TableCell className="text-xs">{l.data_ultima_venda ? fmtData(l.data_ultima_venda) : <span className="text-muted-foreground">sem registro</span>}</TableCell>
                    <TableCell className="text-right text-xs">{l.dias_sem_venda ?? "—"}</TableCell>
                    <TableCell className="text-xs">{fmtData(l.data_ultima_compra)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <Button variant="ghost" size="icon" title="Ajustar estoque" aria-label="Ajustar estoque" onClick={() => abrir(l, "ajustar")}><Boxes className="size-4" /></Button>
                      <Button variant="ghost" size="icon" title="Ver histórico" aria-label="Ver histórico" onClick={() => abrir(l, "historico")}><History className="size-4" /></Button>
                      <Button variant="ghost" size="icon" title="Incluir na sugestão de compra" aria-label="Incluir na sugestão de compra" disabled={incluir.isPending} onClick={() => incluir.mutate(l.id)}><ShoppingCart className="size-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {!linhas.isLoading && !(linhas.data?.length) && <p className="py-6 text-center text-sm text-muted-foreground">Nenhum item nesta classificação.</p>}
          {(linhas.data?.length ?? 0) >= limite && (
            <Button variant="outline" className="w-full" onClick={() => setLimite((x) => x + 50)}>Mostrar mais</Button>
          )}
        </>
      )}

      <EstoquePecaDialog peca={estoquePeca} aba={estoqueAba} onOpenChange={(o) => !o && setEstoquePeca(null)} />
    </div>
  );
}

function Card({ titulo, valor, sub, cor, onClick }: { titulo: string; valor: string; sub: string; cor?: string; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className="rounded-xl border border-border bg-card p-3 text-left enabled:hover:bg-accent/40">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`text-lg font-semibold ${cor ?? ""}`}>{valor}</p>
      <p className="text-[11px] text-muted-foreground">{sub}</p>
    </button>
  );
}

function LinhaCard({ l, onAbrir, onIncluir }: { l: LinhaClassificacao; onAbrir: (l: LinhaClassificacao, a: "ajustar" | "historico") => void; onIncluir: (id: string) => void }) {
  return (
    <li className="rounded-xl border border-border bg-card p-3">
      <p className="text-sm font-medium leading-snug">{l.nome}</p>
      <p className="text-xs text-muted-foreground">{l.codigo} · {l.marca ?? "—"} · {l.localizacao ?? "—"}</p>
      <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
        <span>Saldo <strong>{l.quantidade_estoque ?? "—"}</strong></span>
        <span>Capital <strong>{formatCurrency(Number(l.capital))}</strong></span>
        <span>Venda {l.valor_venda != null ? formatCurrency(l.valor_venda) : "—"}</span>
        <span className="col-span-2">Últ. venda {l.data_ultima_venda ? `${fmtData(l.data_ultima_venda)} (${l.dias_sem_venda} d)` : "sem registro"}</span>
        <span>Compra {fmtData(l.data_ultima_compra)}</span>
      </div>
      <div className="mt-2 flex gap-2">
        <Button variant="outline" size="sm" onClick={() => onAbrir(l, "ajustar")}><Boxes className="mr-1 size-3" /> Ajustar</Button>
        <Button variant="ghost" size="sm" onClick={() => onAbrir(l, "historico")}><History className="mr-1 size-3" /> Histórico</Button>
        <Button variant="ghost" size="sm" onClick={() => onIncluir(l.id)}><ShoppingCart className="mr-1 size-3" /> Comprar</Button>
      </div>
    </li>
  );
}
