import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/financeiro/dre")({
  head: () => ({
    meta: [
      { title: "DRE | OficinaCalc Pro" },
      { name: "description", content: "Demonstrativo de resultado do exercício da oficina." },
      { property: "og:title", content: "DRE | OficinaCalc Pro" },
      { property: "og:description", content: "Demonstrativo de resultado do exercício da oficina." },
    ],
  }),
  component: () => <PlaceholderPage title="DRE" description="Demonstrativo de resultado do exercício da oficina." />,
});
