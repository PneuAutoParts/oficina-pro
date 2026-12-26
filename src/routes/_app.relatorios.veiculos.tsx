import { useState } from "react";
import { fetchAll } from "@/lib/fetchAll";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Download, Car } from "lucide-react";
import { TIPOS_VEICULO } from "@/lib/tipoVeiculo";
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

const COR_TIPO: Record<string, string> = { carro: "#10b981", picape: "#0ea5e9", van: "#f59e0b", caminhao: "#ef4444", moto: "#8b5cf6", sem_tipo: "#64748b" };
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
          .select("total_geral, data_abertura, veiculos(id,placa,marca,modelo,tipo_veiculo,categoria)")
          .gte("data_abertura", dataCorte + "T00:00:00")
          .neq("status", "cancelada")
          .order("id")
          .range(de, ate),
      );

      const rows = (os ?? []) as Array<{
        total_geral: number;
        data_abertura: string;
        veiculos: { id: string; placa: string; marca: string; modelo: string; tipo_veiculo: string | null; categoria: string } | null;
      }>;

      // VEI-TIPO-001 / VISUAL-V5: por tipo de veículo (antes "diesel leve / linha leve")
      const porTipo = [...TIPOS_VEICULO.map((t) => ({ id: t.id as string, nome: t.nome })), { id: "sem_tipo", nome: "Sem tipo" }].map((t) => {
        const lista = rows.filter((r) => (r.veiculos?.tipo_veiculo ?? "sem_tipo") === t.id);
        const fat = lista.reduce((s2, r) => s2 + r.total_geral, 0);
        return { id: t.id, name: t.nome, value: lista.length, faturamento: fat, ticket: lista.length ? fat / lista.length : 0, color: COR_TIPO[t.id] ?? "#64748b" };
      });
      const distTipo = porTipo.filter((d2) => d2.value > 0);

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

      return { distTipo, porTipo, grafMarcas, totalOS: rows.length };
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
        description="Atendimentos e ticket médio por tipo de veículo e marcas mais atendidas"
        breadcrumbs={[{ label: "Relatórios" }, { label: "Veículos" }]}
        action={
          <Button variant="outline" onClick={exportarCSV} disabled={!d.grafMarcas.length}>
            <Download className="mr-2 size-4" /> Exportar CSV
          </Button>
        }
      />

      <div className="flex gap-3">
        <Select value={periodo} onValueChange={setPeriodo}>
          <SelectTrigger className="w-48" aria-label="Período"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="3">Últimos 3 meses</SelectItem>
            <SelectItem value="6">Últimos 6 meses</SelectItem>
            <SelectItem value="12">Últimos 12 meses</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Cards: um por tipo de veículo com atendimento no período */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" data-testid="rel-veiculos-tipos">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total de OS</p>
            <p className="text-xl font-bold">{d.totalOS}</p>
          </CardContent>
        </Card>
        {d.porTipo.filter((t) => t.value > 0 || t.id !== "sem_tipo").map((t) => {
          const Icone = TIPOS_VEICULO.find((x) => x.id === t.id)?.icone ?? Car;
          return (
            <Card key={t.id}>
              <CardContent className="flex items-center gap-3 p-4">
                <Icone className="size-6 shrink-0" style={{ color: t.color }} aria-hidden />
                <div className="min-w-0">
                  <p className="truncate text-xs text-muted-foreground">{t.name}</p>
                  <p className="text-xl font-bold">{t.value}</p>
                  <p className="text-xs text-muted-foreground">Ticket {moeda(t.ticket)}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pizza por tipo de veículo */}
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
                    {d.distTipo.map((e, i) => <Cell key={i} fill={e.color} aria-label={`${e.name}: ${e.value} OS`} />)}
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
