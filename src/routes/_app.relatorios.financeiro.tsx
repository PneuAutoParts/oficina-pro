import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, TrendingUp, TrendingDown, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { supabase } from "@/lib/supabase";
import { useQuery } from "@tanstack/react-query";
import { CATEGORIAS_PAGAR } from "@/hooks/useFinanceiro";

export const Route = createFileRoute("/_app/relatorios/financeiro")({
  head: () => ({ meta: [{ title: "Relatório Financeiro | OficinaCalc Pro" }] }),
  component: RelatorioFinanceiroPage,
});

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const CORES_GRAFICO = ["#3b82f6","#10b981","#f59e0b","#ef4444","#8b5cf6","#06b6d4","#f97316","#84cc16","#ec4899","#6366f1","#14b8a6","#a855f7","#eab308","#64748b"];

function getPeriodos() {
  const hoje = new Date();
  return {
    inicioMes: new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().slice(0, 10),
    mesPassadoInicio: new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1).toISOString().slice(0, 10),
    mesPassadoFim: new Date(hoje.getFullYear(), hoje.getMonth(), 0).toISOString().slice(0, 10),
    hoje: hoje.toISOString().slice(0, 10),
  };
}

type LinhaFin = { descricao: string | null; valor_original: number | null; data_emissao: string | null };

function exportarCSV(receitas: LinhaFin[], despesas: LinhaFin[]) {
  const linhas = [
    "Tipo;Descricao;Valor;Data",
    ...receitas.map((r) => `Receita;${r.descricao};${r.valor_original};${r.data_emissao}`),
    ...despesas.map((d) => `Despesa;${d.descricao};${d.valor_original};${d.data_emissao}`),
  ];
  const blob = new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "relatorio_financeiro.csv"; a.click();
  URL.revokeObjectURL(url);
}

function RelatorioFinanceiroPage() {
  const periodos = getPeriodos();
  const [periodo, setPeriodo] = useState("mes_atual");
  const [dataInicio, setDataInicio] = useState(periodos.inicioMes);
  const [dataFim, setDataFim] = useState(periodos.hoje);

  function aplicarPeriodo(p: string) {
    setPeriodo(p);
    const pr = getPeriodos();
    if (p === "mes_atual") { setDataInicio(pr.inicioMes); setDataFim(pr.hoje); }
    else if (p === "mes_anterior") { setDataInicio(pr.mesPassadoInicio); setDataFim(pr.mesPassadoFim); }
  }

  const { data, isLoading } = useQuery({
    queryKey: ["relatorio-financeiro", dataInicio, dataFim],
    queryFn: async () => {
      // Receitas (contas_receber pagas)
      const { data: receitas } = await supabase
        .from("contas_receber")
        .select("valor_original, valor_pago, descricao, data_emissao, data_pagamento")
        .eq("status", "pago")
        .gte("data_pagamento", dataInicio)
        .lte("data_pagamento", dataFim + "T23:59:59");

      // Despesas (contas_pagar pagas)
      const { data: despesas } = await supabase
        .from("contas_pagar")
        .select("valor_original, valor_pago, descricao, categoria, data_emissao, data_pagamento")
        .eq("status", "pago")
        .gte("data_pagamento", dataInicio)
        .lte("data_pagamento", dataFim + "T23:59:59");

      const totalReceitas = (receitas ?? []).reduce((s, r) => s + (r.valor_pago ?? 0), 0);
      const totalDespesas = (despesas ?? []).reduce((s, d) => s + (d.valor_pago ?? 0), 0);

      // Despesas por categoria
      const porCategoria: Record<string, number> = {};
      for (const d of despesas ?? []) {
        const cat = d.categoria ?? "outros";
        porCategoria[cat] = (porCategoria[cat] ?? 0) + (d.valor_pago ?? 0);
      }
      const graficoCategorias = Object.entries(porCategoria)
        .map(([cat, valor]) => ({
          name: CATEGORIAS_PAGAR.find((c) => c.value === cat)?.label ?? cat,
          valor,
        }))
        .sort((a, b) => b.valor - a.valor);

      return {
        receitas: receitas ?? [],
        despesas: despesas ?? [],
        totalReceitas,
        totalDespesas,
        lucro: totalReceitas - totalDespesas,
        graficoCategorias,
      };
    },
  });

  if (isLoading) return <LoadingSkeleton />;

  const d = data ?? { receitas: [], despesas: [], totalReceitas: 0, totalDespesas: 0, lucro: 0, graficoCategorias: [] };
  const margemLiquida = d.totalReceitas > 0 ? (d.lucro / d.totalReceitas) * 100 : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatório Financeiro"
        description="Receitas, despesas e resultado do período"
        breadcrumbs={[{ label: "Relatórios" }, { label: "Financeiro" }]}
        action={
          <Button variant="outline" onClick={() => exportarCSV(d.receitas, d.despesas)} disabled={!d.receitas.length && !d.despesas.length}>
            <Download className="mr-2 size-4" /> Exportar CSV
          </Button>
        }
      />

      {/* Filtros */}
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <TrendingUp className="size-7 text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Total Receitas</p>
              <p className="text-lg font-bold text-emerald-400">{moeda(d.totalReceitas)}</p>
              <p className="text-xs text-muted-foreground">{d.receitas.length} recebimentos</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <TrendingDown className="size-7 text-red-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Total Despesas</p>
              <p className="text-lg font-bold text-red-400">{moeda(d.totalDespesas)}</p>
              <p className="text-xs text-muted-foreground">{d.despesas.length} pagamentos</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <DollarSign className={`size-7 shrink-0 ${d.lucro >= 0 ? "text-emerald-400" : "text-red-400"}`} />
            <div>
              <p className="text-xs text-muted-foreground">Resultado</p>
              <p className={`text-lg font-bold ${d.lucro >= 0 ? "text-emerald-400" : "text-red-400"}`}>{moeda(d.lucro)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <DollarSign className="size-7 text-purple-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Margem Líquida</p>
              <p className={`text-lg font-bold ${margemLiquida >= 10 ? "text-emerald-400" : "text-amber-400"}`}>
                {margemLiquida.toFixed(1)}%
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Despesas por Categoria</CardTitle></CardHeader>
          <CardContent>
            {d.graficoCategorias.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sem despesas no período.</p>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={d.graficoCategorias} dataKey="valor" nameKey="name"
                    cx="50%" cy="50%" outerRadius={85}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false} fontSize={10}>
                    {d.graficoCategorias.map((_, i) => <Cell key={i} fill={CORES_GRAFICO[i % CORES_GRAFICO.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => moeda(v)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Receitas vs Despesas</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={[
                { name: "Receitas", valor: d.totalReceitas, fill: "#10b981" },
                { name: "Despesas", valor: d.totalDespesas, fill: "#ef4444" },
                { name: "Resultado", valor: Math.max(0, d.lucro), fill: d.lucro >= 0 ? "#3b82f6" : "#ef4444" },
              ]}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => moeda(v)} />
                <Bar dataKey="valor" radius={4}>
                  {[{ fill: "#10b981" }, { fill: "#ef4444" }, { fill: d.lucro >= 0 ? "#3b82f6" : "#ef4444" }].map((c, i) => (
                    <Cell key={i} fill={c.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
