import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/catalogo/servicos")({
  head: () => ({
    meta: [
      { title: "Catálogo de serviços | OficinaCalc Pro" },
      { name: "description", content: "Serviços padronizados com tempo e valor sugerido." },
      { property: "og:title", content: "Catálogo de serviços | OficinaCalc Pro" },
      { property: "og:description", content: "Serviços padronizados com tempo e valor sugerido." },
    ],
  }),
  component: () => <PlaceholderPage title="Catálogo de serviços" description="Serviços padronizados com tempo e valor sugerido." />,
});
