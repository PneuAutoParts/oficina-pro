import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/financeiro/contas-receber")({
  head: () => ({
    meta: [
      { title: "Contas a receber | OficinaCalc Pro" },
      { name: "description", content: "Recebíveis da oficina por cliente e vencimento." },
      { property: "og:title", content: "Contas a receber | OficinaCalc Pro" },
      { property: "og:description", content: "Recebíveis da oficina por cliente e vencimento." },
    ],
  }),
  component: () => <PlaceholderPage title="Contas a receber" description="Recebíveis da oficina por cliente e vencimento." />,
});
