import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/veiculos/")({
  head: () => ({
    meta: [
      { title: "Veículos | OficinaCalc Pro" },
      { name: "description", content: "Frota atendida pela oficina, diesel leve e linha leve." },
      { property: "og:title", content: "Veículos | OficinaCalc Pro" },
      { property: "og:description", content: "Frota atendida pela oficina, diesel leve e linha leve." },
    ],
  }),
  component: () => <PlaceholderPage title="Veículos" description="Frota atendida pela oficina, diesel leve e linha leve." />,
});
