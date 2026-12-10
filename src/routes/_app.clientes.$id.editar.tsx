import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/PageHeader";
import { ClienteForm } from "@/components/clientes/ClienteForm";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/lib/supabase";
import type { Cliente } from "@/types/database";

export const Route = createFileRoute("/_app/clientes/$id/editar")({
  head: () => ({
    meta: [
      { title: "Editar cliente | OficinaCalc Pro" },
      { name: "description", content: "Atualize os dados cadastrais do cliente." },
      { property: "og:title", content: "Editar cliente | OficinaCalc Pro" },
      { property: "og:description", content: "Atualize os dados cadastrais do cliente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EditarClientePage,
  errorComponent: ({ error }) => <p role="alert">{error instanceof Error ? error.message : String(error)}</p>,
  notFoundComponent: () => <p>Cliente não encontrado.</p>,
});

function EditarClientePage() {
  const { id } = Route.useParams();
  const query = useQuery({
    queryKey: ["cliente", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("clientes").select("*").eq("id", id).single();
      if (error) throw new Error(error.message);
      return data as Cliente;
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Editar cliente"
        description={query.data?.nome}
        breadcrumbs={[
          { label: "Clientes", to: "/clientes" },
          { label: "Editar" },
        ]}
      />
      {query.isLoading && <Skeleton className="h-96 w-full" />}
      {query.data && <ClienteForm cliente={query.data} />}
      {query.error && <p className="text-sm text-destructive">{query.error.message}</p>}
    </div>
  );
}
