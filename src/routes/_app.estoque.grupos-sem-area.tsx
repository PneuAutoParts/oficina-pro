// FEAT-PECA-002 — grupos (categorias) sem área: o gestor atribui a área (grava em grupo_area).
// Nada é inventado: grupo que não estava na aba GRUPOS E AREAS fica "Sem área" até alguém decidir.
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAreas, useAtribuirArea, useGruposSemArea } from "@/hooks/useTaxonomiaPecas";

export const Route = createFileRoute("/_app/estoque/grupos-sem-area")({
  head: () => ({ meta: [{ title: "Grupos sem área | OficinaCalc Pro" }] }),
  component: GruposSemAreaPage,
});

function GruposSemAreaPage() {
  const grupos = useGruposSemArea();
  const areas = useAreas();
  const atribuir = useAtribuirArea();
  const [escolha, setEscolha] = useState<Record<string, string>>({});
  const total = (grupos.data ?? []).reduce((s, g) => s + Number(g.pecas), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Grupos sem área"
        description="Grupos de peças que não têm área na aba GRUPOS E AREAS. Escolha a área de cada um (o nome do grupo não muda)."
        breadcrumbs={[{ label: "Estoque" }, { label: "Grupos sem área" }]}
      />
      {grupos.isLoading ? <Skeleton className="h-40 w-full" /> : !grupos.data?.length ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Todos os grupos com peças têm área.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{grupos.data.length} grupo(s) · {total} peça(s) ativas sem área. Peças sem grupo não aparecem aqui.</p>
          <ul className="space-y-2">
            {grupos.data.map((g) => (
              <li key={g.categoria} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
                <div>
                  <p className="font-medium">{g.categoria}</p>
                  <p className="text-xs text-muted-foreground">{Number(g.pecas)} peça(s)</p>
                </div>
                <div className="flex gap-2">
                  <Select value={escolha[g.categoria] ?? ""} onValueChange={(v) => setEscolha((e) => ({ ...e, [g.categoria]: v }))}>
                    <SelectTrigger className="h-9 w-60" aria-label={`Área de ${g.categoria}`}><SelectValue placeholder="Escolha a área" /></SelectTrigger>
                    <SelectContent>
                      {(areas.data ?? []).map((a) => <SelectItem key={a.id} value={a.id}>{a.ordem}. {a.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button size="sm" disabled={!escolha[g.categoria] || atribuir.isPending}
                    onClick={() => atribuir.mutate({ categoria: g.categoria, areaId: escolha[g.categoria]! })}>
                    {atribuir.isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Salvar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
