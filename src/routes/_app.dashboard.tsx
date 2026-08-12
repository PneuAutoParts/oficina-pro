import { createFileRoute } from "@tanstack/react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Clock, DollarSign, Gauge, Receipt, Wrench } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { VeiculoBadge } from "@/components/shared/VeiculoBadge";
import { formatCurrency, formatDate, formatPercent } from "@/lib/format";
import {
  faturamentoCategoria,
  faturamentoMensal,
  osRecentes,
  tipoVeiculoMix,
  topServicos,
  type OsRecente,
} from "@/data/dashboard-mock";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard | OficinaCalc Pro" },
      {
        name: "description",
        content: "Indicadores gerenciais da oficina: faturamento, ticket médio e produtividade.",
      },
      { property: "og:title", content: "Dashboard | OficinaCalc Pro" },
      {
        property: "og:description",
        content: "Indicadores gerenciais da oficina: faturamento, ticket médio e produtividade.",
      },
    ],
  }),
  component: DashboardPage,
});

const chartColors = {
  primary: "var(--color-primary)",
  diesel: "var(--color-diesel)",
  leve: "var(--color-leve)",
  grid: "var(--color-border)",
  muted: "var(--color-muted-foreground)",
};

const tooltipStyle = {
  backgroundColor: "var(--color-card)",
  border: "1px solid var(--color-border)",
  borderRadius: "0.75rem",
  color: "var(--color-foreground)",
  fontSize: "0.8rem",
};

const columns: DataTableColumn<OsRecente>[] = [
  { key: "numero", header: "Nº OS", sortable: true, render: (row) => `#${row.numero}` },
  { key: "cliente", header: "Cliente", sortable: true },
  {
    key: "veiculo",
    header: "Veículo",
    render: (row) => (
      <div className="flex flex-col gap-1">
        <span>{row.veiculo}</span>
        <VeiculoBadge tipo={row.tipo} />
      </div>
    ),
  },
  { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
  {
    key: "valor",
    header: "Valor",
    sortable: true,
    className: "text-right",
    render: (row) => formatCurrency(row.valor),
  },
  { key: "data", header: "Data", sortable: true, render: (row) => formatDate(row.data) },
];

function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Visão gerencial da oficina no mês corrente"
        breadcrumbs={[{ label: "Início", to: "/dashboard" }, { label: "Dashboard" }]}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          label="Faturamento do mês"
          value={formatCurrency(184320)}
          icon={<DollarSign className="size-4" />}
          trend={{ value: "12,4%", direction: "up" }}
          hint="vs. mês anterior"
        />
        <KpiCard
          label="Ticket médio por OS"
          value={formatCurrency(2438)}
          icon={<Receipt className="size-4" />}
          trend={{ value: "3,1%", direction: "up" }}
          hint="76 OS faturadas"
        />
        <KpiCard
          label="Custo hora técnica real"
          value={formatCurrency(96.4)}
          icon={<Clock className="size-4" />}
          trend={{ value: "2,8%", direction: "up", positive: false }}
          hint="calculado pela config da oficina"
        />
        <KpiCard
          label="Eficiência produtiva"
          value={formatPercent(82.5)}
          icon={<Gauge className="size-4" />}
          trend={{ value: "1,9%", direction: "down", positive: false }}
          hint="horas vendidas / horas disponíveis"
        />
        <KpiCard
          label="OS no mês"
          value="76"
          icon={<Wrench className="size-4" />}
          trend={{ value: "8", direction: "up" }}
          hint="abertas + concluídas"
        />
        <KpiCard
          label="OS atrasadas"
          value="3"
          danger
          icon={<AlertTriangle className="size-4" />}
          hint="prazo de entrega vencido"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Mix por tipo de veículo</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={tipoVeiculoMix}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={3}
                >
                  {tipoVeiculoMix.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={entry.name === "Diesel Leve" ? chartColors.diesel : chartColors.leve}
                      stroke="transparent"
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-sm font-medium">
              Faturamento por categoria de serviço
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={faturamentoCategoria}>
                <CartesianGrid vertical={false} stroke={chartColors.grid} />
                <XAxis dataKey="categoria" stroke={chartColors.muted} fontSize={11} />
                <YAxis stroke={chartColors.muted} fontSize={11} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--color-secondary)" }} />
                <Bar dataKey="valor" fill={chartColors.primary} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Evolução do faturamento (6 meses)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={faturamentoMensal}>
                <CartesianGrid vertical={false} stroke={chartColors.grid} />
                <XAxis dataKey="mes" stroke={chartColors.muted} fontSize={11} />
                <YAxis stroke={chartColors.muted} fontSize={11} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="valor"
                  stroke={chartColors.primary}
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Top 5 serviços executados</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topServicos} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid horizontal={false} stroke={chartColors.grid} />
                <XAxis type="number" stroke={chartColors.muted} fontSize={11} />
                <YAxis
                  type="category"
                  dataKey="servico"
                  stroke={chartColors.muted}
                  fontSize={11}
                  width={120}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--color-secondary)" }} />
                <Bar dataKey="quantidade" fill={chartColors.leve} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">OS recentes</h3>
        <DataTable data={osRecentes} columns={columns} rowKey={(row) => row.numero} />
      </div>
    </div>
  );
}
