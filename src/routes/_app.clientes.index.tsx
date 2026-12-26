import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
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
import { searchMulti } from "@/lib/search"; // FIX BUG-BUSCA-001
import type { Cliente } from "@/types/database";

export const Route = createFileRoute("/_app/clientes/")({
  head: () => ({
    meta: [
      { title: "Clientes | OficinaCalc Pro" },
      { name: "description", content: "Lista de clientes da oficina com busca e filtros." },
      { property: "og:title", content: "Clientes | OficinaCalc Pro" },
      { property: "og:description", content: "Lista de clientes da oficina com busca e filtros." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClientesPage,
});

const PAGE_SIZE = 20;

function ClientesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [tipo, setTipo] = useState<"todos" | "fisica" | "juridica">("todos");
  const [page, setPage] = useState(0);
  const [target, setTarget] = useState<Cliente | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setTerm(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const query = useQuery({
    queryKey: ["clientes", term, tipo, page],
    queryFn: async () => {
      let request = supabase
        .from("clientes")
        .select("*", { count: "exact" })
        .eq("ativo", true)
        .order("nome");

      if (tipo !== "todos") request = request.eq("tipo_pessoa", tipo);
      if (term.trim()) {
        // FIX BUG-BUSCA-001: busca com e sem acento
        request = request.or(searchMulti(["nome", "cpf_cnpj", "telefone", "email", "cidade"], term));
      }

      const { data, error, count } = await request.range(
        page * PAGE_SIZE,
        page * PAGE_SIZE + PAGE_SIZE - 1,
      );
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as Cliente[], count: count ?? 0 };
    },
  });

  const inativar = useMutation({
    mutationFn: async (cliente: Cliente) => {
      const { error } = await supabase
        .from("clientes")
        .update({ ativo: false } as never)
        .eq("id", cliente.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Cliente inativado.");
      setTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((query.data?.count ?? 0) / PAGE_SIZE)),
    [query.data?.count],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clientes"
        description="Cadastro de clientes da oficina."
        breadcrumbs={[{ label: "Início", to: "/dashboard" }, { label: "Clientes" }]}
        action={
          <Button onClick={() => navigate({ to: "/clientes/novo" })}>
            <Plus className="mr-2 size-4" /> Novo cliente
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, CPF/CNPJ ou telefone"
            className="pl-9"
          />
        </div>
        <Tabs
          value={tipo}
          onValueChange={(value) => {
            setTipo(value as typeof tipo);
            setPage(0);
          }}
        >
          <TabsList>
            <TabsTrigger aria-controls={undefined} value="todos">Todos</TabsTrigger>
            <TabsTrigger aria-controls={undefined} value="fisica">PF</TabsTrigger>
            <TabsTrigger aria-controls={undefined} value="juridica">PJ</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Nome</TableHead>
              <TableHead>CPF/CNPJ</TableHead>
              <TableHead>Telefone</TableHead>
              <TableHead>Cidade/UF</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isLoading && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell>
              </TableRow>
            )}
            {!query.isLoading && (query.data?.rows.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhum cliente encontrado.
                </TableCell>
              </TableRow>
            )}
            {query.data?.rows.map((cliente) => (
              <TableRow
                key={cliente.id}
                className="cursor-pointer"
                onClick={() => navigate({ to: "/clientes/$id", params: { id: cliente.id } })}
              >
                <TableCell className="font-medium">{cliente.nome}</TableCell>
                <TableCell>{cliente.cpf_cnpj ?? "—"}</TableCell>
                <TableCell>{cliente.telefone ?? "—"}</TableCell>
                <TableCell>
                  {[cliente.cidade, cliente.uf].filter(Boolean).join("/") || "—"}
                </TableCell>
                <TableCell>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">
                    {cliente.tipo_pessoa === "juridica" ? "PJ" : "PF"}
                  </span>
                </TableCell>
                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                  <Button asChild variant="ghost" size="icon" aria-label="Editar">
                    <Link to="/clientes/$id/editar" params={{ id: cliente.id }}>
                      <Pencil className="size-4" />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Inativar"
                    onClick={() => setTarget(cliente)}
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
          Página {page + 1} de {totalPages} · {query.data?.count ?? 0} clientes
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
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
        title="Inativar cliente"
        description={`O cliente ${target?.nome ?? ""} deixará de aparecer na lista.`}
        confirmLabel="Inativar"
        destructive
        onConfirm={() => target && inativar.mutate(target)}
      />
    </div>
  );
}
