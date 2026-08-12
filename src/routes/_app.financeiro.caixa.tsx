import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/financeiro/caixa")({
  head: () => ({
    meta: [
      { title: "Caixa | OficinaCalc Pro" },
      { name: "description", content: "Movimentações de entrada e saída e fechamento diário." },
      { property: "og:title", content: "Caixa | OficinaCalc Pro" },
      { property: "og:description", content: "Movimentações de entrada e saída e fechamento diário." },
    ],
  }),
  component: () => <PlaceholderPage title="Caixa" description="Movimentações de entrada e saída e fechamento diário." />,
});
