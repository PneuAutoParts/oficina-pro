import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/configuracoes/custos")({
  head: () => ({
    meta: [
      { title: "Custos | OficinaCalc Pro" },
      { name: "description", content: "Custos fixos e cálculo do custo hora técnica." },
      { property: "og:title", content: "Custos | OficinaCalc Pro" },
      { property: "og:description", content: "Custos fixos e cálculo do custo hora técnica." },
    ],
  }),
  component: () => <PlaceholderPage title="Custos" description="Custos fixos e cálculo do custo hora técnica." />,
});
