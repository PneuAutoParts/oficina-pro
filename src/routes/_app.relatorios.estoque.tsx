// FEAT-PECA-002 — relatório de estoque por Grupo / Área / Marca (RPC estoque_por_dimensao).
// "Sem área" e "Sem marca" aparecem como linhas; estoque vazio (NULL) é contado à parte, não como zero.
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { baixarCSV } from "@/hooks/useInventario";
import { useEstoquePorDimensao } from "@/hooks/useTaxonomiaPecas";
import { formatCurrency } from "@/lib/format";
import { removeAcentos } from "@/lib/search";

export const Route = createFileRoute("/_app/relatorios/estoque")({
  head: () => ({ meta: [{ title: "Estoque por grupo, área e marca | OficinaCalc Pro" }] }),
  component: RelatorioEstoquePage,
});

type Dim = "area" | "grupo" | "marca";
const DIM_LABEL: Record<Dim, string> = { area: "Área", grupo: "Grupo", marca: "Marca" };

function RelatorioEstoquePage() {
  const [dim, setDim] = useState<Dim>("area");
  const [filtro, setFiltro] = useState("");
  const [ordem, setOrdem] = useState<"valor" | "nome">("valor");
  const q = useEstoquePorDimensao(dim);
  const f = removeAcentos(filtro);
  const linhas = (q.data ?? [])
    .filter((l) => !f || removeAcentos(l.chave).includes(f))
    .sort((a, b) => dim === "area" && ordem === "nome" ? (a.ordem ?? 999) - (b.ordem ?? 999)
      : ordem === "nome" ? a.chave.localeCompare(b.chave) : b.valor_custo - a.valor_custo);
  const tot = linhas.reduce((s, l) => ({ itens: s.itens + l.itens, ni: s.ni + l.itens_estoque_nao_informado, saldo: s.saldo + l.saldo, valor: s.valor + l.valor_custo }), { itens: 0, ni: 0, saldo: 0, valor: 0 });

  const exportar = () => baixarCSV(`estoque_por_${dim}.csv`, [
    [DIM_LABEL[dim], "Itens", "Itens com estoque não informado", "Saldo (un.)", "Valor a custo"],
    ...linhas.map((l) => [l.chave, l.itens, l.itens_estoque_nao_informado, l.saldo, l.valor_custo]),
    ["TOTAL", tot.itens, tot.ni, tot.saldo, Number(tot.valor.toFixed(2))],
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Estoque por grupo, área e marca"
        description="Itens, saldo e valor a custo (peças ativas). Estoque não informado é contado à parte e não entra no saldo."
        breadcrumbs={[{ label: "Relatórios" }, { label: "Estoque" }]}
        action={<Button variant="outline" onClick={exportar} disabled={!linhas.length}><Download className="mr-2 size-4" /> CSV</Button>}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={dim} onValueChange={(v) => { setDim(v as Dim); setFiltro(""); }}>
          <TabsList>
            <TabsTrigger aria-controls={undefined} value="area">Por área</TabsTrigger>
            <TabsTrigger aria-controls={undefined} value="grupo">Por grupo</TabsTrigger>
            <TabsTrigger aria-controls={undefined} value="marca">Por marca</TabsTrigger>
          </TabsList>
        </Tabs>
        <Input className="h-9 w-56" placeholder={`Filtrar ${DIM_LABEL[dim].toLowerCase()}`} value={filtro} onChange={(e) => setFiltro(e.target.value)} />
        <Tabs value={ordem} onValueChange={(v) => setOrdem(v as "valor" | "nome")}>
          <TabsList>
            <TabsTrigger aria-controls={undefined} value="valor">Maior valor</TabsTrigger>
            <TabsTrigger aria-controls={undefined} value="nome">{dim === "area" ? "Ordem da área" : "A–Z"}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>{DIM_LABEL[dim]}</TableHead>
              <TableHead className="text-right">Itens</TableHead>
              <TableHead className="text-right">Estoque não inf.</TableHead>
              <TableHead className="text-right">Saldo (un.)</TableHead>
              <TableHead className="text-right">Valor a custo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isLoading && <TableRow><TableCell colSpan={5}><Skeleton className="h-6 w-full" /></TableCell></TableRow>}
            {q.error && <TableRow><TableCell colSpan={5} className="text-destructive">{(q.error as Error).message}</TableCell></TableRow>}
            {linhas.map((l) => {
              const sem = l.chave === "Sem área" || l.chave === "Sem marca" || l.chave === "Sem grupo";
              return (
                <TableRow key={l.chave} className={sem ? "bg-warning-strong/5" : ""}>
                  <TableCell className={sem ? "font-medium text-warning" : ""}>{dim === "area" && l.ordem && l.ordem < 999 ? `${l.ordem}. ` : ""}{l.chave}</TableCell>
                  <TableCell className="text-right">{l.itens}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{l.itens_estoque_nao_informado || "—"}</TableCell>
                  <TableCell className="text-right">{l.saldo}</TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(l.valor_custo)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          {linhas.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell>Total ({linhas.length})</TableCell>
                <TableCell className="text-right">{tot.itens}</TableCell>
                <TableCell className="text-right">{tot.ni}</TableCell>
                <TableCell className="text-right">{tot.saldo}</TableCell>
                <TableCell className="text-right">{formatCurrency(tot.valor)}</TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
    </div>
  );
}
