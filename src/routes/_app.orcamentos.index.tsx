import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

const STATUS = ["todos", "rascunho", "enviado", "aprovado", "reprovado", "expirado"];

function OrcamentosPage() {
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState("todos");
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const { data, isLoading, error } = useOrcamentos({ busca, status, page, pageSize });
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
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            setPage(0);
          }}
        >
          <SelectTrigger className="sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS.map((item) => (
              <SelectItem key={item} value={item}>
                {item === "todos" ? "Todos os status" : item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
                <TableHead>Número</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Veículo</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                    Nenhum orçamento encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id}>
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
