import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";
import { searchMulti } from "@/lib/search"; // FIX BUG-BUSCA-001
import { formatCurrency } from "@/lib/format";
import type { Peca } from "@/types/database";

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
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [filtro, setFiltro] = useState<FilterTab>("todas");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Values | null>(null);
  const [target, setTarget] = useState<Peca | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => { setTerm(search); setPage(0); }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const query = useQuery({
    queryKey: ["pecas", term, filtro, page],
    queryFn: async () => {
      let request = supabase
        .from("pecas")
        .select("*", { count: "exact" })
        .order("nome");

      if (filtro === "ativas") request = request.eq("ativo", true);
      if (filtro === "zeradas") request = request.eq("ativo", true).lte("quantidade_estoque", 0);

      if (term.trim()) {
        // FIX BUG-BUSCA-001: busca com e sem acento
        request = request.or(searchMulti(["nome", "codigo"], term));
      }

      const { data, error, count } = await request.range(
        page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1,
      );
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as Peca[], count: count ?? 0 };
    },
  });

  const salvar = async () => {
    if (!editing) return;
    if (!editing.nome?.trim()) { toast.error("Informe o nome da peça."); return; }
    if (!editing.codigo?.trim()) { toast.error("Informe o código da peça."); return; }
    setSaving(true);
    try {
      const payload = {
        codigo: editing.codigo.trim(),
        nome: editing.nome.trim(),
        valor_custo: Number(editing.valor_custo ?? 0),
        valor_venda: Number(editing.valor_venda ?? 0),
        quantidade_estoque: Number(editing.quantidade_estoque ?? 0),
        quantidade_minima: Number(editing.quantidade_minima ?? 0),
        fornecedor: editing.fornecedor ?? null,
        codigo_barras: editing.codigo_barras ?? null,
        referencia_fabricante: editing.referencia_fabricante ?? null,
        ncm: editing.ncm ?? null,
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
      await queryClient.invalidateQueries({ queryKey: ["pecas"] });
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
      await queryClient.invalidateQueries({ queryKey: ["pecas"] });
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
        <div className="relative max-w-sm flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou código"
            className="pl-9"
          />
        </div>
        <Tabs value={filtro} onValueChange={(v) => { setFiltro(v as FilterTab); setPage(0); }}>
          <TabsList>
            <TabsTrigger value="todas">Todas</TabsTrigger>
            <TabsTrigger value="ativas">Ativas</TabsTrigger>
            <TabsTrigger value="zeradas">Zeradas</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Código</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>Fornecedor</TableHead>
              <TableHead>Estoque</TableHead>
              <TableHead>Mínimo</TableHead>
              <TableHead>Custo</TableHead>
              <TableHead>Venda</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isLoading && (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell>
              </TableRow>
            )}
            {!query.isLoading && (query.data?.rows.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  Nenhuma peça encontrada.
                </TableCell>
              </TableRow>
            )}
            {query.data?.rows.map((peca) => {
              const estoqueBaixo = peca.quantidade_estoque <= (peca.quantidade_minima ?? 0) && peca.quantidade_estoque > 0;
              const semEstoque = peca.quantidade_estoque <= 0;
              return (
                <TableRow key={peca.id}>
                  <TableCell className="font-mono text-xs">{peca.codigo}</TableCell>
                  <TableCell className="font-medium">{peca.nome}</TableCell>
                  <TableCell className="text-muted-foreground">{peca.fornecedor ?? "—"}</TableCell>
                  <TableCell>
                    <span className={semEstoque ? "text-red-400 font-semibold" : estoqueBaixo ? "text-amber-400 font-semibold" : ""}>
                      {peca.quantidade_estoque}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{peca.quantidade_minima ?? 0}</TableCell>
                  <TableCell>{formatCurrency(peca.valor_custo ?? 0)}</TableCell>
                  <TableCell className="font-medium">{formatCurrency(peca.valor_venda ?? 0)}</TableCell>
                  <TableCell>
                    {semEstoque ? (
                      <Badge variant="destructive" className="text-xs">Sem estoque</Badge>
                    ) : estoqueBaixo ? (
                      <Badge className="bg-amber-500 text-white text-xs">Estoque baixo</Badge>
                    ) : peca.ativo ? (
                      <Badge className="bg-emerald-500 text-white text-xs">OK</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">Inativo</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => setEditing(peca)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setTarget(peca)}>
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
        <span>{query.data?.count ?? 0} peças</span>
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
              <Input type="number" min={0} step={0.01} value={editing?.valor_custo ?? 0}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setEditing((p) => ({ ...p, valor_custo: Number(e.target.value) }))} />
            </div>
            <div className="space-y-2">
              <Label>Valor de venda (R$)</Label>
              <Input type="number" min={0} step={0.01} value={editing?.valor_venda ?? 0}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setEditing((p) => ({ ...p, valor_venda: Number(e.target.value) }))} />
            </div>
            <div className="space-y-2">
              <Label>Qtd. em estoque</Label>
              <Input type="number" min={0} value={editing?.quantidade_estoque ?? 0}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setEditing((p) => ({ ...p, quantidade_estoque: Number(e.target.value) }))} />
            </div>
            <div className="space-y-2">
              <Label>Qtd. mínima (alerta)</Label>
              <Input type="number" min={0} value={editing?.quantidade_minima ?? 0}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setEditing((p) => ({ ...p, quantidade_minima: Number(e.target.value) }))} />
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
