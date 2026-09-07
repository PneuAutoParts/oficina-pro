import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/lib/supabase";
import { formatCurrency } from "@/lib/format";
import type { Peca } from "@/types/database";

export const Route = createFileRoute("/_app/catalogo/pecas")({
  head: () => ({
    meta: [
      { title: "Estoque de peças | OficinaCalc Pro" },
      { name: "description", content: "Controle de estoque, custo e preço de venda das peças." },
      { property: "og:title", content: "Estoque de peças | OficinaCalc Pro" },
      {
        property: "og:description",
        content: "Controle de estoque, custo e preço de venda das peças.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PecasPage,
});

const PAGE_SIZE = 20;
const UNIDADES = ["un", "pc", "kit", "l", "kg", "m", "cx"];

type Values = Partial<Peca>;

function estoqueBadge(peca: Peca) {
  if (peca.quantidade_estoque <= 0)
    return <Badge className="border-transparent bg-destructive/15 text-destructive">Zerado</Badge>;
  if (peca.quantidade_estoque < peca.quantidade_minima)
    return <Badge className="border-transparent bg-warning/15 text-diesel">Abaixo do mínimo</Badge>;
  return <Badge className="border-transparent bg-leve/15 text-leve">Estoque OK</Badge>;
}

function PecasPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [filtro, setFiltro] = useState("todas");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Values | null>(null);
  const [target, setTarget] = useState<Peca | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setTerm(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const query = useQuery({
    queryKey: ["pecas", term, filtro, page],
    queryFn: async () => {
      let request = supabase.from("pecas").select("*", { count: "exact" }).order("nome");
      if (filtro === "ativas") request = request.eq("ativo", true);
      if (filtro === "zeradas") request = request.lte("quantidade_estoque", 0);
      if (term.trim()) {
        const like = `%${term.trim()}%`;
        request = request.or(
          `nome.ilike.${like},codigo.ilike.${like},referencia_fabricante.ilike.${like}`,
        );
      }
      const { data, error, count } = await request.range(
        page * PAGE_SIZE,
        page * PAGE_SIZE + PAGE_SIZE - 1,
      );
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as Peca[], count: count ?? 0 };
    },
  });

  const salvar = async () => {
    if (!editing) return;
    if (!editing.nome?.trim()) { toast.error("Informe o nome da peça."); return; }
    setSaving(true);
    try {
      const custo = Number(editing.valor_custo ?? 0);
      const markup = Number(editing.markup_percentual ?? 0);
      const payload = {
        codigo: editing.codigo ?? null,
        nome: editing.nome.trim(),
        descricao: editing.descricao ?? null,
        categoria: editing.categoria ?? null,
        unidade: editing.unidade ?? "un",
        quantidade_estoque: Number(editing.quantidade_estoque ?? 0),
        quantidade_minima: Number(editing.quantidade_minima ?? 0),
        valor_custo: custo,
        markup_percentual: markup,
        valor_venda: Number(editing.valor_venda ?? custo * (1 + markup / 100)),
        fornecedor: editing.fornecedor ?? null,
        localizacao: editing.localizacao ?? null,
        codigo_barras: editing.codigo_barras ?? null,
        codigo_importacao: editing.codigo_importacao ?? null,
        referencia_fabricante: editing.referencia_fabricante ?? null,
        codigo_similaridade: editing.codigo_similaridade ?? null,
        informacao_complementar: editing.informacao_complementar ?? null,
        aplicacoes: editing.aplicacoes ?? null,
        ncm: editing.ncm ?? null,
        ativo: editing.ativo ?? true,
      } as never;

      if (editing.id) {
        const { error } = await supabase.from("pecas").update(payload).eq("id", editing.id);
        if (error) throw new Error(error.message);
        toast.success("Peça atualizada.");
      } else {
        const { error } = await supabase.from("pecas").insert(payload);
        if (error) throw new Error(error.message);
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
      const { error } = await supabase
        .from("pecas")
        .update({ ativo: false } as never)
        .eq("id", peca.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Peça inativada.");
      setTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["pecas"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const exportarCsv = () => {
    const rows = query.data?.rows ?? [];
    if (rows.length === 0) { toast.error("Nada para exportar."); return; }
    const header = [
      "codigo","nome","categoria","unidade","estoque","minimo","custo","markup","venda","fornecedor","ncm",
    ];
    const body = rows.map((p) =>
      [
        p.codigo ?? "", p.nome, p.categoria ?? "", p.unidade, p.quantidade_estoque,
        p.quantidade_minima, p.valor_custo, p.markup_percentual, p.valor_venda,
        p.fornecedor ?? "", p.ncm ?? "",
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [header.join(","), ...body].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "pecas.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.max(1, Math.ceil((query.data?.count ?? 0) / PAGE_SIZE));
  const vendaPreview =
    Number(editing?.valor_custo ?? 0) * (1 + Number(editing?.markup_percentual ?? 0) / 100);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Estoque de peças"
        description="Controle de estoque, custo e preço de venda das peças."
        breadcrumbs={[{ label: "Início", to: "/dashboard" }, { label: "Peças" }]}
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={exportarCsv}>
              <Download className="mr-2 size-4" /> CSV
            </Button>
            <Button
              onClick={() =>
                setEditing({ unidade: "un", markup_percentual: 0, ativo: true })
              }
            >
              <Plus className="mr-2 size-4" /> Nova peça
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, código ou referência"
            className="pl-9"
          />
        </div>
        <Select
          value={filtro}
          onValueChange={(value) => {
            setFiltro(value);
            setPage(0);
          }}
        >
          <SelectTrigger className="sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas</SelectItem>
            <SelectItem value="ativas">Somente ativas</SelectItem>
            <SelectItem value="zeradas">Estoque zerado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Código</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Estoque</TableHead>
              <TableHead>Mínimo</TableHead>
              <TableHead>Custo</TableHead>
              <TableHead>Venda</TableHead>
              <TableHead>Markup</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isLoading && (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell>
              </TableRow>
            )}
            {query.data?.rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                  Nenhuma peça encontrada.
                </TableCell>
              </TableRow>
            )}
            {query.data?.rows.map((peca) => (
              <TableRow key={peca.id}>
                <TableCell className="font-mono text-xs">{peca.codigo ?? "—"}</TableCell>
                <TableCell className="font-medium">{peca.nome}</TableCell>
                <TableCell>{peca.categoria ?? "—"}</TableCell>
                <TableCell>
                  {peca.quantidade_estoque} {peca.unidade}
                </TableCell>
                <TableCell>{peca.quantidade_minima}</TableCell>
                <TableCell>{formatCurrency(peca.valor_custo)}</TableCell>
                <TableCell>{formatCurrency(peca.valor_venda)}</TableCell>
                <TableCell>{peca.markup_percentual}%</TableCell>
                <TableCell>{estoqueBadge(peca)}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => setEditing(peca)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setTarget(peca)}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{query.data?.count ?? 0} peças</span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
            Anterior
          </Button>
          <span>
            {page + 1} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Próxima
          </Button>
        </div>
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar peça" : "Nova peça"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="p-codigo">Código</Label>
              <Input
                id="p-codigo"
                value={editing?.codigo ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, codigo: e.target.value }))}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="p-nome">Nome *</Label>
              <Input
                id="p-nome"
                value={editing?.nome ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, nome: e.target.value }))}
              />
            </div>
            <div className="space-y-2 sm:col-span-3">
              <Label htmlFor="p-desc">Descrição</Label>
              <Textarea
                id="p-desc"
                value={editing?.descricao ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, descricao: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-cat">Categoria</Label>
              <Input
                id="p-cat"
                value={editing?.categoria ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, categoria: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Unidade</Label>
              <Select
                value={editing?.unidade ?? "un"}
                onValueChange={(value) => setEditing((prev) => ({ ...prev, unidade: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UNIDADES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-forn">Fornecedor</Label>
              <Input
                id="p-forn"
                value={editing?.fornecedor ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, fornecedor: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-est">Estoque</Label>
              <Input
                id="p-est"
                type="number"
                value={editing?.quantidade_estoque ?? 0}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, quantidade_estoque: Number(e.target.value) }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-min">Estoque mínimo</Label>
              <Input
                id="p-min"
                type="number"
                value={editing?.quantidade_minima ?? 0}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, quantidade_minima: Number(e.target.value) }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-loc">Localização</Label>
              <Input
                id="p-loc"
                value={editing?.localizacao ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, localizacao: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-custo">Custo</Label>
              <Input
                id="p-custo"
                type="number"
                step="0.01"
                value={editing?.valor_custo ?? 0}
                onChange={(e) =>
                  setEditing((prev) => ({
                    ...prev,
                    valor_custo: Number(e.target.value),
                    valor_venda:
                      Number(e.target.value) * (1 + Number(prev?.markup_percentual ?? 0) / 100),
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-markup">Markup (%)</Label>
              <Input
                id="p-markup"
                type="number"
                step="1"
                value={editing?.markup_percentual ?? 0}
                onChange={(e) =>
                  setEditing((prev) => ({
                    ...prev,
                    markup_percentual: Number(e.target.value),
                    valor_venda:
                      Number(prev?.valor_custo ?? 0) * (1 + Number(e.target.value) / 100),
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-venda">Venda</Label>
              <Input
                id="p-venda"
                type="number"
                step="0.01"
                value={editing?.valor_venda ?? vendaPreview}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, valor_venda: Number(e.target.value) }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-ref">Ref. fabricante</Label>
              <Input
                id="p-ref"
                value={editing?.referencia_fabricante ?? ""}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, referencia_fabricante: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-barras">Código de barras</Label>
              <Input
                id="p-barras"
                value={editing?.codigo_barras ?? ""}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, codigo_barras: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-ncm">NCM</Label>
              <Input
                id="p-ncm"
                value={editing?.ncm ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, ncm: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-imp">Código importação</Label>
              <Input
                id="p-imp"
                value={editing?.codigo_importacao ?? ""}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, codigo_importacao: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-sim">Código similaridade</Label>
              <Input
                id="p-sim"
                value={editing?.codigo_similaridade ?? ""}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, codigo_similaridade: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2 sm:col-span-3">
              <Label htmlFor="p-apl">Aplicações</Label>
              <Textarea
                id="p-apl"
                value={editing?.aplicacoes ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, aplicacoes: e.target.value }))}
              />
            </div>
            <div className="space-y-2 sm:col-span-3">
              <Label htmlFor="p-info">Informação complementar</Label>
              <Textarea
                id="p-info"
                value={editing?.informacao_complementar ?? ""}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, informacao_complementar: e.target.value }))
                }
              />
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="p-ativo"
                checked={editing?.ativo ?? true}
                onCheckedChange={(checked) => setEditing((prev) => ({ ...prev, ativo: checked }))}
              />
              <Label htmlFor="p-ativo">Ativo</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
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
        description={`A peça "${target?.nome ?? ""}" será marcada como inativa.`}
        confirmLabel="Inativar"
        destructive
        onConfirm={() => target && inativar.mutate(target)}
      />
    </div>
  );
}
