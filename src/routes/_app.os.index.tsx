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
  aberta: "Abertas",
  em_execucao: "Em Execução",
  aguardando_peca: "Aguardando Peça",
  concluida: "Concluídas",
  faturada: "Faturadas",
  cancelada: "Canceladas",
};

const COLUNA_COR: Record<OSStatus, string> = {
  aberta: "border-slate-500",
  em_execucao: "border-blue-500",
  aguardando_peca: "border-amber-500",
  concluida: "border-emerald-500",
  faturada: "border-purple-500",
  cancelada: "border-red-500",
};

function OSKanbanPage() {
  const { data, isLoading, error } = useOrdensKanban();

  if (isLoading) return <LoadingSkeleton />;

  if (error) return (
    <div className="text-center py-20 text-destructive text-sm">
      Erro ao carregar OS: {(error as Error).message}
    </div>
  );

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
            <Button>
              <Plus className="mr-2 size-4" /> Nova OS
            </Button>
          </Link>
        }
      />

      {/* Kanban — scroll horizontal no mobile */}
      <div className="flex gap-4 overflow-x-auto pb-4 -mx-4 px-4 sm:mx-0 sm:px-0">
        {COLUNAS.map((status) => {
          const cards = porStatus(status);
          return (
            <div
              key={status}
              className={`flex-shrink-0 w-64 flex flex-col gap-2`}
            >
              {/* Cabeçalho da coluna */}
              <div className={`flex items-center justify-between px-2 py-1.5 rounded-t-lg border-t-2 bg-muted/40 ${COLUNA_COR[status]}`}>
                <h3 className="text-sm font-medium">{COLUNA_LABEL[status]}</h3>
                <span className="rounded-full bg-background/60 px-2 py-0.5 text-xs font-semibold">
                  {cards.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex flex-col gap-2 min-h-[120px] rounded-b-lg bg-muted/20 p-2">
                {cards.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    Nenhuma OS
                  </p>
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
