import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/shared/PlaceholderPage";

export const Route = createFileRoute("/_app/financeiro/notas-fiscais")({
  head: () => ({
    meta: [
      { title: "Notas fiscais | OficinaCalc Pro" },
      { name: "description", content: "Emissão e acompanhamento de NF-e e NFS-e." },
      { property: "og:title", content: "Notas fiscais | OficinaCalc Pro" },
      { property: "og:description", content: "Emissão e acompanhamento de NF-e e NFS-e." },
    ],
  }),
  component: () => <PlaceholderPage title="Notas fiscais" description="Emissão e acompanhamento de NF-e e NFS-e." />,
});
