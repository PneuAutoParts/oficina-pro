import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { VeiculoBadge } from "@/components/shared/VeiculoBadge";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";
import { titleCase } from "@/lib/placa";
import type { Veiculo } from "@/types/database";

export const Route = createFileRoute("/_app/veiculos/")({
  head: () => ({
    meta: [
      { title: "Veículos | OficinaCalc Pro" },
      { name: "description", content: "Frota atendida pela oficina, diesel leve e linha leve." },
      { property: "og:title", content: "Veículos | OficinaCalc Pro" },
      {
        property: "og:description",
        content: "Frota atendida pela oficina, diesel leve e linha leve.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VeiculosPage,
});

const PAGE_SIZE = 20;

type Row = Veiculo & { clientes: { nome: string } | null };

function VeiculosPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "diesel" | "leve">("todos");
  const [page, setPage] = useState(0);
  const [target, setTarget] = useState<Row | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setTerm(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const query = useQuery({
    queryKey: ["veiculos", term, filtro, page],
    queryFn: async () => {
      let request = supabase
        .from("veiculos")
        .select("*, clientes(nome)", { count: "exact" })
        .eq("ativo", true)
        .order("placa");

      if (filtro !== "todos") request = request.eq("is_diesel_leve", filtro === "diesel");
      if (term.trim()) {
        const like = `%${term.trim()}%`;
        request = request.or(`placa.ilike.${like},modelo.ilike.${like},marca.ilike.${like}`);
      }

      const { data, error, count } = await request.range(
        page * PAGE_SIZE,
        page * PAGE_SIZE + PAGE_SIZE - 1,
      );
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as unknown as Row[], count: count ?? 0 };
    },
  });

  const inativar = useMutation({
    mutationFn: async (veiculo: Row) => {
      const { error } = await supabase
        .from("veiculos")
        .update({ ativo: false } as never)
        .eq("id", veiculo.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Veículo inativado.");
      setTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["veiculos"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const totalPages = Math.max(1, Math.ceil((query.data?.count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Veículos"
        description="Frota atendida pela oficina."
        breadcrumbs={[{ label: "Início", to: "/dashboard" }, { label: "Veículos" }]}
        action={
          <Button onClick={() => navigate({ to: "/veiculos/novo", search: { cliente: undefined } })}>
            <Plus className="mr-2 size-4" /> Novo veículo
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por placa, marca ou modelo"
            className="pl-9"
          />
        </div>
        <Tabs
          value={filtro}
          onValueChange={(value) => {
            setFiltro(value as typeof filtro);
            setPage(0);
          }}
        >
          <TabsList>
            <TabsTrigger value="todos">Todos</TabsTrigger>
            <TabsTrigger value="diesel">Diesel leve</TabsTrigger>
            <TabsTrigger value="leve">Linha leve</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Placa</TableHead>
              <TableHead>Marca/Modelo</TableHead>
              <TableHead>Ano</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Combustível</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isLoading && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell>
              </TableRow>
            )}
            {!query.isLoading && (query.data?.rows.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhum veículo encontrado.
                </TableCell>
              </TableRow>
            )}
            {query.data?.rows.map((veiculo) => (
              <TableRow
                key={veiculo.id}
                className="cursor-pointer"
                onClick={() => navigate({ to: "/veiculos/$id", params: { id: veiculo.id } })}
              >
                <TableCell className="font-mono font-medium">{veiculo.placa}</TableCell>
                <TableCell>
                  {[veiculo.marca, veiculo.modelo].filter(Boolean).join(" ") || "—"}
                </TableCell>
                <TableCell>{veiculo.ano ?? "—"}</TableCell>
                <TableCell>{veiculo.clientes?.nome ?? "—"}</TableCell>
                <TableCell>{veiculo.combustivel ? titleCase(veiculo.combustivel) : "—"}</TableCell>
                <TableCell>
                  <VeiculoBadge tipo={veiculo.is_diesel_leve ? "diesel_leve" : "linha_leve"} />
                </TableCell>
                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                  <Button asChild variant="ghost" size="icon" aria-label="Editar">
                    <Link to="/veiculos/$id/editar" params={{ id: veiculo.id }}>
                      <Pencil className="size-4" />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Inativar"
                    onClick={() => setTarget(veiculo)}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Página {page + 1} de {totalPages} · {query.data?.count ?? 0} veículos
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => p + 1)}
          >
            Próxima
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title="Inativar veículo"
        description={`O veículo ${target?.placa ?? ""} deixará de aparecer na lista.`}
        confirmLabel="Inativar"
        destructive
        onConfirm={() => target && inativar.mutate(target)}
      />
    </div>
  );
}
