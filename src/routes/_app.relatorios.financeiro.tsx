import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/relatorios/financeiro")({
  head: () => ({
    meta: [
      { title: "Relatório financeiro | OficinaCalc Pro" },
      { name: "description", content: "Faturamento, custos e margem por período." },
      { property: "og:title", content: "Relatório financeiro | OficinaCalc Pro" },
      { property: "og:description", content: "Faturamento, custos e margem por período." },
    ],
  }),
  component: () => <PlaceholderPage title="Relatório financeiro" description="Faturamento, custos e margem por período." />,
});
