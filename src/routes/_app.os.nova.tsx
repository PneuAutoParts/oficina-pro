import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/os/nova")({
  head: () => ({
    meta: [
      { title: "Nova OS | OficinaCalc Pro" },
      { name: "description", content: "Abertura de ordem de serviço." },
      { property: "og:title", content: "Nova OS | OficinaCalc Pro" },
      { property: "og:description", content: "Abertura de ordem de serviço." },
    ],
  }),
  component: () => <PlaceholderPage title="Nova OS" description="Abertura de ordem de serviço." />,
});
