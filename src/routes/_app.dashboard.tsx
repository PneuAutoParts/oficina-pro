import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  TrendingUp, DollarSign, Clock, Zap, FileText,
  Truck, Car, ArrowRight, ArrowUp, ArrowDown, Minus,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { useKPIsFinanceiros } from "@/hooks/useFinanceiro";
import { useOrdensKanban } from "@/hooks/useOrdens";
import { useSaldoReceber } from "@/hooks/useFinanceiro";
import { useSaldoPagar } from "@/hooks/useFinanceiro";
import { useSaldoCaixa } from "@/hooks/useFinanceiro";
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard | OficinaCalc Pro" }] }),
  component: DashboardPage,
});

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function getMesesDisponiveis() {
  const meses = [];
  const hoje = new Date();
  for (let i = 0; i < 6; i++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("pt-BR", { month: "short", year: "numeric" });
    meses.push({ value, label: label.charAt(0).toUpperCase() + label.slice(1) });
  }
  return meses;
}

const STATUS_LABEL: Record<string, string> = {
  aberta: "Abertas", em_execucao: "Em Execução", aguardando_peca: "Aguard. Peça", aguardando_aprovacao: "Aguard. Aprovação",
  concluida: "Concluídas", faturada: "Faturadas", cancelada: "Canceladas",
};
const STATUS_COLOR: Record<string, string> = {
  aberta: "#64748b", em_execucao: "#3b82f6", aguardando_peca: "#f59e0b", aguardando_aprovacao: "#f97316",
  concluida: "#10b981", faturada: "#8b5cf6", cancelada: "#ef4444",
};

function KPICard({ label, value, sub, icon: Icon, color, trend }: {
  label: string; value: string; sub?: string;
  icon: React.ElementType; color: string;
  trend?: "up" | "down" | "neutral";
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={`text-xl font-bold ${color}`}>{value}</p>
            {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
          </div>
          <div className="flex flex-col items-end gap-1">
            <Icon className={`size-6 ${color} opacity-80`} />
            {trend && trend !== "neutral" && (
              <div className={`flex items-center gap-0.5 text-xs ${trend === "up" ? "text-emerald-400" : "text-red-400"}`}>
                {trend === "up" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function DashboardPage() {
  const meses = getMesesDisponiveis();
  const [mes, setMes] = useState(meses[0]?.value ?? "");

  const { data: kpis, isLoading: kpiLoading } = useKPIsFinanceiros(mes);
  const { data: ordens } = useOrdensKanban();
  const { data: saldoReceber } = useSaldoReceber();
  const { data: saldoPagar } = useSaldoPagar();
  const { data: saldoCaixa } = useSaldoCaixa();

  const os = ordens ?? [];

  // Distribuição OS por status
  const statusData = Object.entries(
    os.reduce((acc, o) => { acc[o.status] = (acc[o.status] ?? 0) + 1; return acc; }, {} as Record<string, number>)
  ).map(([name, value]) => ({ name: STATUS_LABEL[name] ?? name, value, color: STATUS_COLOR[name] ?? "#64748b" }));

  // Diesel vs Leve
  const dieselData = [
    { name: "Diesel Leve 🚐", value: kpis?.faturDiesel ?? 0, color: "#f59e0b" },
    { name: "Linha Leve 🚗", value: kpis?.faturLeve ?? 0, color: "#10b981" },
  ].filter((d) => d.value > 0);

  // OS recentes
  const osRecentes = [...os]
    .sort((a, b) => new Date(b.data_abertura).getTime() - new Date(a.data_abertura).getTime())
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Visão gerencial da oficina"
        breadcrumbs={[{ label: "Dashboard" }]}
        action={
          <Select value={mes} onValueChange={setMes}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              {meses.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />

      {/* KPI Cards */}
      {kpiLoading ? <LoadingSkeleton /> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <KPICard label="Faturamento" value={moeda(kpis?.faturamento ?? 0)} icon={DollarSign} color="text-emerald-400" />
          <KPICard label="Ticket Médio" value={moeda(kpis?.ticketMedio ?? 0)} sub={`${kpis?.qtdOS ?? 0} OS`} icon={FileText} color="text-blue-400" />
          <KPICard label="Custo Hora" value={moeda(kpis?.custoHora ?? 0)} icon={Clock} color="text-amber-400" />
          <KPICard label="Eficiência" value={`${(kpis?.eficiencia ?? 0).toFixed(1)}%`} icon={Zap} color="text-purple-400" />
          <KPICard label="A Receber" value={moeda(saldoReceber?.total ?? 0)} sub={`${saldoReceber?.quantidade ?? 0} títulos`} icon={TrendingUp} color="text-emerald-400" />
          <KPICard label="A Pagar" value={moeda(saldoPagar?.total ?? 0)} sub={`${saldoPagar?.quantidade ?? 0} títulos`} icon={TrendingUp} color="text-red-400" />
        </div>
      )}

      {/* Saldo caixa */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Saldo Caixa", value: saldoCaixa?.caixa ?? 0 },
          { label: "Saldo Banco", value: saldoCaixa?.banco ?? 0 },
          { label: "Saldo Total", value: saldoCaixa?.total ?? 0 },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className={`text-base font-bold ${s.value < 0 ? "text-red-400" : "text-emerald-400"}`}>
                {moeda(s.value)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Diesel vs Leve */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Truck className="size-4 text-amber-400" />
              Faturamento — Diesel vs Leve
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dieselData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sem dados faturados no período.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={dieselData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={11}>
                    {dieselData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => moeda(v)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Status das OS */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="size-4 text-blue-400" />
              Distribuição de OS por Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statusData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma OS ativa.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={statusData} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={90} />
                  <Tooltip />
                  <Bar dataKey="value" radius={4} label={{ position: "right", fontSize: 11 }}>
                    {statusData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* OS Recentes */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">OS Recentes</CardTitle>
            <Link to="/os">
              <Button variant="ghost" size="sm" className="text-xs">
                Ver todas <ArrowRight className="ml-1 size-3" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {["Nº OS", "Cliente", "Veículo", "Status", "Total", "Abertura"].map((h) => (
                    <th key={h} className="pb-2 text-left text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {osRecentes.length === 0 && (
                  <tr><td colSpan={6} className="py-8 text-center text-muted-foreground text-sm">Nenhuma OS encontrada.</td></tr>
                )}
                {osRecentes.map((os) => (
                  <tr key={os.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-2">
                      <Link to="/os/$id" params={{ id: os.id }} className="text-primary hover:underline font-medium">
                        {os.numero}
                      </Link>
                    </td>
                    <td className="py-2 text-muted-foreground">{os.clientes?.nome ?? "—"}</td>
                    <td className="py-2">
                      <span className="flex items-center gap-1">
                        {os.veiculos?.is_diesel_leve ? <Truck className="size-3 text-amber-400" /> : <Car className="size-3 text-emerald-400" />}
                        <span className="text-xs">{os.veiculos?.placa ?? "—"}</span>
                      </span>
                    </td>
                    <td className="py-2">
                      <Badge className={`text-white text-xs ${STATUS_COLOR[os.status] ? "" : "bg-slate-500"}`}
                        style={{ backgroundColor: STATUS_COLOR[os.status] }}>
                        {STATUS_LABEL[os.status] ?? os.status}
                      </Badge>
                    </td>
                    <td className="py-2 font-medium">{moeda(os.total_geral)}</td>
                    <td className="py-2 text-muted-foreground text-xs">
                      {new Date(os.data_abertura).toLocaleDateString("pt-BR")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
