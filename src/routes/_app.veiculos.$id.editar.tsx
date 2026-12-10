import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/PageHeader";
import { VeiculoForm } from "@/components/veiculos/VeiculoForm";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/lib/supabase";
import type { Veiculo } from "@/types/database";

export const Route = createFileRoute("/_app/veiculos/$id/editar")({
  head: () => ({
    meta: [
      { title: "Editar veículo | OficinaCalc Pro" },
      { name: "description", content: "Atualize os dados técnicos e o vínculo do veículo." },
      { property: "og:title", content: "Editar veículo | OficinaCalc Pro" },
      {
        property: "og:description",
        content: "Atualize os dados técnicos e o vínculo do veículo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EditarVeiculoPage,
  errorComponent: ({ error }) => <p role="alert">{error instanceof Error ? error.message : String(error)}</p>,
  notFoundComponent: () => <p>Veículo não encontrado.</p>,
});

function EditarVeiculoPage() {
  const { id } = Route.useParams();
  const query = useQuery({
    queryKey: ["veiculo", "edit", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("veiculos").select("*").eq("id", id).single();
      if (error) throw new Error(error.message);
      return data as Veiculo;
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Editar veículo"
        description={query.data?.placa}
        breadcrumbs={[{ label: "Veículos", to: "/veiculos" }, { label: "Editar" }]}
      />
      {query.isLoading && <Skeleton className="h-96 w-full" />}
      {query.data && <VeiculoForm veiculo={query.data} />}
      {query.error && <p className="text-sm text-destructive">{query.error.message}</p>}
    </div>
  );
}
