import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { useConfigOficina } from "@/hooks/useConfigOficina";
import {
  CATEGORIAS_SERVICO,
  CATEGORIA_SERVICO_CLASS,
  COMPLEXIDADES,
  titleCase,
} from "@/lib/placa";
import type { CatalogoServico } from "@/types/database";

export const Route = createFileRoute("/_app/catalogo/servicos")({
  head: () => ({
    meta: [
      { title: "Catálogo de serviços | OficinaCalc Pro" },
      { name: "description", content: "Serviços padronizados com tempo e valor sugerido." },
      { property: "og:title", content: "Catálogo de serviços | OficinaCalc Pro" },
      {
        property: "og:description",
        content: "Serviços padronizados com tempo e valor sugerido.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ServicosPage,
});

const PAGE_SIZE = 20;

type Values = Partial<CatalogoServico>;

function ServicosPage() {
  const queryClient = useQueryClient();
  const { precificacao, config } = useConfigOficina();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Values | null>(null);
  const [target, setTarget] = useState<CatalogoServico | null>(null);
  const [saving, setSaving] = useState(false);

  const valorHora = precificacao?.valor_venda_base ?? 0;
  const fatorPadrao = config?.fator_diesel_leve ?? 1;

  useEffect(() => {
    const id = setTimeout(() => {
      setTerm(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const query = useQuery({
    queryKey: ["catalogo_servicos", term, categoria, page],
    queryFn: async () => {
      let request = supabase
        .from("catalogo_servicos")
        .select("*", { count: "exact" })
        .order("nome");
      if (categoria !== "todas") request = request.eq("categoria", categoria);
      if (term.trim()) {
        const like = `%${term.trim()}%`;
        request = request.or(`nome.ilike.${like},codigo.ilike.${like}`);
      }
      const { data, error, count } = await request.range(
        page * PAGE_SIZE,
        page * PAGE_SIZE + PAGE_SIZE - 1,
      );
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as CatalogoServico[], count: count ?? 0 };
    },
  });

  const salvar = async () => {
    if (!editing) return;
    if (!editing.nome?.trim()) { toast.error("Informe o nome do serviço."); return; }
    setSaving(true);
    try {
      const payload = {
        codigo: editing.codigo ?? null,
        nome: editing.nome.trim(),
        descricao: editing.descricao ?? null,
        categoria: editing.categoria ?? null,
        tempo_padrao: Number(editing.tempo_padrao ?? 0),
        complexidade: editing.complexidade ?? null,
        fator_diesel_leve: Number(editing.fator_diesel_leve ?? fatorPadrao),
        ativo: editing.ativo ?? true,
      } as never;

      if (editing.id) {
        const { error } = await supabase
          .from("catalogo_servicos")
          .update(payload)
          .eq("id", editing.id);
        if (error) throw new Error(error.message);
        toast.success("Serviço atualizado.");
      } else {
        const { error } = await supabase.from("catalogo_servicos").insert(payload);
        if (error) throw new Error(error.message);
        toast.success("Serviço cadastrado.");
      }
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ["catalogo_servicos"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar serviço.");
    } finally {
      setSaving(false);
    }
  };

  const inativar = useMutation({
    mutationFn: async (servico: CatalogoServico) => {
      const { error } = await supabase
        .from("catalogo_servicos")
        .update({ ativo: false } as never)
        .eq("id", servico.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Serviço inativado.");
      setTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["catalogo_servicos"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const toggleAtivo = useMutation({
    mutationFn: async (servico: CatalogoServico) => {
      const { error } = await supabase
        .from("catalogo_servicos")
        .update({ ativo: !servico.ativo } as never)
        .eq("id", servico.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["catalogo_servicos"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const totalPages = Math.max(1, Math.ceil((query.data?.count ?? 0) / PAGE_SIZE));
  const previewBase = Number(editing?.tempo_padrao ?? 0) * valorHora;
  const previewDiesel = previewBase * Number(editing?.fator_diesel_leve ?? fatorPadrao);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Catálogo de serviços"
        description="Serviços padronizados com tempo e valor sugerido."
        breadcrumbs={[{ label: "Início", to: "/dashboard" }, { label: "Serviços" }]}
        action={
          <Button
            onClick={() =>
              setEditing({ tempo_padrao: 1, fator_diesel_leve: fatorPadrao, ativo: true })
            }
          >
            <Plus className="mr-2 size-4" /> Novo serviço
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou código"
            className="pl-9"
          />
        </div>
        <Select
          value={categoria}
          onValueChange={(value) => {
            setCategoria(value);
            setPage(0);
          }}
        >
          <SelectTrigger className="sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as categorias</SelectItem>
            {CATEGORIAS_SERVICO.map((item) => (
              <SelectItem key={item} value={item}>
                {titleCase(item)}
              </SelectItem>
            ))}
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
              <TableHead>Tempo</TableHead>
              <TableHead>Complexidade</TableHead>
              <TableHead>Valor base</TableHead>
              <TableHead>Valor diesel</TableHead>
              <TableHead>Ativo</TableHead>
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
            {query.data?.rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  Nenhum serviço encontrado.
                </TableCell>
              </TableRow>
            )}
            {query.data?.rows.map((servico) => (
              <TableRow key={servico.id}>
                <TableCell className="font-mono text-xs">{servico.codigo ?? "—"}</TableCell>
                <TableCell className="font-medium">{servico.nome}</TableCell>
                <TableCell>
                  {servico.categoria ? (
                    <Badge
                      variant="outline"
                      className={CATEGORIA_SERVICO_CLASS[servico.categoria] ?? ""}
                    >
                      {titleCase(servico.categoria)}
                    </Badge>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>{servico.tempo_padrao}h</TableCell>
                <TableCell>
                  {servico.complexidade ? titleCase(servico.complexidade) : "—"}
                </TableCell>
                <TableCell>{formatCurrency(servico.tempo_padrao * valorHora)}</TableCell>
                <TableCell className="text-diesel">
                  {formatCurrency(
                    servico.tempo_padrao * valorHora * (servico.fator_diesel_leve || 1),
                  )}
                </TableCell>
                <TableCell>
                  <Switch
                    checked={servico.ativo}
                    onCheckedChange={() => toggleAtivo.mutate(servico)}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => setEditing(servico)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setTarget(servico)}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{query.data?.count ?? 0} serviços</span>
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
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar serviço" : "Novo serviço"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="codigo">Código</Label>
              <Input
                id="codigo"
                value={editing?.codigo ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, codigo: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nome">Nome *</Label>
              <Input
                id="nome"
                value={editing?.nome ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, nome: e.target.value }))}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="descricao">Descrição</Label>
              <Textarea
                id="descricao"
                value={editing?.descricao ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, descricao: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select
                value={editing?.categoria ?? ""}
                onValueChange={(value) => setEditing((prev) => ({ ...prev, categoria: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIAS_SERVICO.map((item) => (
                    <SelectItem key={item} value={item}>
                      {titleCase(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Complexidade</Label>
              <Select
                value={editing?.complexidade ?? ""}
                onValueChange={(value) =>
                  setEditing((prev) => ({
                    ...prev,
                    complexidade: value as CatalogoServico["complexidade"],
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {COMPLEXIDADES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {titleCase(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tempo">Tempo padrão (h)</Label>
              <Input
                id="tempo"
                type="number"
                step="0.25"
                min="0"
                value={editing?.tempo_padrao ?? 0}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, tempo_padrao: Number(e.target.value) }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fator">Fator diesel leve</Label>
              <Input
                id="fator"
                type="number"
                step="0.05"
                min="1"
                value={editing?.fator_diesel_leve ?? fatorPadrao}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, fator_diesel_leve: Number(e.target.value) }))
                }
              />
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm sm:col-span-2">
              <p className="text-muted-foreground">
                Valor hora: <strong>{formatCurrency(valorHora)}</strong>
              </p>
              <p>
                Valor base: <strong>{formatCurrency(previewBase)}</strong> · Diesel leve:{" "}
                <strong className="text-diesel">{formatCurrency(previewDiesel)}</strong>
              </p>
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
        title="Inativar serviço"
        description={`O serviço "${target?.nome ?? ""}" deixará de aparecer no catálogo ativo.`}
        confirmLabel="Inativar"
        destructive
        onConfirm={() => target && inativar.mutate(target)}
      />
    </div>
  );
}
