// Relatório financeiro (F7, ANL-FIN-001): mesma base do DRE (migration 068/071) — antes olhava só contas pagas e
// mostrava R$ 0 enquanto o DRE mostrava o faturamento. Período livre, evolução mês a mês (competência e caixa),
// despesas por categoria, fluxo de caixa previsto (a receber × a pagar por semana) e exportação em CSV.
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, DollarSign, Download, Loader2, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { baixarCSV, dataBR } from "@/lib/csv";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/relatorios/financeiro")({
  head: () => ({ meta: [{ title: "Relatório Financeiro | OficinaCalc Pro" }] }),
  component: RelatorioFinanceiroPage,
});

const moeda = (v: number | null | undefined) => Number(v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const curto = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}k` : String(Math.round(v)));
const iso = (d: Date) => d.toLocaleDateString("sv-SE");
const CATEGORIA: Record<string, string> = {
  fornecedor: "Fornecedores", salario: "Salários", encargo: "Encargos", aluguel: "Aluguel", energia: "Energia", agua: "Água", internet: "Internet/telefone",
  contabilidade: "Contabilidade", imposto: "Impostos", marketing: "Marketing", manutencao: "Manutenção", software: "Software", seguro: "Seguro", outros: "Outros",
};
type Atalho = "mes" | "mes_anterior" | "3m" | "6m" | "12m" | "ano";
function periodo(a: Atalho) {
  const h = new Date();
  if (a === "mes") return { de: iso(new Date(h.getFullYear(), h.getMonth(), 1)), ate: iso(h) };
  if (a === "mes_anterior") return { de: iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)), ate: iso(new Date(h.getFullYear(), h.getMonth(), 0)) };
  if (a === "ano") return { de: iso(new Date(h.getFullYear(), 0, 1)), ate: iso(h) };
  const n = a === "3m" ? 2 : a === "6m" ? 5 : 11;
  return { de: iso(new Date(h.getFullYear(), h.getMonth() - n, 1)), ate: iso(h) };
}
interface Mes { mes: string; qtd_os: number; faturado: number; descontos: number; custo_pecas: number; despesas: number; resultado: number; recebido: number; pago: number }
interface Semana { semana_inicio: string | null; semana_fim: string; a_receber: number; a_pagar: number; saldo_projetado: number; atrasado: boolean }

function RelatorioFinanceiroPage() {
  const [atalho, setAtalho] = useState<Atalho | "custom">("6m");
  const [{ de, ate }, setPer] = useState(periodo("6m"));
  const escolher = (a: Atalho) => { setAtalho(a); setPer(periodo(a)); };

  const mensal = useQuery({
    queryKey: ["fin-mensal", de, ate],
    placeholderData: (p) => p,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("financeiro_mensal", { p_de: de, p_ate: ate });
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as Mes[]).map((m) => ({ ...m, faturado: Number(m.faturado), descontos: Number(m.descontos), custo_pecas: Number(m.custo_pecas), despesas: Number(m.despesas), resultado: Number(m.resultado), recebido: Number(m.recebido), pago: Number(m.pago) }));
    },
  });
  const dre = useQuery({
    queryKey: ["fin-dre-periodo", de, ate],
    placeholderData: (p) => p,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("gerar_dre", { p_data_inicio: de, p_data_fim: ate, p_regime: "competencia" });
      if (error) throw new Error(error.message);
      return (data as unknown as Array<{ despesas_categorias: Record<string, number> | null; margem_liquida: number; ticket_medio: number; qtd_os: number }>)?.[0] ?? null;
    },
  });
  const fluxo = useQuery({
    queryKey: ["fin-fluxo"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("financeiro_fluxo_previsto", { p_semanas: 12 });
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as Semana[]).map((s) => ({ ...s, a_receber: Number(s.a_receber), a_pagar: Number(s.a_pagar), saldo_projetado: Number(s.saldo_projetado) }));
    },
  });

  const meses = mensal.data ?? [];
  const tot = useMemo(() => meses.reduce((a, m) => ({ faturado: a.faturado + m.faturado, descontos: a.descontos + m.descontos, cmv: a.cmv + m.custo_pecas, despesas: a.despesas + m.despesas, resultado: a.resultado + m.resultado, recebido: a.recebido + m.recebido, pago: a.pago + m.pago, os: a.os + m.qtd_os }),
    { faturado: 0, descontos: 0, cmv: 0, despesas: 0, resultado: 0, recebido: 0, pago: 0, os: 0 }), [meses]);
  const grafico = meses.map((m) => ({ mes: new Date(`${m.mes}T12:00:00`).toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }), Faturado: m.faturado, "Custo peças": m.custo_pecas, Despesas: m.despesas, Resultado: m.resultado, Recebido: m.recebido, Pago: m.pago }));
  const categorias = Object.entries(dre.data?.despesas_categorias ?? {}).sort((a, b) => b[1] - a[1]);
  const semanas = fluxo.data ?? [];
  const atrasado = semanas.find((s) => s.atrasado);
  const menorSaldo = semanas.filter((s) => !s.atrasado).reduce((m, s) => (s.saldo_projetado < m.saldo_projetado ? s : m), semanas.find((s) => !s.atrasado) ?? { saldo_projetado: 0, semana_inicio: null, semana_fim: "" } as Semana);

  const exportar = () => {
    baixarCSV<Mes>(`relatorio-financeiro-${de}-a-${ate}`, [
      { titulo: "Mês", valor: (m) => new Date(`${m.mes}T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) }, { titulo: "OS faturadas", valor: (m) => m.qtd_os },
      { titulo: "Faturado", valor: (m) => m.faturado }, { titulo: "Descontos", valor: (m) => m.descontos }, { titulo: "Custo das peças", valor: (m) => m.custo_pecas },
      { titulo: "Despesas", valor: (m) => m.despesas }, { titulo: "Resultado", valor: (m) => m.resultado }, { titulo: "Recebido (caixa)", valor: (m) => m.recebido }, { titulo: "Pago (caixa)", valor: (m) => m.pago },
    ], meses);
  };
  const exportarFluxo = () => baixarCSV<Semana>("fluxo-de-caixa-previsto", [
    { titulo: "Semana", valor: (s) => (s.atrasado ? `Vencidos até ${dataBR(s.semana_fim)}` : `${dataBR(s.semana_inicio)} a ${dataBR(s.semana_fim)}`) },
    { titulo: "A receber", valor: (s) => s.a_receber }, { titulo: "A pagar", valor: (s) => s.a_pagar }, { titulo: "Saldo projetado", valor: (s) => s.saldo_projetado },
  ], semanas);

  if (mensal.isLoading) return <LoadingSkeleton />;
  const carregando = mensal.isFetching || dre.isFetching;

  return (
    <div className="space-y-6">
      <PageHeader title="Relatório Financeiro" description="Faturamento, custos, despesas, resultado e fluxo de caixa — mesma base do DRE"
        breadcrumbs={[{ label: "Relatórios" }, { label: "Financeiro" }]}
        action={<Button variant="outline" onClick={exportar} disabled={!meses.length} data-testid="rf-exportar"><Download className="mr-2 size-4" /> Exportar CSV</Button>} />

      <div className="flex flex-wrap items-center gap-2" data-testid="rf-periodo">
        {([["mes", "Mês atual"], ["mes_anterior", "Mês anterior"], ["3m", "3 meses"], ["6m", "6 meses"], ["12m", "12 meses"], ["ano", "Este ano"]] as const).map(([k, l]) => (
          <Button key={k} size="sm" variant={atalho === k ? "default" : "outline"} onClick={() => escolher(k)}>{l}</Button>
        ))}
        <Input type="date" aria-label="De" className="h-8 w-40" value={de} onChange={(e) => { if (e.target.value) { setAtalho("custom"); setPer({ de: e.target.value, ate }); } }} />
        <span className="text-xs text-muted-foreground">até</span>
        <Input type="date" aria-label="Até" className="h-8 w-40" value={ate} onChange={(e) => { if (e.target.value) { setAtalho("custom"); setPer({ de, ate: e.target.value }); } }} />
        {carregando && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
      </div>

      <div className={`grid grid-cols-2 gap-3 lg:grid-cols-5 ${carregando ? "opacity-60" : ""}`}>
        {[
          { l: "Faturado", v: moeda(tot.faturado), s: `${tot.os} OS · ticket ${moeda(dre.data?.ticket_medio)}`, i: TrendingUp, c: "text-success" },
          { l: "Custo das peças", v: moeda(tot.cmv), s: tot.faturado ? `${((tot.cmv / tot.faturado) * 100).toFixed(1)}% do faturado` : "", i: TrendingDown, c: "text-warning" },
          { l: "Despesas", v: moeda(tot.despesas), s: "contas com vencimento no período", i: TrendingDown, c: "text-danger" },
          { l: "Resultado", v: moeda(tot.resultado), s: tot.faturado ? `margem ${((tot.resultado / Math.max(1, tot.faturado - tot.descontos)) * 100).toFixed(1)}%` : "", i: DollarSign, c: tot.resultado >= 0 ? "text-success" : "text-danger" },
          { l: "Caixa: recebido − pago", v: moeda(tot.recebido - tot.pago), s: `${moeda(tot.recebido)} − ${moeda(tot.pago)}`, i: Wallet, c: "text-blue-400" },
        ].map((k) => (
          <Card key={k.l}><CardContent className="p-4">
            <div className="mb-1 flex items-center gap-2"><k.i className={`size-4 ${k.c}`} /><p className="text-xs text-muted-foreground">{k.l}</p></div>
            <p className={`text-lg font-bold ${k.c}`} data-testid={`rf-${k.l}`}>{k.v}</p><p className="text-[11px] text-muted-foreground">{k.s}</p>
          </CardContent></Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-base">Mês a mês (competência)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={grafico}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" /><XAxis dataKey="mes" fontSize={11} /><YAxis tickFormatter={curto} fontSize={11} />
                <Tooltip formatter={(v: number) => moeda(v)} /><Legend />
                <Bar dataKey="Faturado" fill="#10b981" /><Bar dataKey="Custo peças" fill="#f59e0b" /><Bar dataKey="Despesas" fill="#ef4444" /><Bar dataKey="Resultado" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Despesas por categoria</CardTitle></CardHeader>
          <CardContent className="space-y-1.5 text-sm" data-testid="rf-categorias">
            {categorias.map(([c, v]) => (
              <div key={c}>
                <div className="flex justify-between"><span>{CATEGORIA[c] ?? c}</span><span>{moeda(v)}</span></div>
                <div className="h-1.5 rounded bg-muted"><div className="h-1.5 rounded bg-danger" style={{ width: `${Math.min(100, (v / Math.max(1, categorias[0]![1])) * 100)}%` }} /></div>
              </div>
            ))}
            {!categorias.length && <p className="text-muted-foreground">Sem despesas no período.</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Mês a mês — tabela</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto p-0" tabIndex={0} role="region" aria-label="Tabela do relatório">
          <table className="w-full min-w-[760px] text-sm" data-testid="rf-tabela">
            <thead className="border-b bg-muted/30 text-xs text-muted-foreground"><tr>
              {["Mês", "OS", "Faturado", "Descontos", "Custo peças", "Despesas", "Resultado", "Recebido", "Pago"].map((h) => <th key={h} className={`px-3 py-2 ${h === "Mês" ? "text-left" : "text-right"}`}>{h}</th>)}
            </tr></thead>
            <tbody className="divide-y">
              {meses.map((m) => (
                <tr key={m.mes}>
                  <td className="px-3 py-1.5">{((t) => t.charAt(0).toUpperCase() + t.slice(1))(new Date(`${m.mes}T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }))}</td>
                  <td className="px-3 py-1.5 text-right">{m.qtd_os}</td><td className="px-3 py-1.5 text-right">{moeda(m.faturado)}</td><td className="px-3 py-1.5 text-right">{moeda(m.descontos)}</td>
                  <td className="px-3 py-1.5 text-right">{moeda(m.custo_pecas)}</td><td className="px-3 py-1.5 text-right">{moeda(m.despesas)}</td>
                  <td className={`px-3 py-1.5 text-right font-medium ${m.resultado < 0 ? "text-danger" : "text-success"}`}>{moeda(m.resultado)}</td>
                  <td className="px-3 py-1.5 text-right">{moeda(m.recebido)}</td><td className="px-3 py-1.5 text-right">{moeda(m.pago)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t font-semibold"><tr>
              <td className="px-3 py-2">Total</td><td className="px-3 py-2 text-right">{tot.os}</td><td className="px-3 py-2 text-right">{moeda(tot.faturado)}</td><td className="px-3 py-2 text-right">{moeda(tot.descontos)}</td>
              <td className="px-3 py-2 text-right">{moeda(tot.cmv)}</td><td className="px-3 py-2 text-right">{moeda(tot.despesas)}</td><td className="px-3 py-2 text-right">{moeda(tot.resultado)}</td>
              <td className="px-3 py-2 text-right">{moeda(tot.recebido)}</td><td className="px-3 py-2 text-right">{moeda(tot.pago)}</td>
            </tr></tfoot>
          </table>
        </CardContent>
      </Card>

      <Card data-testid="rf-fluxo">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base">Fluxo de caixa previsto (próximas 12 semanas)</CardTitle>
          <Button variant="outline" size="sm" onClick={exportarFluxo} disabled={!semanas.length}><Download className="mr-1 size-4" /> CSV</Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">Parte do saldo atual de todas as contas (caixa, banco, PIX) e soma o que vence a receber e a pagar em cada semana. Títulos vencidos entram na primeira linha.</p>
          {atrasado && (atrasado.a_receber > 0 || atrasado.a_pagar > 0) && (
            <p className="flex items-center gap-2 rounded-md border border-warning-strong/30 bg-warning-strong/10 px-3 py-2 text-sm"><AlertTriangle className="size-4 text-warning" />
              Vencidos e em aberto: a receber {moeda(atrasado.a_receber)} · a pagar {moeda(atrasado.a_pagar)}</p>
          )}
          {menorSaldo.saldo_projetado < 0 && <p className="text-sm text-danger" data-testid="rf-alerta-saldo">Atenção: o saldo projetado fica negativo ({moeda(menorSaldo.saldo_projetado)}) na semana de {dataBR(menorSaldo.semana_inicio)}.</p>}
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={semanas.filter((s) => !s.atrasado).map((s) => ({ semana: dataBR(s.semana_inicio).slice(0, 5), "A receber": s.a_receber, "A pagar": s.a_pagar, Saldo: s.saldo_projetado }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" /><XAxis dataKey="semana" fontSize={11} /><YAxis tickFormatter={curto} fontSize={11} />
              <Tooltip formatter={(v: number) => moeda(v)} /><Legend />
              <Line type="monotone" dataKey="A receber" stroke="#10b981" /><Line type="monotone" dataKey="A pagar" stroke="#ef4444" /><Line type="monotone" dataKey="Saldo" stroke="#3b82f6" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
