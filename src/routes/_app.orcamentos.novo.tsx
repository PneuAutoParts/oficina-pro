import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/orcamentos/novo")({
  head: () => ({
    meta: [
      { title: "Novo orçamento | OficinaCalc Pro" },
      { name: "description", content: "Montagem de orçamento com serviços e peças." },
      { property: "og:title", content: "Novo orçamento | OficinaCalc Pro" },
      { property: "og:description", content: "Montagem de orçamento com serviços e peças." },
    ],
  }),
  component: () => <PlaceholderPage title="Novo orçamento" description="Montagem de orçamento com serviços e peças." />,
});
