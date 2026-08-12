import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/clientes/novo")({
  head: () => ({
    meta: [
      { title: "Novo cliente | OficinaCalc Pro" },
      { name: "description", content: "Cadastro de cliente pessoa física ou jurídica." },
      { property: "og:title", content: "Novo cliente | OficinaCalc Pro" },
      { property: "og:description", content: "Cadastro de cliente pessoa física ou jurídica." },
    ],
  }),
  component: () => <PlaceholderPage title="Novo cliente" description="Cadastro de cliente pessoa física ou jurídica." />,
});
