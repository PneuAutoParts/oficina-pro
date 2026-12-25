import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { VeiculoBadge } from "@/components/shared/VeiculoBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/lib/supabase";
import { categoriaVeiculoLabel, titleCase } from "@/lib/placa";
import type { Veiculo } from "@/types/database";

export const Route = createFileRoute("/_app/veiculos/$id/")({
  head: () => ({
    meta: [
      { title: "Detalhes do veículo | OficinaCalc Pro" },
      { name: "description", content: "Dados técnicos e vínculo do veículo com o cliente." },
      { property: "og:title", content: "Detalhes do veículo | OficinaCalc Pro" },
      {
        property: "og:description",
        content: "Dados técnicos e vínculo do veículo com o cliente.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VeiculoDetalhePage,
  errorComponent: ({ error }) => <p role="alert">{error instanceof Error ? error.message : String(error)}</p>,
  notFoundComponent: () => <p>Veículo não encontrado.</p>,
});

type Row = Veiculo & { clientes: { id: string; nome: string } | null };

function Campo({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm">{value === null || value === undefined || value === "" ? "—" : value}</p>
    </div>
  );
}

function VeiculoDetalhePage() {
  const { id } = Route.useParams();

  const query = useQuery({
    queryKey: ["veiculo", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("veiculos")
        .select("*, clientes(id,nome)")
        .eq("id", id)
        .single();
      if (error) throw new Error(error.message);
      return data as unknown as Row;
    },
  });

  const veiculo = query.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title={veiculo?.placa ?? "Veículo"}
        description={[veiculo?.marca, veiculo?.modelo].filter(Boolean).join(" ") || undefined}
        breadcrumbs={[{ label: "Veículos", to: "/veiculos" }, { label: "Detalhes" }]}
        action={
          <Button asChild variant="outline">
            <Link to="/veiculos/$id/editar" params={{ id }}>
              <Pencil className="mr-2 size-4" /> Editar
            </Link>
          </Button>
        }
      />

      {query.isLoading && <Skeleton className="h-72 w-full" />}
      {query.error && <p className="text-sm text-destructive">{query.error.message}</p>}

      {veiculo && (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle className="text-base">Dados do veículo</CardTitle>
            <VeiculoBadge tipo={(veiculo as { tipo_veiculo?: string | null }).tipo_veiculo} />
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <Campo label="Placa" value={veiculo.placa} />
            <Campo label="Marca" value={veiculo.marca} />
            <Campo label="Modelo" value={veiculo.modelo} />
            <Campo label="Ano fabricação" value={veiculo.ano} />
            <Campo label="Ano modelo" value={veiculo.ano_modelo} />
            <Campo label="Cor" value={veiculo.cor} />
            <Campo
              label="Combustível"
              value={veiculo.combustivel ? titleCase(veiculo.combustivel) : null}
            />
            <Campo
              label="Categoria"
              value={veiculo.categoria ? categoriaVeiculoLabel(veiculo.categoria) : null}
            />
            <Campo label="Quilometragem" value={veiculo.quilometragem} />
            <Campo label="RENAVAM" value={veiculo.renavam} />
            <Campo label="Chassi" value={veiculo.chassi} />
            <div>
              <p className="text-xs text-muted-foreground">Cliente</p>
              {veiculo.clientes ? (
                <Link
                  to="/clientes/$id"
                  params={{ id: veiculo.clientes.id }}
                  className="text-sm text-primary hover:underline"
                >
                  {veiculo.clientes.nome}
                </Link>
              ) : (
                <p className="text-sm">—</p>
              )}
            </div>
            <div className="sm:col-span-3">
              <Campo label="Observações" value={veiculo.observacoes} />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
