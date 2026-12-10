import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Boxes, Download, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";
import { Skeleton } from "@/components/ui/skeleton";
import { PecaBuscaInput, Destaque } from "@/components/pecas/PecaBuscaInput";
import { useBuscaPecas } from "@/hooks/useBuscaPecas";
import { MSG_BUSCA_VAZIA } from "@/lib/buscaPecas";
import { formatCurrency } from "@/lib/format";
import { NumericInput } from "@/components/layout/NumericInput";
import type { Peca } from "@/types/database";
import { EstoquePecaDialog, type PecaEstoqueResumo } from "@/components/pecas/EstoquePecaDialog";

export const Route = createFileRoute("/_app/catalogo/pecas")({
  head: () => ({
    meta: [
      { title: "Estoque de peças | OficinaCalc Pro" },
      { name: "description", content: "Controle de estoque de peças da oficina." },
      { property: "og:title", content: "Estoque de peças | OficinaCalc Pro" },
      { property: "og:description", content: "Controle de estoque de peças da oficina." },
    ],
  }),
  component: PecasPage,
});

const PAGE_SIZE = 20;
type Values = Partial<Peca>;
type FilterTab = "todas" | "ativas" | "zeradas";

function PecasPage() {
  const queryClient = useQueryClient();
  // FEAT-BUSCA-001: busca da planilha (até 5 palavras, todos os campos) via RPC buscar_pecas
  const [term, setTerm] = useState("");
  const [filtro, setFiltro] = useState<FilterTab>("ativas");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Values | null>(null);
  const [target, setTarget] = useState<Peca | null>(null);
  const [saving, setSaving] = useState(false);
  // FEAT-EST-003: ajustar estoque / histórico (kardex)
  const [estoquePeca, setEstoquePeca] = useState<PecaEstoqueResumo | null>(null);
  const [estoqueAba, setEstoqueAba] = useState<"ajustar" | "historico">("ajustar");

  const query = useBuscaPecas({ termo: term, filtro, pagina: page, tamanho: PAGE_SIZE });
  const invalidarPecas = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["pecas"] }),
    queryClient.invalidateQueries({ queryKey: ["busca-pecas"] }),
  ]);

  const salvar = async () => {
    if (!editing) return;
    if (!editing.nome?.trim()) { toast.error("Informe o nome da peça."); return; }
    if (!editing.codigo?.trim()) { toast.error("Informe o código da peça."); return; }
    setSaving(true);
    try {
      const payload = {
        codigo: editing.codigo.trim(),
        nome: editing.nome.trim(),
        // campo vazio continua vazio (não vira 0) — peças importadas podem não ter estoque/custo informado
        valor_custo: editing.valor_custo == null ? null : Number(editing.valor_custo),
        valor_venda: Number(editing.valor_venda ?? 0),
        // FEAT-EST-003: saldo só no cadastro (vira "saldo inicial" no kardex); depois, só por Ajustar estoque
        ...(editing.id ? {} : { quantidade_estoque: editing.quantidade_estoque == null ? null : Number(editing.quantidade_estoque) }),
        quantidade_minima: editing.quantidade_minima == null ? null : Number(editing.quantidade_minima),
        fornecedor: editing.fornecedor ?? null,
        codigo_barras: editing.codigo_barras ?? null,
        referencia_fabricante: editing.referencia_fabricante ?? null,
        ncm: editing.ncm ?? null,
        // FEAT-BUSCA-001: campos que entram na busca
        aplicacoes: editing.aplicacoes ?? null,
        codigo_similaridade: editing.codigo_similaridade ?? null,
        codigo_importacao: editing.codigo_importacao ?? null,
        localizacao: editing.localizacao ?? null,
        ativo: editing.ativo ?? true,
      } as never;

      if (editing.id) {
        const { error } = await supabase.from("pecas").update(payload).eq("id", editing.id);
        if (error) throw new Error(error.message);
        toast.success("Peça atualizada.");
      } else {
        const { error } = await supabase.from("pecas").insert(payload);
        if (error) {
          if (error.message.includes("23505") || error.message.includes("unique")) {
            throw new Error(`Código "${editing.codigo}" já existe. Use outro código.`);
          }
          throw new Error(error.message);
        }
        toast.success("Peça cadastrada.");
      }
      setEditing(null);
      await invalidarPecas();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar peça.");
    } finally {
      setSaving(false);
    }
  };

  const inativar = useMutation({
    mutationFn: async (peca: Peca) => {
      const { error } = await supabase.from("pecas").update({ ativo: false } as never).eq("id", peca.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Peça inativada.");
      setTarget(null);
      await invalidarPecas();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function exportarCSV() {
    const rows = query.data?.rows ?? [];
    if (!rows.length) return;
    const lines = [
      "Código;Nome;Fornecedor;Qtd Estoque;Qtd Mínima;Valor Custo;Valor Venda;Cód Barras;Ref Fabricante;NCM",
      ...rows.map((p) => [
        p.codigo, p.nome, p.fornecedor ?? "",
        p.quantidade_estoque, p.quantidade_minima,
        p.valor_custo?.toFixed(2), p.valor_venda?.toFixed(2),
        p.codigo_barras ?? "", p.referencia_fabricante ?? "", p.ncm ?? "",
      ].join(";")),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "estoque_pecas.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  const totalPages = Math.max(1, Math.ceil((query.data?.count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Estoque de peças"
        description="Controle de peças e materiais da oficina."
        breadcrumbs={[{ label: "Início", to: "/dashboard" }, { label: "Peças" }]}
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={exportarCSV} disabled={!query.data?.rows.length}>
              <Download className="mr-2 size-4" /> CSV
            </Button>
            <Button onClick={() => setEditing({ quantidade_estoque: 0, quantidade_minima: 0, ativo: true })}>
              <Plus className="mr-2 size-4" /> Nova peça
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PecaBuscaInput
          className="max-w-xl flex-1"
          carregando={query.isFetching}
          onBuscar={(t) => { setTerm(t); setPage(0); }}
        />
        <Tabs value={filtro} onValueChange={(v) => { setFiltro(v as FilterTab); setPage(0); }}>
          <TabsList>
            <TabsTrigger value="todas">Todas</TabsTrigger>
            <TabsTrigger value="ativas">Ativas</TabsTrigger>
            <TabsTrigger value="zeradas">Zeradas</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table className="min-w-[1100px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Código</TableHead>
              <TableHead className="min-w-[280px]">Produto / aplicação</TableHead>
              <TableHead className="text-right">Estoque</TableHead>
              <TableHead className="text-right">Venda</TableHead>
              <TableHead className="text-right">Custo</TableHead>
              <TableHead>Referências</TableHead>
              <TableHead>Localização</TableHead>
              <TableHead className="min-w-[160px]">Similaridade</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isLoading && Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={`sk-${i}`}>
                <TableCell colSpan={10}><Skeleton className="h-6 w-full" /></TableCell>
              </TableRow>
            ))}
            {query.error && (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-destructive">{(query.error as Error).message}</TableCell>
              </TableRow>
            )}
            {!query.isLoading && !query.error && (query.data?.rows.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                  {term.trim() ? MSG_BUSCA_VAZIA : "Nenhuma peça encontrada."}
                </TableCell>
              </TableRow>
            )}
            {query.data?.rows.map((peca) => {
              const qtd = peca.quantidade_estoque ?? 0;
              const estoqueBaixo = qtd > 0 && qtd <= (peca.quantidade_minima ?? 0);
              const semEstoque = qtd <= 0;
              const refs = [peca.referencia_fabricante, peca.codigo_importacao].filter(Boolean).join(" · ");
              const aplicacaoDiferente = peca.aplicacoes && peca.aplicacoes.trim() !== peca.nome.trim();
              return (
                <TableRow key={peca.id} className={peca.ativo === false ? "opacity-60" : ""}>
                  <TableCell className="font-mono text-xs"><Destaque texto={peca.codigo} termo={term} /></TableCell>
                  <TableCell>
                    <p className="font-medium"><Destaque texto={peca.nome} termo={term} /></p>
                    {aplicacaoDiferente && (
                      <p className="mt-0.5 text-xs text-muted-foreground"><Destaque texto={peca.aplicacoes} termo={term} /></p>
                    )}
                    {peca.fornecedor && <p className="text-[11px] text-muted-foreground">{peca.fornecedor}</p>}
                    {/* celular: estoque e preço visíveis sem rolar a tabela */}
                    <p className="mt-1 text-xs sm:hidden">
                      <button type="button" onClick={() => { setEstoqueAba("ajustar"); setEstoquePeca(peca); }}
                        className={`underline underline-offset-2 ${semEstoque ? "text-red-400" : "text-leve"}`}>
                        {peca.quantidade_estoque == null ? "Estoque não informado" : semEstoque ? "Sem estoque" : `${qtd} em estoque`}
                      </button>
                      {" · "}{formatCurrency(peca.valor_venda ?? 0)}
                      {peca.localizacao ? <span className="text-muted-foreground"> · {peca.localizacao}</span> : null}
                    </p>
                  </TableCell>
                  <TableCell className="text-right">
                    <button type="button" title="Estoque: ajustar / histórico"
                      onClick={() => { setEstoqueAba("historico"); setEstoquePeca(peca); }}
                      className={`underline-offset-2 hover:underline ${semEstoque ? "font-semibold text-red-400" : estoqueBaixo ? "font-semibold text-amber-400" : ""}`}>
                      {peca.quantidade_estoque ?? "—"}
                    </button>
                  </TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(peca.valor_venda ?? 0)}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{peca.valor_custo != null ? formatCurrency(peca.valor_custo) : "—"}</TableCell>
                  <TableCell className="font-mono text-xs">{refs ? <Destaque texto={refs} termo={term} /> : "—"}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{peca.localizacao ?? "—"}</TableCell>
                  <TableCell className="text-xs">{peca.codigo_similaridade ? <Destaque texto={peca.codigo_similaridade} termo={term} /> : "—"}</TableCell>
                  <TableCell>
                    {peca.ativo === false ? (
                      <Badge variant="secondary" className="text-xs">Inativo</Badge>
                    ) : semEstoque ? (
                      <Badge variant="destructive" className="text-xs">Sem estoque</Badge>
                    ) : estoqueBaixo ? (
                      <Badge className="bg-amber-500 text-white text-xs">Estoque baixo</Badge>
                    ) : (
                      <Badge className="bg-emerald-500 text-white text-xs">OK</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="icon" onClick={() => { setEstoqueAba("ajustar"); setEstoquePeca(peca); }} aria-label="Ajustar estoque" title="Ajustar estoque / histórico">
                      <Boxes className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setEditing(peca as unknown as Peca)} aria-label="Editar">
                      <Pencil className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setTarget(peca as unknown as Peca)} aria-label="Inativar">
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{query.data?.count ?? 0} {(query.data?.count ?? 0) === 1 ? "peça" : "peças"}</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
          <span>{page + 1} / {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
        </div>
      </div>

      {/* Modal editar/criar */}
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar peça" : "Nova peça"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Código *</Label>
              <Input value={editing?.codigo ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, codigo: e.target.value }))}
                placeholder="Ex: FLT-001" />
            </div>
            <div className="space-y-2 sm:col-span-1">
              <Label>Nome *</Label>
              <Input value={editing?.nome ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, nome: e.target.value }))}
                placeholder="Nome da peça" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Fornecedor</Label>
              <Input value={editing?.fornecedor ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, fornecedor: e.target.value || null }))} />
            </div>
            <div className="space-y-2">
              <Label>Valor de custo (R$)</Label>
              <NumericInput min={0} step={0.01} value={editing?.valor_custo ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, valor_custo: e.target.value === "" ? null : Number(e.target.value) }))} />
            </div>
            <div className="space-y-2">
              <Label>Valor de venda (R$)</Label>
              <NumericInput min={0} step={0.01} value={editing?.valor_venda ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, valor_venda: Number(e.target.value) || 0 }))} />
            </div>
            <div className="space-y-2">
              <Label>Qtd. em estoque</Label>
              <NumericInput min={0} value={editing?.quantidade_estoque ?? ""} disabled={Boolean(editing?.id)}
                onChange={(e) => setEditing((p) => ({ ...p, quantidade_estoque: e.target.value === "" ? null : Number(e.target.value) }))} />
              {editing?.id && <p className="text-xs text-muted-foreground">Para mudar o saldo use "Ajustar estoque" (fica no histórico).</p>}
            </div>
            <div className="space-y-2">
              <Label>Qtd. mínima (alerta)</Label>
              <NumericInput min={0} value={editing?.quantidade_minima ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, quantidade_minima: e.target.value === "" ? null : Number(e.target.value) }))} />
            </div>
            {/* Campos extras — FEAT-PECA-001 */}
            <div className="space-y-2">
              <Label>Cód. de barras</Label>
              <Input value={editing?.codigo_barras ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, codigo_barras: e.target.value || null }))} />
            </div>
            <div className="space-y-2">
              <Label>Ref. fabricante</Label>
              <Input value={editing?.referencia_fabricante ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, referencia_fabricante: e.target.value || null }))} />
            </div>
            <div className="space-y-2">
              <Label>NCM</Label>
              <Input value={editing?.ncm ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, ncm: e.target.value || null }))} />
            </div>
            <div className="space-y-2">
              <Label>Cód. importação (ref. 2)</Label>
              <Input value={editing?.codigo_importacao ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, codigo_importacao: e.target.value || null }))} />
            </div>
            <div className="space-y-2">
              <Label>Localização</Label>
              <Input value={editing?.localizacao ?? ""} placeholder="Ex: 00.10.00.04.04"
                onChange={(e) => setEditing((p) => ({ ...p, localizacao: e.target.value || null }))} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Aplicação (veículos/motores)</Label>
              <Textarea rows={2} value={editing?.aplicacoes ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, aplicacoes: e.target.value || null }))} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Similaridade (códigos equivalentes)</Label>
              <Textarea rows={2} value={editing?.codigo_similaridade ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, codigo_similaridade: e.target.value || null }))} />
              <p className="text-xs text-muted-foreground">Esses campos entram na busca inteligente de peças.</p>
            </div>
            <div className="flex items-center gap-3 rounded-lg border border-border p-3">
              <Switch checked={editing?.ativo ?? true}
                onCheckedChange={(v) => setEditing((p) => ({ ...p, ativo: v }))} />
              <Label>Peça ativa no estoque</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={() => void salvar()} disabled={saving}>
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EstoquePecaDialog peca={estoquePeca} aba={estoqueAba} onOpenChange={(o) => !o && setEstoquePeca(null)} />

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => !open && setTarget(null)}
        title="Inativar peça"
        description={`A peça "${target?.nome ?? ""}" será inativada.`}
        confirmLabel="Inativar"
        destructive
        onConfirm={() => target && inativar.mutate(target)}
      />
    </div>
  );
}
