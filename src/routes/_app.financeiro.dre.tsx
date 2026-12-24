// DRE gerencial (F4, migration 068): receita antes do desconto, descontos e ISS, custo das peças vendidas,
// despesas por categoria (sem contar duas vezes a compra de peças nem o custo fixo) e regime de competência ou caixa.
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, DollarSign, Info, Loader2, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDRE } from "@/hooks/useFinanceiro";

export const Route = createFileRoute("/_app/financeiro/dre")({
  head: () => ({ meta: [{ title: "DRE | OficinaCalc Pro" }] }),
  component: DREPage,
});

const moeda = (v: number | null | undefined) => Number(v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v: number | null | undefined) => `${Number(v ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const CATEGORIA: Record<string, string> = {
  fornecedor: "Fornecedores", salario: "Salários", encargo: "Encargos", aluguel: "Aluguel", energia: "Energia", agua: "Água", internet: "Internet/telefone",
  contabilidade: "Contabilidade", imposto: "Impostos", marketing: "Marketing", manutencao: "Manutenção", software: "Software", seguro: "Seguro", outros: "Outros",
};

interface DRE {
  receita_bruta: number; receita_servicos: number; receita_pecas: number; descontos: number; impostos: number; deducoes: number; receita_liquida: number;
  custo_pecas: number; custo_mao_obra: number; lucro_bruto: number; margem_bruta: number; despesas_operacionais: number;
  despesas_categorias: Record<string, number> | null; lucro_liquido: number; margem_liquida: number; qtd_os: number; ticket_medio: number; regime: string;
}

function getMesesDisponiveis() {
  const meses = [];
  const hoje = new Date();
  for (let i = 0; i < 24; i++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    meses.push({ value, label: label.charAt(0).toUpperCase() + label.slice(1) });
  }
  return meses;
}

function Linha({ label, valor, destaque = false, negativo = false, margem, sub = false, testid }: {
  label: string; valor: number | null | undefined; destaque?: boolean; negativo?: boolean; margem?: number | null | undefined; sub?: boolean; testid?: string;
}) {
  const v = Number(valor ?? 0);
  return (
    <div className={`flex items-center justify-between py-1.5 ${destaque ? "mt-1 border-t border-border pt-2" : ""} ${sub ? "pl-4" : ""}`} data-testid={testid}>
      <span className={`text-sm ${destaque ? "font-semibold" : "text-muted-foreground"}`}>{label}</span>
      <div className="flex items-center gap-4">
        {margem != null && <span className="w-16 text-right text-xs text-muted-foreground">{pct(margem)}</span>}
        <span className={`w-36 text-right text-sm font-medium ${destaque ? (v < 0 ? "text-red-400" : "text-emerald-400") : negativo && v > 0 ? "text-red-400" : ""}`}>
          {negativo && v > 0 ? `(${moeda(v)})` : moeda(v)}
        </span>
      </div>
    </div>
  );
}

function DREPage() {
  const meses = getMesesDisponiveis();
  const [mesSelecionado, setMesSelecionado] = useState(meses[0]?.value ?? "");
  const [regime, setRegime] = useState<"competencia" | "caixa">("competencia");
  const [ano = "", m = ""] = mesSelecionado.split("-");
  const inicio = `${mesSelecionado}-01`;
  const fim = new Date(parseInt(ano), parseInt(m), 0).toLocaleDateString("sv-SE");

  const { data, isLoading, refetch, isFetching } = useDRE(inicio, fim, regime);
  const dre = data as unknown as DRE | null | undefined;
  if (isLoading) return <LoadingSkeleton />;
  const categorias = Object.entries(dre?.despesas_categorias ?? {}).sort((a, b) => b[1] - a[1]);
  const caixa = regime === "caixa";

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="DRE"
        description="Demonstração do resultado (gerencial)"
        breadcrumbs={[{ label: "Financeiro" }, { label: "DRE" }]}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border p-0.5" data-testid="dre-regime">
              {([["competencia", "Competência"], ["caixa", "Caixa"]] as const).map(([v, l]) => (
                <Button key={v} size="sm" variant={regime === v ? "default" : "ghost"} className="h-8" onClick={() => setRegime(v)}>{l}</Button>
              ))}
            </div>
            <Select value={mesSelecionado} onValueChange={setMesSelecionado}>
              <SelectTrigger className="w-52" data-testid="dre-mes"><SelectValue /></SelectTrigger>
              <SelectContent>{meses.map((x) => <SelectItem key={x.value} value={x.value}>{x.label}</SelectItem>)}</SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isFetching} aria-label="Recalcular">
              <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
            </Button>
          </div>
        }
      />

      {isFetching && <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="dre-calculando"><Loader2 className="size-4 animate-spin" /> Calculando…</p>}

      <div className={`grid grid-cols-2 gap-3 sm:grid-cols-4 ${isFetching ? "opacity-60" : ""}`}>
        {[
          { label: caixa ? "Recebido" : "Receita bruta", value: moeda(dre?.receita_bruta), icon: TrendingUp, color: "text-emerald-400" },
          { label: "Lucro bruto", value: moeda(dre?.lucro_bruto), icon: BarChart3, color: "text-blue-400" },
          { label: "Resultado", value: moeda(dre?.lucro_liquido), icon: DollarSign, color: (dre?.lucro_liquido ?? 0) >= 0 ? "text-emerald-400" : "text-red-400" },
          { label: "Margem líquida", value: pct(dre?.margem_liquida), icon: TrendingDown, color: "text-purple-400" },
        ].map((c) => (
          <Card key={c.label}><CardContent className="p-4">
            <div className="mb-1 flex items-center gap-2"><c.icon className={`size-4 ${c.color}`} /><p className="text-xs text-muted-foreground">{c.label}</p></div>
            <p className={`text-lg font-bold ${c.color}`} data-testid={`dre-card-${c.label}`}>{c.value}</p>
          </CardContent></Card>
        ))}
      </div>

      {!dre ? (
        <Card><CardContent className="py-16 text-center text-muted-foreground">Nenhum dado no período.</CardContent></Card>
      ) : (
        <Card className={isFetching ? "opacity-60" : ""} data-testid="dre-detalhe">
          <CardHeader>
            <CardTitle className="text-base">Resultado — {meses.find((x) => x.value === mesSelecionado)?.label} · {caixa ? "regime de caixa" : "regime de competência"}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {caixa ? "Caixa: receita = o que foi recebido; despesas = o que foi pago no mês (inclusive compras de peças)."
                : `Competência: OS faturadas no mês (${dre.qtd_os} OS, ticket médio ${moeda(dre.ticket_medio)}) e contas a pagar com vencimento no mês.`}
            </p>
          </CardHeader>
          <CardContent className="divide-y divide-border/40">
            <div className="pb-3">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Receitas</p>
              {!caixa && <><Linha sub label="Serviços (mão de obra)" valor={dre.receita_servicos} /><Linha sub label="Peças" valor={dre.receita_pecas} /></>}
              <Linha label={caixa ? "Total recebido" : "Receita bruta"} valor={dre.receita_bruta} destaque testid="dre-receita-bruta" />
            </div>
            {!caixa && (
              <div className="py-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">(–) Deduções</p>
                <Linha sub label="Descontos concedidos" valor={dre.descontos} negativo testid="dre-descontos" />
                <Linha sub label="Impostos (ISS das notas emitidas)" valor={dre.impostos} negativo />
                <Linha label="Receita líquida" valor={dre.receita_liquida} destaque />
              </div>
            )}
            {!caixa && (
              <div className="py-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">(–) Custos</p>
                <Linha sub label="Custo das peças vendidas" valor={dre.custo_pecas} negativo testid="dre-cmv" />
                <Linha label="Lucro bruto" valor={dre.lucro_bruto} destaque margem={dre.margem_bruta} />
              </div>
            )}
            <div className="py-3">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">(–) Despesas operacionais</p>
              {categorias.map(([c, v]) => <Linha key={c} sub label={CATEGORIA[c] ?? c} valor={v} negativo />)}
              {!categorias.length && <p className="pl-4 text-xs text-muted-foreground">Nenhuma despesa no período.</p>}
              <Linha label="Total de despesas" valor={dre.despesas_operacionais} negativo testid="dre-despesas" />
            </div>
            <div className="pt-3">
              <Linha label="Resultado do período" valor={dre.lucro_liquido} destaque margem={dre.margem_liquida} testid="dre-resultado" />
            </div>
            {!caixa && dre.custo_mao_obra > 0 && (
              <p className="flex gap-2 pt-3 text-xs text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0" />
                Referência: as horas trabalhadas × custo-hora técnico dão {moeda(dre.custo_mao_obra)}. Esse valor não é subtraído, porque salários, aluguel e contas já entram nas despesas.</p>
            )}
            {!caixa && <p className="flex gap-2 pt-2 text-xs text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0" />As notas de compra de peças (entrada de notas) não entram como despesa: o custo da peça aparece quando ela é vendida.</p>}
            {(dre.lucro_liquido ?? 0) < 0 && (
              <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3">
                <p className="text-sm font-medium text-red-400">Resultado negativo no período</p>
                <p className="mt-0.5 text-xs text-muted-foreground">As despesas superaram o lucro bruto. Revise custos e precificação em Configurações.</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
