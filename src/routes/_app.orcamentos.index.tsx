import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/orcamentos/")({
  head: () => ({
    meta: [
      { title: "Orçamentos | OficinaCalc Pro" },
      { name: "description", content: "Orçamentos emitidos, aprovados e recusados." },
      { property: "og:title", content: "Orçamentos | OficinaCalc Pro" },
      { property: "og:description", content: "Orçamentos emitidos, aprovados e recusados." },
    ],
  }),
  component: () => <PlaceholderPage title="Orçamentos" description="Orçamentos emitidos, aprovados e recusados." />,
});
