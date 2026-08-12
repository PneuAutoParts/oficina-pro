import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/orcamentos/$id")({
  head: () => ({
    meta: [
      { title: "Orçamento | OficinaCalc Pro" },
      { name: "description", content: "Visualização detalhada do orçamento." },
      { property: "og:title", content: "Orçamento | OficinaCalc Pro" },
      { property: "og:description", content: "Visualização detalhada do orçamento." },
    ],
  }),
  component: () => <PlaceholderPage title="Orçamento" description="Visualização detalhada do orçamento." />,
});
