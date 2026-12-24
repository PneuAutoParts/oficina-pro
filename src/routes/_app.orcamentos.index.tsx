import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CabecalhoColuna, FiltroFaixa, FiltroOpcoes, FiltroTexto, type Ordem } from "@/components/shared/ColunaTabela";
import { useOrcamentos } from "@/hooks/useOrcamentos";
import { formatCurrency, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_app/orcamentos/")({
  head: () => ({
    meta: [
      { title: "Orçamentos | OficinaCalc Pro" },
      { name: "description", content: "Orçamentos emitidos, aprovados e recusados." },
      { property: "og:title", content: "Orçamentos | OficinaCalc Pro" },
      { property: "og:description", content: "Orçamentos emitidos, aprovados e recusados." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OrcamentosPage,
});

// os status que o orçamento pode ter (os mesmos do banco: orcamentos_status_check)
const STATUS_ORC = [
  { id: "rascunho", nome: "Rascunho" }, { id: "enviado", nome: "Enviado" }, { id: "aprovado", nome: "Aprovado" },
  { id: "reprovado", nome: "Reprovado" }, { id: "expirado", nome: "Expirado" }, { id: "convertido", nome: "Convertido em OS" },
];
type CampoOrc = "numero" | "data" | "total" | "status" | "validade";

function OrcamentosPage() {
  const [busca, setBusca] = useState("");
  const [f, setF] = useState({ status: [] as string[], cliente: "", veiculo: "", de: "", ate: "", tmin: "", tmax: "" });
  const [ordem, setOrdem] = useState<Ordem<CampoOrc> | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = 20;
  const mudar = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setPage(0); };
  const ativos = [busca, f.status.length, f.cliente, f.veiculo, f.de || f.ate, f.tmin || f.tmax].filter(Boolean).length;

  const { data, isLoading, error, isFetching } = useOrcamentos({
    busca, page, pageSize, status: f.status, cliente: f.cliente, veiculo: f.veiculo, de: f.de, ate: f.ate, tmin: f.tmin, tmax: f.tmax,
    ...(ordem ? { ord: ordem.campo, dir: ordem.dir } : {}),
  });
  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orçamentos"
        description="Orçamentos emitidos, aprovados e recusados."
        action={
          <Button asChild>
            <Link to="/orcamentos/novo">
              <Plus className="mr-1 size-4" /> Novo orçamento
            </Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          value={busca}
          onChange={(event) => {
            setBusca(event.target.value);
            setPage(0);
          }}
          placeholder="Buscar por número..."
          className="sm:max-w-xs"
        />
        <span className="self-center text-sm text-muted-foreground">{isFetching ? "Buscando…" : `${total} orçamento(s)`}</span>
        {ativos > 0 && <Button variant="ghost" size="sm" className="self-center" onClick={() => { setBusca(""); setF({ status: [], cliente: "", veiculo: "", de: "", ate: "", tmin: "", tmax: "" }); setPage(0); }}>Limpar filtros ({ativos})</Button>}
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Erro ao carregar orçamentos."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead><CabecalhoColuna testid="orc-col-numero" rotulo="Número" campo="numero" ordem={ordem} onOrdenar={(o) => { setOrdem(o); setPage(0); }} filtroAtivo={!!busca}
                  filtro={<FiltroTexto valor={busca} onChange={(v) => { setBusca(v); setPage(0); }} placeholder="Número" />} /></TableHead>
                <TableHead><CabecalhoColuna testid="orc-col-cliente" rotulo="Cliente" filtroAtivo={!!f.cliente} filtro={<FiltroTexto valor={f.cliente} onChange={(v) => mudar({ cliente: v })} placeholder="Nome ou CPF/CNPJ" />} /></TableHead>
                <TableHead><CabecalhoColuna testid="orc-col-veiculo" rotulo="Veículo" filtroAtivo={!!f.veiculo} filtro={<FiltroTexto valor={f.veiculo} onChange={(v) => mudar({ veiculo: v })} placeholder="Placa, marca ou modelo" />} /></TableHead>
                <TableHead><CabecalhoColuna testid="orc-col-data" rotulo="Data" campo="data" ordem={ordem} onOrdenar={(o) => { setOrdem(o); setPage(0); }} filtroAtivo={!!(f.de || f.ate)}
                  filtro={<FiltroFaixa tipo="date" de={f.de} ate={f.ate} onChange={(de, ate) => mudar({ de, ate })} />} /></TableHead>
                <TableHead><CabecalhoColuna testid="orc-col-validade" rotulo="Validade" campo="validade" ordem={ordem} onOrdenar={(o) => { setOrdem(o); setPage(0); }} /></TableHead>
                <TableHead><CabecalhoColuna testid="orc-col-total" rotulo="Total" campo="total" ordem={ordem} onOrdenar={(o) => { setOrdem(o); setPage(0); }} filtroAtivo={!!(f.tmin || f.tmax)}
                  filtro={<FiltroFaixa tipo="number" de={f.tmin} ate={f.tmax} onChange={(a, b) => mudar({ tmin: a, tmax: b })} />} /></TableHead>
                <TableHead><CabecalhoColuna testid="orc-col-status" rotulo="Status" campo="status" ordem={ordem} onOrdenar={(o) => { setOrdem(o); setPage(0); }} filtroAtivo={f.status.length > 0}
                  filtro={<FiltroOpcoes opcoes={STATUS_ORC} valor={f.status} onChange={(v) => mudar({ status: v })} />} /></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    Nenhum orçamento encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id} data-testid="orc-linha">
                    <TableCell>
                      <Link
                        to="/orcamentos/$id"
                        params={{ id: row.id }}
                        className="font-medium text-primary hover:underline"
                      >
                        {row.numero}
                      </Link>
                    </TableCell>
                    <TableCell>{row.clientes?.nome ?? "—"}</TableCell>
                    <TableCell>{row.veiculos?.placa ?? "—"}</TableCell>
                    <TableCell>{formatDate(row.created_at)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{(row as { data_validade?: string | null }).data_validade ? formatDate((row as { data_validade?: string }).data_validade!) : "—"}</TableCell>
                    <TableCell>{formatCurrency(row.total_geral ?? 0)}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {total > pageSize && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Página {page + 1} de {totalPages} · {total} registros
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages - 1}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
