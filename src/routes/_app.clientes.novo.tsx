import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/shared/PageHeader";
import { ClienteForm } from "@/components/clientes/ClienteForm";

export const Route = createFileRoute("/_app/clientes/novo")({
  head: () => ({
    meta: [
      { title: "Novo cliente | OficinaCalc Pro" },
      { name: "description", content: "Cadastro de cliente pessoa física ou jurídica." },
      { property: "og:title", content: "Novo cliente | OficinaCalc Pro" },
      { property: "og:description", content: "Cadastro de cliente pessoa física ou jurídica." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NovoClientePage,
});

function NovoClientePage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Novo cliente"
        description="Cadastro de cliente pessoa física ou jurídica."
        breadcrumbs={[{ label: "Clientes", to: "/clientes" }, { label: "Novo" }]}
      />
      <ClienteForm />
    </div>
  );
}
