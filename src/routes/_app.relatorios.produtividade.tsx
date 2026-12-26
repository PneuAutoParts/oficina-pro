import { useState } from "react";
import { fetchAll } from "@/lib/fetchAll";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Zap, Clock, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { supabase } from "@/lib/supabase";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_app/relatorios/produtividade")({
  head: () => ({ meta: [{ title: "Relatório de Produtividade | OficinaCalc Pro" }] }),
  component: RelatorioProdutividadePage,
});

interface PorMecanico { colaborador_id: string | null; nome: string; os: number; servicos: number; valor: number; horas_estimadas: number; horas_reais: number; servicos_com_tempo: number; horas_estimadas_com_tempo: number }
const fmtH = (h: number) => `${h.toFixed(1)}h`;
const pct = (v: number) => `${v.toFixed(0)}%`;

function getPeriodos() {
  const hoje = new Date();
  return {
    inicioMes: new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().slice(0, 10),
    hoje: hoje.toISOString().slice(0, 10),
  };
}

function RelatorioProdutividadePage() {
  const pr = getPeriodos();
  const [dataInicio, setDataInicio] = useState(pr.inicioMes);
  const [dataFim, setDataFim] = useState(pr.hoje);
  const [periodo, setPeriodo] = useState("mes_atual");

  function aplicarPeriodo(p: string) {
    setPeriodo(p);
    const hoje = new Date();
    if (p === "mes_atual") {
      setDataInicio(new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().slice(0, 10));
      setDataFim(hoje.toISOString().slice(0, 10));
    } else if (p === "mes_anterior") {
      setDataInicio(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1).toISOString().slice(0, 10));
      setDataFim(new Date(hoje.getFullYear(), hoje.getMonth(), 0).toISOString().slice(0, 10));
    }
  }

  const { data, isLoading } = useQuery({
    queryKey: ["relatorio-produtividade", dataInicio, dataFim],
    queryFn: async () => {
      // OS com serviços do período
      const servicos = await fetchAll((de, ate) =>
        supabase
          .from("os_servicos")
          .select("nome_servico, tempo_estimado, tempo_real, status, os_id, ordens_servico!inner(data_abertura, status, mecanico_id)")
          .gte("ordens_servico.data_abertura" as never, dataInicio)
          .lte("ordens_servico.data_abertura" as never, dataFim + "T23:59:59")
          .not("tempo_real", "is", null)
          .order("id")
          .range(de, ate),
      );

      const rows = (servicos ?? []) as Array<{
        nome_servico: string; tempo_estimado: number; tempo_real: number; status: string;
        os_id: string; ordens_servico: { data_abertura: string; status: string; mecanico_id: string | null } | null;
      }>;

      // Total geral
      const totalEst = rows.reduce((s, r) => s + (r.tempo_estimado ?? 0), 0);
      const totalReal = rows.reduce((s, r) => s + (r.tempo_real ?? 0), 0);
      // eficiência = estimado ÷ real (100% = fez no tempo previsto; acima de 100% = mais rápido)
      const eficiencia = totalReal > 0 ? (totalEst / totalReal) * 100 : 0;
      const concluidos = rows.filter((r) => r.status === "concluido").length;
      const desvios = rows.filter((r) => r.tempo_real > r.tempo_estimado * 1.2).length;

      // Serviços com maior desvio
      const comDesvio = rows
        .filter((r) => r.status === "concluido" && r.tempo_estimado > 0)
        .map((r) => ({ nome: r.nome_servico, est: r.tempo_estimado, real: r.tempo_real, desvio: ((r.tempo_real - r.tempo_estimado) / r.tempo_estimado) * 100 }))
        .sort((a, b) => b.desvio - a.desvio)
        .slice(0, 10);

      // Top serviços por volume
      const volumePorServico: Record<string, number> = {};
      for (const r of rows) volumePorServico[r.nome_servico] = (volumePorServico[r.nome_servico] ?? 0) + 1;
      const topServicos = Object.entries(volumePorServico)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      // produtividade por mecânico: equipe marcada na OS (com rateio) ou quem usou o cronômetro
      const { data: mec, error: errMec } = await (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(
        "relatorio_produtividade_mecanicos", { p_inicio: dataInicio, p_fim: dataFim });
      if (errMec) throw new Error(errMec.message);
      const porMecanico = ((mec ?? []) as PorMecanico[]).map((m) => ({ ...m, servicos: Number(m.servicos), valor: Number(m.valor),
        horas_estimadas: Number(m.horas_estimadas), horas_reais: Number(m.horas_reais), horas_estimadas_com_tempo: Number(m.horas_estimadas_com_tempo) }));

      return { totalEst, totalReal, eficiencia, concluidos, desvios, comDesvio, topServicos, totalServicos: rows.length, porMecanico };
    },
  });

  function exportarCSV() {
    if (!data?.comDesvio.length) return;
    const lines = ["Serviço;T.Estimado;T.Real;Desvio%", ...data.comDesvio.map((r) => `${r.nome};${r.est.toFixed(1)};${r.real.toFixed(1)};${r.desvio.toFixed(0)}`)];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "relatorio_produtividade.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  if (isLoading) return <LoadingSkeleton />;
  const d = data!;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatório de Produtividade"
        description="Por mecânico, eficiência, desvios de tempo e volume de serviços"
        breadcrumbs={[{ label: "Relatórios" }, { label: "Produtividade" }]}
        action={
          <Button variant="outline" onClick={exportarCSV} disabled={!data?.comDesvio.length}>
            <Download className="mr-2 size-4" /> Exportar CSV
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <Select value={periodo} onValueChange={aplicarPeriodo}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="mes_atual">Mês atual</SelectItem>
            <SelectItem value="mes_anterior">Mês anterior</SelectItem>
            <SelectItem value="custom">Personalizado</SelectItem>
          </SelectContent>
        </Select>
        {periodo === "custom" && (
          <>
            <Input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="w-44" />
            <Input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="w-44" />
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Serviços Executados", value: `${d.concluidos}`, icon: User, color: "text-blue-400" },
          { label: "Horas Estimadas", value: fmtH(d.totalEst), icon: Clock, color: "text-muted-foreground" },
          { label: "Horas Reais", value: fmtH(d.totalReal), icon: Clock, color: "text-muted-foreground" },
          { label: "Eficiência", value: pct(d.eficiencia), icon: Zap, color: d.eficiencia >= 80 ? "text-success" : d.eficiencia >= 60 ? "text-warning" : "text-danger" },
        ].map((c) => (
          <Card key={c.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <c.icon className={`size-6 ${c.color} shrink-0`} />
              <div>
                <p className="text-xs text-muted-foreground">{c.label}</p>
                <p className={`text-lg font-bold ${c.color}`}>{c.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {d.desvios > 0 && (
        <div className="rounded-lg border border-warning-strong/30 bg-warning-strong/10 px-4 py-3">
          <p className="text-sm text-warning font-medium">
            ⚠️ {d.desvios} serviço(s) com desvio acima de 20% do tempo estimado
          </p>
        </div>
      )}

      {/* produtividade por mecânico (equipe marcada na OS, com rateio; ou quem usou o cronômetro) */}
      <Card data-testid="prod-mecanicos">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Por mecânico</CardTitle>
          <p className="text-xs text-muted-foreground">OS concluídas ou faturadas no período. Conta a equipe marcada em cada serviço da OS (dividida pelo rateio); sem equipe marcada, vale quem usou o cronômetro. Marcar a equipe é opcional.</p>
        </CardHeader>
        <CardContent>
          {d.porMecanico.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma OS concluída no período.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mecânico</TableHead><TableHead className="text-right">OS</TableHead><TableHead className="text-right">Serviços</TableHead>
                  <TableHead className="text-right">Mão de obra</TableHead><TableHead className="text-right">Horas previstas</TableHead>
                  <TableHead className="text-right">Horas reais</TableHead><TableHead className="text-right">Eficiência</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.porMecanico.map((m) => {
                  const ef = m.horas_reais > 0 ? (m.horas_estimadas_com_tempo / m.horas_reais) * 100 : null;
                  return (
                    <TableRow key={m.colaborador_id ?? "sem"} className={m.colaborador_id ? "" : "text-muted-foreground"} data-mecanico={m.nome}>
                      <TableCell className="font-medium">{m.nome}</TableCell>
                      <TableCell className="text-right">{m.os}</TableCell>
                      <TableCell className="text-right">{m.servicos.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</TableCell>
                      <TableCell className="text-right">{formatCurrency(m.valor)}</TableCell>
                      <TableCell className="text-right">{fmtH(m.horas_estimadas)}</TableCell>
                      <TableCell className="text-right">{m.horas_reais > 0 ? `${fmtH(m.horas_reais)} (${m.servicos_com_tempo})` : "—"}</TableCell>
                      <TableCell className={`text-right font-semibold ${ef == null ? "" : ef >= 90 ? "text-success" : ef >= 70 ? "text-warning" : "text-danger"}`}>{ef == null ? "—" : pct(ef)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          <p className="pt-2 text-[11px] text-muted-foreground">Eficiência = horas previstas ÷ horas reais, só nos serviços com tempo informado (100% = no tempo previsto). Entre parênteses, quantos serviços tiveram tempo.</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Top 10 Serviços por Volume</CardTitle></CardHeader>
          <CardContent>
            {d.topServicos.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sem dados no período.</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={d.topServicos} layout="vertical" margin={{ left: 8, right: 24 }}>
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={130} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3b82f6" radius={3} label={{ position: "right", fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Serviços com Maior Desvio de Tempo</CardTitle></CardHeader>
          <CardContent>
            {d.comDesvio.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhum desvio significativo.</p>
            ) : (
              <div className="space-y-2">
                {d.comDesvio.map((r, i) => (
                  <div key={i} className="flex items-center justify-between text-sm py-1 border-b border-border/50 last:border-0">
                    <span className="text-muted-foreground truncate max-w-[55%]">{r.nome}</span>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-muted-foreground">{fmtH(r.est)} → {fmtH(r.real)}</span>
                      <span className={`text-xs font-semibold ${r.desvio > 50 ? "text-danger" : "text-warning"}`}>
                        +{r.desvio.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
