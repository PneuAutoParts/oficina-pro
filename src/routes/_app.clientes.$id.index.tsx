import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { VeiculoBadge } from "@/components/shared/VeiculoBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Cliente, OrdemServico, Veiculo } from "@/types/database";

export const Route = createFileRoute("/_app/clientes/$id/")({
  head: () => ({
    meta: [
      { title: "Detalhes do cliente | OficinaCalc Pro" },
      { name: "description", content: "Dados cadastrais, veículos e histórico do cliente." },
      { property: "og:title", content: "Detalhes do cliente | OficinaCalc Pro" },
      { property: "og:description", content: "Dados cadastrais, veículos e histórico do cliente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClienteDetalhePage,
  errorComponent: ({ error }) => <p role="alert">{error instanceof Error ? error.message : String(error)}</p>,
  notFoundComponent: () => <p>Cliente não encontrado.</p>,
});

function Campo({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm">{value || "—"}</p>
    </div>
  );
}

function ClienteDetalhePage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();

  const clienteQuery = useQuery({
    queryKey: ["cliente", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("clientes").select("*").eq("id", id).single();
      if (error) throw new Error(error.message);
      return data as Cliente;
    },
  });

  const veiculosQuery = useQuery({
    queryKey: ["veiculos", "cliente", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("veiculos")
        .select("*")
        .eq("cliente_id", id)
        .eq("ativo", true)
        .order("placa");
      if (error) throw new Error(error.message);
      return (data ?? []) as Veiculo[];
    },
  });

  const osQuery = useQuery({
    queryKey: ["ordens_servico", "cliente", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ordens_servico")
        .select("*")
        .eq("cliente_id", id)
        .order("data_abertura", { ascending: false })
        .limit(20);
      if (error) return [] as OrdemServico[];
      return (data ?? []) as OrdemServico[];
    },
  });

  const cliente = clienteQuery.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title={cliente?.nome ?? "Cliente"}
        description="Dados cadastrais, veículos e histórico."
        breadcrumbs={[{ label: "Clientes", to: "/clientes" }, { label: "Detalhes" }]}
        action={
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link to="/clientes/$id/editar" params={{ id }}>
                <Pencil className="mr-2 size-4" /> Editar
              </Link>
            </Button>
            <Button onClick={() => navigate({ to: "/veiculos/novo", search: { cliente: id } })}>
              <Plus className="mr-2 size-4" /> Novo veículo
            </Button>
          </div>
        }
      />

      {clienteQuery.isLoading && <Skeleton className="h-48 w-full" />}

      {cliente && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados cadastrais</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <Campo label="Tipo" value={cliente.tipo_pessoa === "juridica" ? "Pessoa Jurídica" : "Pessoa Física"} />
            <Campo label="CPF/CNPJ" value={cliente.cpf_cnpj} />
            <Campo label="Telefone" value={cliente.telefone} />
            <Campo label="Telefone 2" value={cliente.telefone2} />
            <Campo label="E-mail" value={cliente.email} />
            <Campo label="CEP" value={cliente.cep} />
            <Campo
              label="Endereço"
              value={[cliente.endereco, cliente.numero, cliente.complemento]
                .filter(Boolean)
                .join(", ")}
            />
            <Campo label="Bairro" value={cliente.bairro} />
            <Campo label="Cidade/UF" value={[cliente.cidade, cliente.uf].filter(Boolean).join("/")} />
            <div className="sm:col-span-3">
              <Campo label="Observações" value={cliente.observacoes} />
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="veiculos">
        <TabsList>
          <TabsTrigger value="veiculos">Veículos</TabsTrigger>
          <TabsTrigger value="os">Histórico de OS</TabsTrigger>
        </TabsList>

        <TabsContent value="veiculos" className="mt-4 space-y-2">
          {(veiculosQuery.data ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum veículo vinculado.</p>
          )}
          {veiculosQuery.data?.map((veiculo) => (
            <Link
              key={veiculo.id}
              to="/veiculos/$id"
              params={{ id: veiculo.id }}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/40"
            >
              <div>
                <p className="font-medium">{veiculo.placa}</p>
                <p className="text-sm text-muted-foreground">
                  {[veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(" · ")}
                </p>
              </div>
              <VeiculoBadge tipo={(veiculo as { tipo_veiculo?: string | null }).tipo_veiculo} />
            </Link>
          ))}
        </TabsContent>

        <TabsContent value="os" className="mt-4 space-y-2">
          {(osQuery.data ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma ordem de serviço registrada.</p>
          )}
          {osQuery.data?.map((os) => (
            <div
              key={os.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3"
            >
              <div>
                <p className="font-medium">OS {os.numero}</p>
                <p className="text-sm text-muted-foreground">{formatDate(os.data_abertura)}</p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={os.status} />
                <span className="text-sm font-semibold">{formatCurrency(os.total_geral ?? 0)}</span>
              </div>
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
