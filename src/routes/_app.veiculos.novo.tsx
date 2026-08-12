import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/veiculos/novo")({
  head: () => ({
    meta: [
      { title: "Novo veículo | OficinaCalc Pro" },
      { name: "description", content: "Cadastro de veículo com busca por placa." },
      { property: "og:title", content: "Novo veículo | OficinaCalc Pro" },
      { property: "og:description", content: "Cadastro de veículo com busca por placa." },
    ],
  }),
  component: () => <PlaceholderPage title="Novo veículo" description="Cadastro de veículo com busca por placa." />,
});
