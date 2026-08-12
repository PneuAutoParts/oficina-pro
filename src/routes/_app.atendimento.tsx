import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/atendimento")({
  head: () => ({
    meta: [
      { title: "Atendimento | OficinaCalc Pro" },
      { name: "description", content: "Painel operacional do dia com fila de veículos e prioridades." },
      { property: "og:title", content: "Atendimento | OficinaCalc Pro" },
      { property: "og:description", content: "Painel operacional do dia com fila de veículos e prioridades." },
    ],
  }),
  component: () => <PlaceholderPage title="Atendimento" description="Painel operacional do dia com fila de veículos e prioridades." />,
});
