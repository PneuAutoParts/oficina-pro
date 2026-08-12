import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/os/kanban")({
  head: () => ({
    meta: [
      { title: "Kanban de OS | OficinaCalc Pro" },
      { name: "description", content: "Ordens de serviço organizadas por status de execução." },
      { property: "og:title", content: "Kanban de OS | OficinaCalc Pro" },
      { property: "og:description", content: "Ordens de serviço organizadas por status de execução." },
    ],
  }),
  component: () => <PlaceholderPage title="Kanban de OS" description="Ordens de serviço organizadas por status de execução." />,
});
