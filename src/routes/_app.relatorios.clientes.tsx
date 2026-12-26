import { useState } from "react";
import { fetchAll } from "@/lib/fetchAll";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Download, Users, TrendingUp, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { supabase } from "@/lib/supabase";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/_app/relatorios/clientes")({
  head: () => ({ meta: [{ title: "Relatório de Clientes | OficinaCalc Pro" }] }),
  component: RelatorioClientesPage,
});

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function RelatorioClientesPage() {
  const navigate = useNavigate();
  const [periodo, setPeriodo] = useState("12");

  const { data, isLoading } = useQuery({
    queryKey: ["relatorio-clientes", periodo],
    queryFn: async () => {
      const mesesAtras = new Date();
      mesesAtras.setMonth(mesesAtras.getMonth() - parseInt(periodo));
      const dataCorte = mesesAtras.toISOString().slice(0, 10);

      const os = await fetchAll((de, ate) =>
        supabase
          .from("ordens_servico")
          .select("cliente_id, total_geral, data_abertura, status, clientes(id,nome,telefone)")
          .gte("data_abertura", dataCorte + "T00:00:00")
          .neq("status", "cancelada")
          .order("id")
          .range(de, ate),
      );

      const rows = (os ?? []) as Array<{
        cliente_id: string; total_geral: number; data_abertura: string; status: string;
        clientes: { id: string; nome: string; telefone: string | null } | null;
      }>;

      // Agrupa por cliente
      const porCliente: Record<string, { nome: string; telefone: string | null; count: number; total: number; ultima: string }> = {};
      for (const r of rows) {
        const id = r.cliente_id;
        if (!id) continue;
        if (!porCliente[id]) {
          porCliente[id] = { nome: r.clientes?.nome ?? "—", telefone: r.clientes?.telefone ?? null, count: 0, total: 0, ultima: r.data_abertura };
        }
        porCliente[id].count += 1;
        porCliente[id].total += r.total_geral ?? 0;
        if (r.data_abertura > porCliente[id].ultima) porCliente[id].ultima = r.data_abertura;
      }

      const lista = Object.entries(porCliente)
        .map(([id, d]) => ({ id, ...d, ticketMedio: d.total / d.count }))
        .sort((a, b) => b.total - a.total);

      // Clientes inativos (sem OS no período selecionado)
      const ativosIds = new Set(rows.map((r) => r.cliente_id));
      const todosClientes = await fetchAll((de, ate) =>
        supabase.from("clientes").select("id,nome,telefone").eq("ativo", true).order("id").range(de, ate),
      );
      const inativos = (todosClientes ?? []).filter((c) => !ativosIds.has(c.id));

      // Top 10 para gráfico
      const top10 = lista.slice(0, 10).map((c) => ({ name: c.nome.split(" ")[0], total: c.total }));

      return { lista, inativos, top10, totalClientes: lista.length };
    },
  });

  function exportarCSV() {
    if (!data?.lista.length) return;
    const lines = ["Nome;Telefone;Qtd OS;Total;Ticket Médio;Última OS",
      ...data.lista.map((c) => `${c.nome};${c.telefone ?? ""};${c.count};${c.total.toFixed(2)};${c.ticketMedio.toFixed(2)};${new Date(c.ultima).toLocaleDateString("pt-BR")}`)];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "relatorio_clientes.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  if (isLoading) return <LoadingSkeleton />;
  const d = data!;
  const ticketMedioGeral = d.lista.length > 0 ? d.lista.reduce((s, c) => s + c.total, 0) / d.lista.length : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatório de Clientes"
        description="Frequência, ticket médio e clientes inativos"
        breadcrumbs={[{ label: "Relatórios" }, { label: "Clientes" }]}
        action={
          <Button variant="outline" onClick={exportarCSV} disabled={!d.lista.length}>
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

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Clientes Ativos", value: `${d.totalClientes}`, icon: Users, color: "text-blue-400" },
          { label: "Clientes Inativos", value: `${d.inativos.length}`, icon: Clock, color: "text-warning" },
          { label: "Ticket Médio", value: moeda(ticketMedioGeral), icon: TrendingUp, color: "text-success" },
          { label: "Receita Total", value: moeda(d.lista.reduce((s, c) => s + c.total, 0)), icon: TrendingUp, color: "text-purple-400" },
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Top 10 Clientes por Faturamento</CardTitle></CardHeader>
          <CardContent>
            {d.top10.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sem dados.</p>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={d.top10} layout="vertical" margin={{ left: 8, right: 24 }}>
                  <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={70} />
                  <Tooltip formatter={(v: number) => moeda(v)} />
                  <Bar dataKey="total" fill="#3b82f6" radius={3} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center justify-between">
              <span>Clientes Inativos ({d.inativos.length})</span>
              <span className="text-xs font-normal text-muted-foreground">Sem OS nos últimos {periodo} meses</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {d.inativos.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhum cliente inativo 🎉</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {d.inativos.slice(0, 20).map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-sm py-1.5 border-b border-border/50 last:border-0">
                    <div>
                      <p className="font-medium">{c.nome}</p>
                      {c.telefone && <p className="text-xs text-muted-foreground">{c.telefone}</p>}
                    </div>
                    <Button size="sm" variant="ghost"
                      onClick={() => navigate({ to: "/clientes/$id", params: { id: c.id } })}>
                      Ver
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabela ranking */}
      <Card>
        <CardHeader><CardTitle className="text-sm">Ranking Completo de Clientes</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Clientes">
            <table className="w-full text-sm">
              <thead className="border-b border-border">
                <tr>
                  {["#", "Cliente", "Qtd OS", "Total", "Ticket Médio", "Última OS"].map((h) => (
                    <th key={h} className="pb-2 text-left text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {d.lista.slice(0, 20).map((c, i) => (
                  <tr key={c.id} className="hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => navigate({ to: "/clientes/$id", params: { id: c.id } })}>
                    <td className="py-2 text-muted-foreground">{i + 1}</td>
                    <td className="py-2 font-medium">{c.nome}</td>
                    <td className="py-2 text-center">{c.count}</td>
                    <td className="py-2">{moeda(c.total)}</td>
                    <td className="py-2">{moeda(c.ticketMedio)}</td>
                    <td className="py-2 text-muted-foreground text-xs">{new Date(c.ultima).toLocaleDateString("pt-BR")}</td>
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
