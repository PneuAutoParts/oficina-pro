import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/shared/PageHeader";
import { OrcamentoForm } from "@/components/orcamentos/OrcamentoForm";

export const Route = createFileRoute("/_app/orcamentos/novo")({
  head: () => ({
    meta: [
      { title: "Novo orçamento | OficinaCalc Pro" },
      { name: "description", content: "Montagem de orçamento com serviços e peças." },
      { property: "og:title", content: "Novo orçamento | OficinaCalc Pro" },
      { property: "og:description", content: "Montagem de orçamento com serviços e peças." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NovoOrcamento,
});

function NovoOrcamento() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Novo orçamento"
        description="Selecione cliente, veículo e monte os itens do orçamento."
        breadcrumbs={[{ label: "Orçamentos", to: "/orcamentos" }, { label: "Novo" }]}
      />
      <OrcamentoForm />
    </div>
  );
}
