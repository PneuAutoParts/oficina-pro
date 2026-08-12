import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/financeiro/contas-pagar")({
  head: () => ({
    meta: [
      { title: "Contas a pagar | OficinaCalc Pro" },
      { name: "description", content: "Despesas e fornecedores com controle de vencimento." },
      { property: "og:title", content: "Contas a pagar | OficinaCalc Pro" },
      { property: "og:description", content: "Despesas e fornecedores com controle de vencimento." },
    ],
  }),
  component: () => <PlaceholderPage title="Contas a pagar" description="Despesas e fornecedores com controle de vencimento." />,
});
