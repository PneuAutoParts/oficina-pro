import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/configuracoes/precificacao")({
  head: () => ({
    meta: [
      { title: "Precificação | OficinaCalc Pro" },
      { name: "description", content: "Markup de peças e margem de lucro desejada." },
      { property: "og:title", content: "Precificação | OficinaCalc Pro" },
      { property: "og:description", content: "Markup de peças e margem de lucro desejada." },
    ],
  }),
  component: () => <PlaceholderPage title="Precificação" description="Markup de peças e margem de lucro desejada." />,
});
