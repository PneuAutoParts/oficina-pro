import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Truck, Car, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Link } from "@tanstack/react-router";
import { useOrdens } from "@/hooks/useOrdens";
import type { OSStatus } from "@/hooks/useOrdens";

export const Route = createFileRoute("/_app/os/lista")({
  head: () => ({ meta: [{ title: "Lista de OS | OficinaCalc Pro" }] }),
  component: OSListaPage,
});

const STATUS_LABEL: Record<OSStatus, string> = {
  aberta: "Aberta", em_execucao: "Em Execução", aguardando_peca: "Aguardando Peça",
  concluida: "Concluída", faturada: "Faturada", cancelada: "Cancelada",
};
const STATUS_COLOR: Record<OSStatus, string> = {
  aberta: "bg-slate-500", em_execucao: "bg-blue-500", aguardando_peca: "bg-amber-500",
  concluida: "bg-emerald-500", faturada: "bg-purple-500", cancelada: "bg-red-500",
};

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtData = (d: string) => new Date(d).toLocaleDateString("pt-BR");

function OSListaPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<OSStatus | "todos">("todos");
  const [busca, setBusca] = useState("");
  const [page, setPage] = useState(0);

  const { data, isLoading } = useOrdens({ status, busca, page });
  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Consulta de OS"
        description={`${total} ordens de serviço encontradas`}
        breadcrumbs={[{ label: "OS", to: "/os" }, { label: "Lista" }]}
        action={
          <Link to="/os/nova">
            <Button><Plus className="mr-2 size-4" /> Nova OS</Button>
          </Link>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          placeholder="Buscar por número da OS..."
          value={busca}
          onChange={(e) => { setBusca(e.target.value); setPage(0); }}
          className="sm:max-w-xs"
        />
        <Select value={status} onValueChange={(v) => { setStatus(v as OSStatus | "todos"); setPage(0); }}>
          <SelectTrigger className="sm:w-52"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {(Object.keys(STATUS_LABEL) as OSStatus[]).map((s) => (
              <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? <LoadingSkeleton /> : (
        <div className="rounded-lg border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-muted/40 border-b border-border">
                <tr>
                  {["Nº OS", "Abertura", "Cliente", "Veículo", "Status", "Total", ""].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                    Nenhuma OS encontrada.
                  </td></tr>
                )}
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => navigate({ to: "/os/$id", params: { id: r.id } })}>
                    <td className="px-4 py-3 font-medium">{r.numero}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{fmtData(r.data_abertura)}</td>
                    <td className="px-4 py-3">{r.clientes?.nome ?? "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {r.veiculos?.is_diesel_leve
                          ? <Truck className="size-3 text-amber-400 shrink-0" />
                          : <Car className="size-3 text-emerald-400 shrink-0" />}
                        <span className="text-xs">
                          {r.veiculos?.placa} {r.veiculos?.modelo && `· ${r.veiculos.modelo}`}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={`${STATUS_COLOR[r.status]} text-white text-xs`}>
                        {STATUS_LABEL[r.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-semibold">{moeda(r.total_geral)}</td>
                    <td className="px-4 py-3">
                      <Button size="sm" variant="ghost">Ver</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border">
              <p className="text-xs text-muted-foreground">{total} OS · pág {page + 1} de {totalPages}</p>
              <div className="flex gap-1">
                <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
                  <ChevronLeft className="size-4" />
                </Button>
                <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
