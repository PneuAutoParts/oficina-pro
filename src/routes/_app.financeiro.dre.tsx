import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { TrendingUp, TrendingDown, DollarSign, BarChart3, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { useDRE } from "@/hooks/useFinanceiro";

export const Route = createFileRoute("/_app/financeiro/dre")({
  head: () => ({ meta: [{ title: "DRE | OficinaCalc Pro" }] }),
  component: DREPage,
});

const moeda = (v: number | null | undefined) =>
  (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v: number | null | undefined) =>
  `${((v ?? 0)).toFixed(1)}%`;

function getMesesDisponiveis() {
  const meses = [];
  const hoje = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    meses.push({ value, label: label.charAt(0).toUpperCase() + label.slice(1) });
  }
  return meses;
}

function LinhaItem({ label, valor, destaque = false, negativo = false, margem }: {
  label: string; valor: number | null | undefined;
  destaque?: boolean; negativo?: boolean; margem?: number | null;
}) {
  const v = valor ?? 0;
  return (
    <div className={`flex items-center justify-between py-2 ${destaque ? "border-t border-border mt-1" : ""}`}>
      <span className={`text-sm ${destaque ? "font-semibold" : "text-muted-foreground"}`}>{label}</span>
      <div className="flex items-center gap-4">
        {margem !== undefined && margem !== null && (
          <span className="text-xs text-muted-foreground w-16 text-right">{pct(margem)}</span>
        )}
        <span className={`text-sm font-medium w-32 text-right ${
          destaque ? (negativo ? "text-red-400" : "text-emerald-400") :
          negativo ? "text-red-400" : ""
        }`}>
          {negativo && v > 0 ? `(${moeda(v)})` : moeda(v)}
        </span>
      </div>
    </div>
  );
}

function DREPage() {
  const meses = getMesesDisponiveis();
  const [mesSelecionado, setMesSelecionado] = useState(meses[0]?.value ?? "");

  const [ano = "", m = ""] = mesSelecionado.split("-");
  const inicio = `${mesSelecionado}-01`;
  const fim = new Date(parseInt(ano), parseInt(m), 0).toISOString().slice(0, 10);

  const { data: dre, isLoading, refetch, isFetching } = useDRE(inicio, fim);

  if (isLoading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="DRE"
        description="Demonstração do Resultado do Exercício"
        breadcrumbs={[{ label: "Financeiro" }, { label: "DRE" }]}
        action={
          <div className="flex items-center gap-2">
            <Select value={mesSelecionado} onValueChange={setMesSelecionado}>
              <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
              <SelectContent>
                {meses.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
            </Button>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Receita Bruta", value: dre?.receita_bruta, icon: TrendingUp, color: "text-emerald-400" },
          { label: "Lucro Bruto", value: dre?.lucro_bruto, icon: BarChart3, color: "text-blue-400" },
          { label: "Lucro Líquido", value: dre?.lucro_liquido, icon: DollarSign, color: (dre?.lucro_liquido ?? 0) >= 0 ? "text-emerald-400" : "text-red-400" },
          { label: "Margem Líquida", value: null, icon: TrendingDown, color: "text-purple-400", pctVal: dre?.margem_liquida },
        ].map((card) => (
          <Card key={card.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <card.icon className={`size-4 ${card.color}`} />
                <p className="text-xs text-muted-foreground">{card.label}</p>
              </div>
              <p className={`text-lg font-bold ${card.color}`}>
                {card.pctVal !== undefined ? pct(card.pctVal) : moeda(card.value)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* DRE Detalhada */}
      {!dre ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            Nenhum dado de faturamento encontrado para o período selecionado.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Resultado Detalhado — {meses.find((m) => m.value === mesSelecionado)?.label}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 divide-y divide-border/40">

            {/* Receitas */}
            <div className="pb-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                Receitas Operacionais
              </p>
              <LinhaItem label="Receita Bruta Total" valor={dre.receita_bruta} destaque />
            </div>

            {/* Deduções */}
            <div className="py-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                (–) Deduções
              </p>
              <LinhaItem label="Descontos + Impostos (ISS)" valor={dre.deducoes} negativo />
              <LinhaItem label="Receita Líquida" valor={dre.receita_liquida} destaque />
            </div>

            {/* Custos */}
            <div className="py-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                (–) Custos
              </p>
              <LinhaItem label="Custo das Peças Vendidas" valor={dre.custo_pecas} negativo />
              <LinhaItem label="Custo de Mão de Obra" valor={dre.custo_mao_obra} negativo />
              <LinhaItem
                label="Lucro Bruto"
                valor={dre.lucro_bruto}
                destaque
                margem={dre.margem_bruta}
              />
            </div>

            {/* Despesas */}
            <div className="py-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                (–) Despesas Operacionais
              </p>
              <LinhaItem label="Total Despesas" valor={dre.despesas_operacionais} negativo />
            </div>

            {/* Resultado final */}
            <div className="pt-3">
              <LinhaItem
                label="Lucro Líquido Operacional"
                valor={dre.lucro_liquido}
                destaque
                negativo={(dre.lucro_liquido ?? 0) < 0}
                margem={dre.margem_liquida}
              />
            </div>

            {/* Alertas */}
            {(dre.lucro_liquido ?? 0) < 0 && (
              <div className="pt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3">
                <p className="text-sm text-red-400 font-medium">⚠️ Resultado negativo no período</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  As despesas operacionais superaram o lucro bruto. Revise os custos fixos e variáveis em Configurações.
                </p>
              </div>
            )}
            {(dre.margem_liquida ?? 0) > 0 && (dre.margem_liquida ?? 0) < 10 && (
              <div className="pt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                <p className="text-sm text-amber-400 font-medium">⚡ Margem líquida abaixo de 10%</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Considere revisar a precificação em Configurações → Precificação.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
