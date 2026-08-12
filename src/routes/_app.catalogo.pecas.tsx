import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/catalogo/pecas")({
  head: () => ({
    meta: [
      { title: "Estoque de peças | OficinaCalc Pro" },
      { name: "description", content: "Controle de estoque, custo e preço de venda das peças." },
      { property: "og:title", content: "Estoque de peças | OficinaCalc Pro" },
      { property: "og:description", content: "Controle de estoque, custo e preço de venda das peças." },
    ],
  }),
  component: () => <PlaceholderPage title="Estoque de peças" description="Controle de estoque, custo e preço de venda das peças." />,
});
