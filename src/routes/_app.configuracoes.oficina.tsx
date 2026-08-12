import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/configuracoes/oficina")({
  head: () => ({
    meta: [
      { title: "Configurações da oficina | OficinaCalc Pro" },
      { name: "description", content: "Dados cadastrais e parâmetros gerais da oficina." },
      { property: "og:title", content: "Configurações da oficina | OficinaCalc Pro" },
      { property: "og:description", content: "Dados cadastrais e parâmetros gerais da oficina." },
    ],
  }),
  component: () => <PlaceholderPage title="Configurações da oficina" description="Dados cadastrais e parâmetros gerais da oficina." />,
});
