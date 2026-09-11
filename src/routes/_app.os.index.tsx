import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { OSCard } from "@/components/os/OSCard";
import { useOrdensKanban } from "@/hooks/useOrdens";
import type { OSStatus, OSRow } from "@/hooks/useOrdens";

export const Route = createFileRoute("/_app/os/")({
  head: () => ({
    meta: [
      { title: "Ordens de Serviço | OficinaCalc Pro" },
      { name: "description", content: "Kanban de ordens de serviço por status de execução." },
      { property: "og:title", content: "Ordens de Serviço | OficinaCalc Pro" },
      { property: "og:description", content: "Kanban de ordens de serviço por status de execução." },
    ],
  }),
  component: OSKanbanPage,
});

const COLUNAS: OSStatus[] = ["aberta", "em_execucao", "aguardando_peca", "concluida", "faturada"];
const COLUNA_LABEL: Record<OSStatus, string> = {
  aberta: "Abertas", em_execucao: "Em Execução", aguardando_peca: "Aguardando Peça",
  concluida: "Concluídas", faturada: "Faturadas", cancelada: "Canceladas",
};

function OSKanbanPage() {
  const { data, isLoading } = useOrdensKanban();
  if (isLoading) return <LoadingSkeleton />;
  const rows = data ?? [];
  const porStatus = (status: OSStatus): OSRow[] => rows.filter((r) => r.status === status);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Ordens de Serviço"
        description={`${rows.length} OS ativas`}
        breadcrumbs={[{ label: "OS" }]}
        action={
          <Link to="/os/nova">
            <Button><Plus className="mr-2 size-4" /> Nova OS</Button>
          </Link>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 overflow-x-auto">
        {COLUNAS.map((status) => {
          const cards = porStatus(status);
          return (
            <div key={status} className="min-w-[240px] space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-medium text-muted-foreground">{COLUNA_LABEL[status]}</h3>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{cards.length}</span>
              </div>
              <div className="space-y-2 min-h-[100px]">
                {cards.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">Nenhuma OS</p>
                ) : (
                  cards.map((os) => <OSCard key={os.id} os={os} />)
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
