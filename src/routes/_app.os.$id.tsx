import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Wrench, Package, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { TimerButton } from "@/components/os/TimerButton";
import { STATUS_COLOR, STATUS_LABEL } from "@/components/os/OSCard";
import { useOrdem, useAtualizarStatusOS, faturarOS } from "@/hooks/useOrdens";
import type { OSStatus } from "@/hooks/useOrdens";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/os/$id")({
  head: () => ({
    meta: [
      { title: "Ordem de Serviço | OficinaCalc Pro" },
      { name: "description", content: "Serviços, peças, cronômetro de execução e faturamento da OS." },
      { property: "og:title", content: "Ordem de Serviço | OficinaCalc Pro" },
      { property: "og:description", content: "Serviços, peças, cronômetro de execução e faturamento da OS." },
    ],
  }),
  component: OSDetalhePage,
});

function OSDetalhePage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading } = useOrdem(id);
  const atualizarStatus = useAtualizarStatusOS();
  const [faturando, setFaturando] = useState(false);
  const [servicoAtivoId, setServicoAtivoId] = useState<string | null>(null);

  if (isLoading) return <LoadingSkeleton />;
  if (!data) return <div className="text-center py-20 text-muted-foreground">OS não encontrada.</div>;

  const { os, servicos, pecas } = data;

  const handleFaturar = async () => {
    setFaturando(true);
    try {
      await faturarOS(id, os);
      await atualizarStatus.mutateAsync({ id, status: "faturada" });
      qc.invalidateQueries({ queryKey: ["ordem", id] });
      toast.success("OS faturada! Título gerado em Contas a Receber.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao faturar");
    } finally { setFaturando(false); }
  };

  const proximosStatus: Partial<Record<OSStatus, OSStatus>> = {
    aberta: "em_execucao", em_execucao: "concluida", aguardando_peca: "em_execucao",
  };
  const proximo = proximosStatus[os.status];

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title={os.numero}
        breadcrumbs={[{ label: "OS", to: "/os" }, { label: os.numero }]}
        action={
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => navigate({ to: "/os" })}>
              <ArrowLeft className="mr-2 size-4" /> Voltar
            </Button>
            {proximo && (
              <Button
                onClick={() => atualizarStatus.mutate({ id, status: proximo })}
                disabled={atualizarStatus.isPending}
              >
                {os.status === "aberta" ? "Iniciar OS" : os.status === "aguardando_peca" ? "Retomar" : "Concluir OS"}
              </Button>
            )}
            {os.status === "em_execucao" && (
              <Button variant="outline" onClick={() => atualizarStatus.mutate({ id, status: "aguardando_peca" })}>
                Aguardando Peça
              </Button>
            )}
            {os.status === "concluida" && (
              <Button onClick={handleFaturar} disabled={faturando} className="bg-emerald-600 hover:bg-emerald-700">
                <DollarSign className="mr-2 size-4" /> {faturando ? "Faturando..." : "Faturar OS"}
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Status", value: <Badge className={`${STATUS_COLOR[os.status]} text-white`}>{STATUS_LABEL[os.status]}</Badge> },
          { label: "Cliente", value: os.clientes?.nome ?? "—" },
          { label: "Veículo", value: os.veiculos ? `${os.veiculos.placa} · ${os.veiculos.marca} ${os.veiculos.modelo}` : "—" },
          { label: "Abertura", value: new Date(os.data_abertura).toLocaleDateString("pt-BR") },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="p-3">
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <div className="mt-0.5 text-sm font-medium">{item.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Wrench className="size-4" /> Serviços ({servicos.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border">
          {servicos.length === 0 && <p className="text-sm text-muted-foreground py-4">Nenhum serviço.</p>}
          {servicos.map((s) => {
            const temOutroAtivo = !!(servicoAtivoId && servicoAtivoId !== s.id);
            return (
              <div key={s.id} className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-sm">{s.nome_servico}</p>
                  <p className="text-xs text-muted-foreground">
                    Est: {s.tempo_estimado}h · {s.valor_unitario.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </p>
                </div>
                <TimerButton
                  servico={s} osId={id} temOutroAtivo={temOutroAtivo}
                  onIniciar={() => setServicoAtivoId(s.id)}
                />
              </div>
            );
          })}
        </CardContent>
      </Card>

      {pecas.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Package className="size-4" /> Peças ({pecas.length})</CardTitle></CardHeader>
          <CardContent className="divide-y divide-border">
            {pecas.map((p) => (
              <div key={p.id} className="py-2 flex items-center justify-between text-sm">
                <span>{p.nome_peca} × {p.quantidade}</span>
                <span className="font-medium">{p.subtotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Mão de Obra", value: os.total_mao_obra },
            { label: "Peças", value: os.total_pecas },
            { label: "Desconto", value: -os.desconto },
            { label: "Total Geral", value: os.total_geral },
          ].map((item) => (
            <div key={item.label}>
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className="text-sm font-semibold">{item.value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
