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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";
import { Skeleton } from "@/components/ui/skeleton";
import { PecaBuscaInput, Destaque } from "@/components/pecas/PecaBuscaInput";
import { useBuscaPecas } from "@/hooks/useBuscaPecas";
import { MSG_BUSCA_VAZIA } from "@/lib/buscaPecas";
import { formatCurrency } from "@/lib/format";
import type { Peca } from "@/types/database";
import { EstoquePecaDialog, type PecaEstoqueResumo } from "@/components/pecas/EstoquePecaDialog";
import { PecaFormCampos } from "@/components/pecas/PecaFormCampos";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAreas, useGrupoArea, useGruposEMarcas, useGruposSemArea } from "@/hooks/useTaxonomiaPecas";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/context/AuthContext";
import { podeGerirEstoque } from "@/lib/permissoes";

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

  // FEAT-PECA-002: filtros por marca, grupo e área
  const [fMarca, setFMarca] = useState("");
  const [fGrupo, setFGrupo] = useState("");
  const [fArea, setFArea] = useState("");
  const { role } = useAuth();
  const gestor = podeGerirEstoque(role);
  const semArea = useGruposSemArea(gestor);
  const { grupos, marcas } = useGruposEMarcas();
  const areas = useAreas();
  const grupoArea = useGrupoArea();
  const mapeados = [...(grupoArea.data?.keys() ?? [])];
  const categoriasDaArea = fArea && fArea !== "__sem__" ? mapeados.filter((c) => grupoArea.data?.get(c) === fArea) : undefined;
  const query = useBuscaPecas({
    termo: term, filtro, pagina: page, tamanho: PAGE_SIZE,
    marca: fMarca || undefined, categoria: fGrupo || undefined,
    categorias: categoriasDaArea, semAreaExcluir: fArea === "__sem__" ? mapeados : undefined,
  });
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
        // FEAT-PECA-002: marca (pecas.fornecedor é legado e não é mais gravado pela tela)
        marca: editing.marca?.trim() || null,
        categoria: editing.categoria?.trim() || null,
        codigo_barras: editing.codigo_barras ?? null,
        referencia_fabricante: editing.referencia_fabricante ?? null,
        ncm: editing.ncm ? editing.ncm.replace(/\D/g, "") || null : null,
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
      "Código;Nome;Marca;Grupo;Qtd Estoque;Qtd Mínima;Valor Custo;Valor Venda;Cód Barras;Ref Fabricante;NCM",
      ...rows.map((p) => [
        p.codigo, p.nome, p.marca ?? "", p.categoria ?? "",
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

      {gestor && (semArea.data?.length ?? 0) > 0 && (
        <div className="rounded-lg border border-warning-strong/30 bg-warning-strong/10 px-4 py-2 text-sm">
          {semArea.data!.length} grupo(s) sem área ({semArea.data!.reduce((t, g) => t + Number(g.pecas), 0)} peças).{" "}
          <Link to="/estoque/grupos-sem-area" className="font-medium underline">Atribuir área</Link>
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <PecaBuscaInput
          className="max-w-xl flex-1"
          carregando={query.isFetching}
          onBuscar={(t) => { setTerm(t); setPage(0); }}
        />
        <div className="flex flex-wrap gap-2">
          <Select value={fMarca || "__todas__"} onValueChange={(v) => { setFMarca(v === "__todas__" ? "" : v); setPage(0); }}>
            <SelectTrigger className="h-9 w-40" aria-label="Filtrar por marca"><SelectValue placeholder="Marca" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__todas__">Todas as marcas</SelectItem>
              <SelectItem value="__sem__">Sem marca</SelectItem>
              {marcas.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={fGrupo || "__todos__"} onValueChange={(v) => { setFGrupo(v === "__todos__" ? "" : v); setPage(0); }}>
            <SelectTrigger className="h-9 w-44" aria-label="Filtrar por grupo"><SelectValue placeholder="Grupo" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__todos__">Todos os grupos</SelectItem>
              {grupos.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={fArea || "__todas__"} onValueChange={(v) => { setFArea(v === "__todas__" ? "" : v); setPage(0); }}>
            <SelectTrigger className="h-9 w-44" aria-label="Filtrar por área"><SelectValue placeholder="Área" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__todas__">Todas as áreas</SelectItem>
              {(areas.data ?? []).map((a) => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}
              <SelectItem value="__sem__">Sem área</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Tabs value={filtro} onValueChange={(v) => { setFiltro(v as FilterTab); setPage(0); }}>
          <TabsList>
            <TabsTrigger aria-controls={undefined} value="todas">Todas</TabsTrigger>
            <TabsTrigger aria-controls={undefined} value="ativas">Ativas</TabsTrigger>
            <TabsTrigger aria-controls={undefined} value="zeradas">Zeradas</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table className="min-w-[1100px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Código</TableHead>
              <TableHead className="min-w-[280px]">Produto / aplicação</TableHead>
              <TableHead>Marca</TableHead>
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
                <TableCell colSpan={11}><Skeleton className="h-6 w-full" /></TableCell>
              </TableRow>
            ))}
            {query.error && (
              <TableRow>
                <TableCell colSpan={11} className="py-10 text-center text-destructive">{(query.error as Error).message}</TableCell>
              </TableRow>
            )}
            {!query.isLoading && !query.error && (query.data?.rows.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={11} className="py-10 text-center text-muted-foreground">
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
                    {peca.categoria && <p className="text-[11px] text-muted-foreground">{peca.categoria}</p>}
                    {/* celular: estoque e preço visíveis sem rolar a tabela */}
                    <p className="mt-1 text-xs sm:hidden">
                      <button type="button" onClick={() => { setEstoqueAba("ajustar"); setEstoquePeca(peca); }}
                        className={`underline underline-offset-2 ${semEstoque ? "text-danger" : "text-leve"}`}>
                        {peca.quantidade_estoque == null ? "Estoque não informado" : semEstoque ? "Sem estoque" : `${qtd} em estoque`}
                      </button>
                      {peca.marca ? <span className="text-muted-foreground"> · {peca.marca}</span> : null}
                      {" · "}{formatCurrency(peca.valor_venda ?? 0)}
                      {peca.localizacao ? <span className="text-muted-foreground"> · {peca.localizacao}</span> : null}
                    </p>
                  </TableCell>
                  <TableCell className="text-xs">{peca.marca ? <Destaque texto={peca.marca} termo={term} /> : "—"}</TableCell>
                  <TableCell className="text-right">
                    <button type="button" title="Estoque: ajustar / histórico"
                      onClick={() => { setEstoqueAba("historico"); setEstoquePeca(peca); }}
                      className={`underline-offset-2 hover:underline ${semEstoque ? "font-semibold text-danger" : estoqueBaixo ? "font-semibold text-warning" : ""}`}>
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
                      <Badge className="bg-warning-strong text-white text-xs">Estoque baixo</Badge>
                    ) : (
                      <Badge className="bg-success-strong text-white text-xs">OK</Badge>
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar peça" : "Nova peça"}</DialogTitle>
          </DialogHeader>
          <PecaFormCampos valores={editing ?? {}} set={(patch) => setEditing((p) => ({ ...p, ...patch }))} />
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
