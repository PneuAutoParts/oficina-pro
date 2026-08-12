import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/clientes/")({
  head: () => ({
    meta: [
      { title: "Clientes | OficinaCalc Pro" },
      { name: "description", content: "Lista de clientes da oficina com histórico de atendimentos." },
      { property: "og:title", content: "Clientes | OficinaCalc Pro" },
      { property: "og:description", content: "Lista de clientes da oficina com histórico de atendimentos." },
    ],
  }),
  component: () => <PlaceholderPage title="Clientes" description="Lista de clientes da oficina com histórico de atendimentos." />,
});
