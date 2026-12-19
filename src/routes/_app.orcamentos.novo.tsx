import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { OrcamentoForm, type OrigemOSOrcamento } from "@/components/orcamentos/OrcamentoForm";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/orcamentos/novo")({
  head: () => ({
    meta: [
      { title: "Novo orçamento | OficinaCalc Pro" },
      { name: "description", content: "Montagem de orçamento com serviços e peças." },
      { property: "og:title", content: "Novo orçamento | OficinaCalc Pro" },
      { property: "og:description", content: "Montagem de orçamento com serviços e peças." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  // FEAT-ORC-OS-001: /orcamentos/novo?os=<id> — orçamento do diagnóstico de uma OS aberta
  validateSearch: (s: Record<string, unknown>): { os?: string } => (typeof s["os"] === "string" && s["os"] ? { os: s["os"] } : {}),
  component: NovoOrcamento,
});

function NovoOrcamento() {
  const { os } = Route.useSearch();
  const origem = useQuery({
    queryKey: ["orcamento-origem-os", os],
    enabled: !!os,
    queryFn: async () => {
      const { data, error } = await supabase.from("ordens_servico").select("id,numero,cliente_id,veiculo_id,observacoes,status").eq("id", os!).maybeSingle();
      if (error) throw new Error(error.message);
      return data as unknown as (OrigemOSOrcamento & { status: string }) | null;
    },
  });
  if (os && origem.isLoading) return <LoadingSkeleton cards={2} />;
  const o = origem.data;
  const invalida = os && (!o || !o.cliente_id || !o.veiculo_id);
  return (
    <div className="space-y-6">
      <PageHeader
        title={o ? `Orçamento da ${o.numero}` : "Novo orçamento"}
        description={o ? "Monte o diagnóstico: o cliente aprova item por item e os aprovados entram nesta OS." : "Selecione cliente, veículo e monte os itens do orçamento."}
        breadcrumbs={[{ label: "Orçamentos", to: "/orcamentos" }, { label: "Novo" }]}
      />
      {invalida ? (
        <p className="text-sm text-destructive">OS não encontrada ou sem cliente/veículo. Complete a OS antes de fazer o orçamento.</p>
      ) : (
        <OrcamentoForm key={o?.id ?? "novo"} origemOS={o ?? null} />
      )}
    </div>
  );
}
