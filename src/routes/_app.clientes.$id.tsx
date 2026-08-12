import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/clientes/$id")({
  head: () => ({
    meta: [
      { title: "Detalhes do cliente | OficinaCalc Pro" },
      { name: "description", content: "Dados cadastrais, veículos e histórico do cliente." },
      { property: "og:title", content: "Detalhes do cliente | OficinaCalc Pro" },
      { property: "og:description", content: "Dados cadastrais, veículos e histórico do cliente." },
    ],
  }),
  component: () => <PlaceholderPage title="Detalhes do cliente" description="Dados cadastrais, veículos e histórico do cliente." />,
});
