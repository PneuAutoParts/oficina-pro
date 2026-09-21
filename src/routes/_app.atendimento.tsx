import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Clock, CheckCircle, Package, Truck, Car, ArrowRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { supabase } from "@/lib/supabase";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/_app/atendimento")({
  head: () => ({ meta: [{ title: "Atendimento | OficinaCalc Pro" }] }),
  component: AtendimentoPage,
});

const STATUS_COR: Record<string, string> = {
  aberta: "bg-slate-500", em_execucao: "bg-blue-500",
  aguardando_peca: "bg-amber-500", concluida: "bg-emerald-500",
};
const STATUS_LABEL: Record<string, string> = {
  aberta: "Aberta", em_execucao: "Em Execução",
  aguardando_peca: "Aguard. Peça", concluida: "Concluída",
};

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function AtendimentoPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["atendimento-dia"],
    queryFn: async () => {
      const hoje = new Date();
      const inicioDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).toISOString();
      const fimDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 23, 59, 59).toISOString();

      // OS abertas hoje
      const { data: abertas } = await supabase
        .from("ordens_servico")
        .select("*, clientes(id,nome,telefone), veiculos(id,placa,marca,modelo,is_diesel_leve)")
        .in("status", ["aberta", "em_execucao", "aguardando_peca"])
        .order("data_abertura", { ascending: true });

      // OS concluídas hoje
      const { data: concluidas } = await supabase
        .from("ordens_servico")
        .select("id, numero, total_geral, clientes(nome)")
        .eq("status", "concluida")
        .gte("data_conclusao", inicioDia)
        .lte("data_conclusao", fimDia);

      // OS atrasadas (data_prevista < hoje e não concluída)
      const { data: atrasadas } = await supabase
        .from("ordens_servico")
        .select("id, numero, data_prevista, clientes(nome), veiculos(placa,modelo)")
        .lt("data_prevista", new Date().toISOString())
        .not("status", "in", "(concluida,faturada,cancelada)");

      // Serviços pendentes (fila de trabalho)
      const { data: servicos } = await supabase
        .from("os_servicos")
        .select("id, nome_servico, status, tempo_estimado, os_id, ordens_servico(numero, status, clientes(nome))")
        .in("status", ["pendente", "em_execucao", "pausado"])
        .order("ordem", { ascending: true })
        .limit(20);

      // Contas vencendo hoje
      const hoje_ = hoje.toISOString().split("T")[0];
      const { data: vencendoHoje } = await supabase
        .from("contas_receber")
        .select("id, numero_documento, valor_saldo, clientes(nome)")
        .eq("data_vencimento", hoje_)
        .not("status", "in", "(pago,cancelado)");

      return {
        abertas: (abertas ?? []) as Record<string, unknown>[],
        concluidas: concluidas ?? [],
        atrasadas: atrasadas ?? [],
        servicos: (servicos ?? []) as Record<string, unknown>[],
        vencendoHoje: vencendoHoje ?? [],
      };
    },
    refetchInterval: 60000, // Atualiza a cada 1 minuto
  });

  if (isLoading) return <LoadingSkeleton />;
  const d = data!;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Painel de Atendimento"
        description={`Visão operacional do dia — ${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}`}
        breadcrumbs={[{ label: "Atendimento" }]}
        action={
          <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries({ queryKey: ["atendimento-dia"] })}>
            <RefreshCw className="mr-2 size-3" /> Atualizar
          </Button>
        }
      />

      {/* Resumo do dia */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "OS em Aberto", value: d.abertas.length, color: "text-blue-400", icon: Clock },
          { label: "Concluídas Hoje", value: d.concluidas.length, color: "text-emerald-400", icon: CheckCircle },
          { label: "Atrasadas", value: d.atrasadas.length, color: "text-red-400", icon: AlertTriangle },
          { label: "Vence Hoje", value: d.vencendoHoje.length, color: "text-amber-400", icon: Package },
        ].map((c) => (
          <Card key={c.label} className={c.value > 0 && c.color === "text-red-400" ? "border-red-500/30" : ""}>
            <CardContent className="p-4 flex items-center gap-3">
              <c.icon className={`size-7 ${c.color} shrink-0`} />
              <div>
                <p className="text-xs text-muted-foreground">{c.label}</p>
                <p className={`text-2xl font-bold ${c.color}`}>{c.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Alertas */}
      {d.atrasadas.length > 0 && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 space-y-2">
          <p className="text-sm font-semibold text-red-400 flex items-center gap-2">
            <AlertTriangle className="size-4" /> {d.atrasadas.length} OS atrasada(s)
          </p>
          <div className="space-y-1">
            {d.atrasadas.map((os) => (
              <div key={os.id as string} className="flex items-center justify-between text-sm">
                <span className="text-red-300">{os.numero as string} — {(os.clientes as Record<string, string>)?.nome}</span>
                <Button size="sm" variant="ghost" className="text-red-400 h-6 text-xs"
                  onClick={() => navigate({ to: "/os/$id", params: { id: os.id as string } })}>
                  Ver OS <ArrowRight className="ml-1 size-3" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {d.vencendoHoje.length > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
          <p className="text-sm font-semibold text-amber-400 flex items-center gap-2">
            <Clock className="size-4" /> {d.vencendoHoje.length} título(s) vencendo hoje
          </p>
          <div className="space-y-1">
            {d.vencendoHoje.map((t) => (
              <div key={t.id as string} className="flex items-center justify-between text-sm">
                <span className="text-amber-300">
                  {(t.clientes as Record<string, string>)?.nome} — {moeda(t.valor_saldo as number)}
                </span>
                <Button size="sm" variant="ghost" className="text-amber-400 h-6 text-xs"
                  onClick={() => navigate({ to: "/financeiro/contas-receber" })}>
                  Receber <ArrowRight className="ml-1 size-3" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* OS em aberto */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center justify-between">
              <span>OS em Andamento ({d.abertas.length})</span>
              <Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate({ to: "/os" })}>
                Ver Kanban <ArrowRight className="ml-1 size-3" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {d.abertas.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma OS em aberto.</p>
            )}
            {d.abertas.map((os) => {
              const v = os.veiculos as Record<string, unknown>;
              return (
                <div key={os.id as string}
                  className="py-3 flex items-center justify-between cursor-pointer hover:bg-muted/30 -mx-2 px-2 rounded transition-colors"
                  onClick={() => navigate({ to: "/os/$id", params: { id: os.id as string } })}>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{os.numero as string}</span>
                      <Badge className={`${STATUS_COR[os.status as string] ?? "bg-slate-500"} text-white text-xs`}>
                        {STATUS_LABEL[os.status as string] ?? os.status as string}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {(os.clientes as Record<string, string>)?.nome}
                    </p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      {v?.is_diesel_leve ? <Truck className="size-3 text-amber-400" /> : <Car className="size-3 text-emerald-400" />}
                      {v?.placa as string} · {v?.modelo as string}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-sm">{moeda(os.total_geral as number)}</p>
                    <p className="text-xs text-muted-foreground">{(os.tempo_total_estimado as number)?.toFixed(1)}h est.</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Fila de serviços */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Fila de Serviços ({d.servicos.length})</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {d.servicos.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhum serviço pendente.</p>
            )}
            {d.servicos.map((s) => {
              const os = s.ordens_servico as Record<string, unknown>;
              const statusServico = s.status as string;
              return (
                <div key={s.id as string}
                  className="py-3 flex items-center justify-between cursor-pointer hover:bg-muted/30 -mx-2 px-2 rounded transition-colors"
                  onClick={() => navigate({ to: "/os/$id", params: { id: s.os_id as string } })}>
                  <div>
                    <p className="font-medium text-sm">{s.nome_servico as string}</p>
                    <p className="text-xs text-muted-foreground">
                      {(os?.clientes as Record<string, string>)?.nome} · {os?.numero as string}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{(s.tempo_estimado as number)?.toFixed(1)}h</span>
                    <Badge variant="outline" className={`text-xs ${
                      statusServico === "em_execucao" ? "text-blue-400 border-blue-400" :
                      statusServico === "pausado" ? "text-amber-400 border-amber-400" :
                      "text-muted-foreground"
                    }`}>
                      {statusServico === "em_execucao" ? "Em execução" :
                       statusServico === "pausado" ? "Pausado" : "Pendente"}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Concluídas hoje */}
      {d.concluidas.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <CheckCircle className="size-4 text-emerald-400" />
              Concluídas Hoje ({d.concluidas.length}) — {moeda(d.concluidas.reduce((s, c) => s + (c.total_geral as number ?? 0), 0))}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {d.concluidas.map((os) => (
                <button key={os.id as string}
                  onClick={() => navigate({ to: "/os/$id", params: { id: os.id as string } })}
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-sm hover:bg-emerald-500/20 transition-colors text-left">
                  <span className="font-medium text-emerald-400">{os.numero as string}</span>
                  <span className="text-muted-foreground ml-2">{(os.clientes as Record<string, string>)?.nome}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
