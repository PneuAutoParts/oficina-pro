import { useState } from "react";
import { fetchAll } from "@/lib/fetchAll";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Download, Truck, Car } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { supabase } from "@/lib/supabase";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/_app/relatorios/veiculos")({
  head: () => ({ meta: [{ title: "Relatório de Veículos | OficinaCalc Pro" }] }),
  component: RelatorioVeiculosPage,
});

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function RelatorioVeiculosPage() {
  const navigate = useNavigate();
  const [periodo, setPeriodo] = useState("12");

  const { data, isLoading } = useQuery({
    queryKey: ["relatorio-veiculos", periodo],
    queryFn: async () => {
      const mesesAtras = new Date();
      mesesAtras.setMonth(mesesAtras.getMonth() - parseInt(periodo));
      const dataCorte = mesesAtras.toISOString().slice(0, 10);

      const os = await fetchAll((de, ate) =>
        supabase
          .from("ordens_servico")
          .select("total_geral, data_abertura, veiculos(id,placa,marca,modelo,is_diesel_leve,categoria)")
          .gte("data_abertura", dataCorte + "T00:00:00")
          .neq("status", "cancelada")
          .order("id")
          .range(de, ate),
      );

      const rows = (os ?? []) as Array<{
        total_geral: number;
        data_abertura: string;
        veiculos: { id: string; placa: string; marca: string; modelo: string; is_diesel_leve: boolean; categoria: string } | null;
      }>;

      // Diesel vs Leve
      const diesel = rows.filter((r) => r.veiculos?.is_diesel_leve);
      const leve = rows.filter((r) => !r.veiculos?.is_diesel_leve);
      const distTipo = [
        { name: "Diesel Leve 🚐", value: diesel.length, faturamento: diesel.reduce((s, r) => s + r.total_geral, 0), color: "#f59e0b" },
        { name: "Linha Leve 🚗", value: leve.length, faturamento: leve.reduce((s, r) => s + r.total_geral, 0), color: "#10b981" },
      ].filter((d) => d.value > 0);

      // Por marca
      const porMarca: Record<string, { count: number; total: number }> = {};
      for (const r of rows) {
        const marca = r.veiculos?.marca ?? "Outros";
        if (!porMarca[marca]) porMarca[marca] = { count: 0, total: 0 };
        porMarca[marca].count += 1;
        porMarca[marca].total += r.total_geral;
      }
      const grafMarcas = Object.entries(porMarca)
        .map(([marca, d]) => ({ name: marca, atendimentos: d.count, faturamento: d.total }))
        .sort((a, b) => b.atendimentos - a.atendimentos)
        .slice(0, 10);

      // Ticket médio por tipo
      const ticketDiesel = diesel.length > 0 ? diesel.reduce((s, r) => s + r.total_geral, 0) / diesel.length : 0;
      const ticketLeve = leve.length > 0 ? leve.reduce((s, r) => s + r.total_geral, 0) / leve.length : 0;

      return { distTipo, grafMarcas, ticketDiesel, ticketLeve, totalOS: rows.length, diesel: diesel.length, leve: leve.length };
    },
  });

  function exportarCSV() {
    if (!data?.grafMarcas.length) return;
    const lines = ["Marca;Atendimentos;Faturamento",
      ...data.grafMarcas.map((r) => `${r.name};${r.atendimentos};${r.faturamento.toFixed(2)}`)];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "relatorio_veiculos.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  if (isLoading) return <LoadingSkeleton />;
  const d = data!;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatório de Veículos"
        description="Distribuição Diesel Leve vs Linha Leve e marcas mais atendidas"
        breadcrumbs={[{ label: "Relatórios" }, { label: "Veículos" }]}
        action={
          <Button variant="outline" onClick={exportarCSV} disabled={!d.grafMarcas.length}>
            <Download className="mr-2 size-4" /> Exportar CSV
          </Button>
        }
      />

      <div className="flex gap-3">
        <Select value={periodo} onValueChange={setPeriodo}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="3">Últimos 3 meses</SelectItem>
            <SelectItem value="6">Últimos 6 meses</SelectItem>
            <SelectItem value="12">Últimos 12 meses</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Truck className="size-7 text-amber-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Diesel Leve</p>
              <p className="text-xl font-bold text-amber-400">{d.diesel}</p>
              <p className="text-xs text-muted-foreground">Ticket médio {moeda(d.ticketDiesel)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Car className="size-7 text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Linha Leve</p>
              <p className="text-xl font-bold text-emerald-400">{d.leve}</p>
              <p className="text-xs text-muted-foreground">Ticket médio {moeda(d.ticketLeve)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total OS</p>
            <p className="text-xl font-bold">{d.totalOS}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Diferença Ticket</p>
            <p className="text-xl font-bold text-amber-400">
              +{d.ticketDiesel > 0 && d.ticketLeve > 0 ? ((d.ticketDiesel / d.ticketLeve - 1) * 100).toFixed(0) : 0}%
            </p>
            <p className="text-xs text-muted-foreground">Diesel vs Leve</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pizza diesel vs leve */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Distribuição por Tipo</CardTitle></CardHeader>
          <CardContent>
            {d.distTipo.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sem dados.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={d.distTipo} dataKey="value" nameKey="name"
                    cx="50%" cy="50%" outerRadius={80} innerRadius={45}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false} fontSize={11}>
                    {d.distTipo.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Top marcas */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Top 10 Marcas Atendidas</CardTitle></CardHeader>
          <CardContent>
            {d.grafMarcas.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sem dados.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={d.grafMarcas} layout="vertical" margin={{ left: 8, right: 24 }}>
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={80} />
                  <Tooltip />
                  <Bar dataKey="atendimentos" fill="#3b82f6" radius={3}
                    label={{ position: "right", fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
