import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/relatorios/os")({
  head: () => ({
    meta: [
      { title: "Relatório de OS | OficinaCalc Pro" },
      { name: "description", content: "Volume, prazos e status das ordens de serviço." },
      { property: "og:title", content: "Relatório de OS | OficinaCalc Pro" },
      { property: "og:description", content: "Volume, prazos e status das ordens de serviço." },
    ],
  }),
  component: () => <PlaceholderPage title="Relatório de OS" description="Volume, prazos e status das ordens de serviço." />,
});
