import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/configuracoes/equipe")({
  head: () => ({
    meta: [
      { title: "Equipe | OficinaCalc Pro" },
      { name: "description", content: "Usuários, papéis e mecânicos da oficina." },
      { property: "og:title", content: "Equipe | OficinaCalc Pro" },
      { property: "og:description", content: "Usuários, papéis e mecânicos da oficina." },
    ],
  }),
  component: () => <PlaceholderPage title="Equipe" description="Usuários, papéis e mecânicos da oficina." />,
});
