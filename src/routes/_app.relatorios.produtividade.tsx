import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/relatorios/produtividade")({
  head: () => ({
    meta: [
      { title: "Produtividade | OficinaCalc Pro" },
      { name: "description", content: "Horas vendidas e eficiência por mecânico." },
      { property: "og:title", content: "Produtividade | OficinaCalc Pro" },
      { property: "og:description", content: "Horas vendidas e eficiência por mecânico." },
    ],
  }),
  component: () => <PlaceholderPage title="Produtividade" description="Horas vendidas e eficiência por mecânico." />,
});
