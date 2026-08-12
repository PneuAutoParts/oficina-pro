import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/os/$id")({
  head: () => ({
    meta: [
      { title: "Detalhes da OS | OficinaCalc Pro" },
      { name: "description", content: "Serviços, peças, timer de execução e histórico da OS." },
      { property: "og:title", content: "Detalhes da OS | OficinaCalc Pro" },
      { property: "og:description", content: "Serviços, peças, timer de execução e histórico da OS." },
    ],
  }),
  component: () => <PlaceholderPage title="Detalhes da OS" description="Serviços, peças, timer de execução e histórico da OS." />,
});
