import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/shared/PageHeader";
import { VeiculoForm } from "@/components/veiculos/VeiculoForm";

export const Route = createFileRoute("/_app/veiculos/novo")({
  validateSearch: (search: Record<string, unknown>) => ({
    cliente: typeof search['cliente'] === "string" ? (search['cliente'] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Novo veículo | OficinaCalc Pro" },
      { name: "description", content: "Cadastro de veículo com busca por placa." },
      { property: "og:title", content: "Novo veículo | OficinaCalc Pro" },
      { property: "og:description", content: "Cadastro de veículo com busca por placa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NovoVeiculoPage,
});

function NovoVeiculoPage() {
  const { cliente } = Route.useSearch();
  return (
    <div className="space-y-5">
      <PageHeader
        title="Novo veículo"
        description="Cadastro de veículo com busca por placa."
        breadcrumbs={[{ label: "Veículos", to: "/veiculos" }, { label: "Novo" }]}
      />
      <VeiculoForm clienteId={cliente} />
    </div>
  );
}
