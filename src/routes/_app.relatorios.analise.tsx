// FEAT-REL-OS-002 — Análise de OS: faturamento mês a mês (mão de obra × peças), ticket médio, tipo de atendimento
// (garantia/retorno = qualidade), serviços e peças mais vendidos, modelos mais atendidos.
// Dados: RPC relatorio_os_analise (migration 044) — período inteiro calculado no banco, sem canceladas.
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/format";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/relatorios/analise")({
  head: () => ({ meta: [{ title: "Análise de OS | OficinaCalc Pro" }] }),
  component: AnalisePage,
});

interface Analise {
  resumo: { os: number; faturamento: number; mao_obra: number; pecas: number; ticket_medio: number; veiculos: number; clientes: number };
  mensal: Array<{ mes: string; os: number; faturamento: number; mao_obra: number; pecas: number; ticket_medio: number }>;
  tipo_atendimento: Array<{ tipo: string; os: number; total: number }>;
  servicos: Array<{ nome: string; vezes: number; os: number; total: number }>;
  pecas: Array<{ codigo: string | null; nome: string; quantidade: number; os: number; total: number }>;
  modelos: Array<{ modelo: string; os: number; veiculos: number; total: number }>;
}

// séries categóricas validadas (paleta de referência, tema escuro: slots 1 e 2)
const COR_MAO_OBRA = "#338ced";
const COR_PECAS = "#e76624";
const QUALIDADE = ["GARANTIA", "RETORNO"];

const iso = (d: Date) => d.toISOString().slice(0, 10);
function periodo(p: string): [string, string] {
  const hoje = new Date();
  if (p === "12m") return [iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), iso(hoje)];
  if (p === "ano") return [iso(new Date(hoje.getFullYear(), 0, 1)), iso(hoje)];
  if (p === "ano_anterior") return [iso(new Date(hoje.getFullYear() - 1, 0, 1)), iso(new Date(hoje.getFullYear() - 1, 11, 31))];
  if (p === "tudo") return ["2000-01-01", iso(hoje)];
  return [iso(new Date(hoje.getFullYear(), hoje.getMonth() - 2, 1)), iso(hoje)]; // 3m
}
const moeda0 = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "—");
const nomeMes = (m: string) => {
  const [a, mm] = m.split("-");
  return `${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(mm) - 1]}/${a!.slice(2)}`;
};

function AnalisePage() {
  const [preset, setPreset] = useState("12m");
  const [ini, setIni] = useState(periodo("12m")[0]);
  const [fim, setFim] = useState(periodo("12m")[1]);
  const aplicar = (p: string) => { setPreset(p); if (p !== "custom") { const [a, b] = periodo(p); setIni(a); setFim(b); } };

  const q = useQuery({
    queryKey: ["relatorio-os-analise", ini, fim],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("relatorio_os_analise", { p_inicio: ini, p_fim: fim });
      if (error) throw new Error(error.message);
      return data as unknown as Analise;
    },
  });
  const a = q.data;
  const r = a?.resumo;
  const mensal = useMemo(() => (a?.mensal ?? []).map((m) => ({ ...m, rotulo: nomeMes(m.mes) })), [a]);
  const totalTipos = (a?.tipo_atendimento ?? []).reduce((s, t) => s + t.os, 0);
  const qualidade = (a?.tipo_atendimento ?? []).filter((t) => QUALIDADE.includes(t.tipo)).reduce((s, t) => s + t.os, 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Análise de OS" description="Faturamento, ticket médio, mix de mão de obra e peças, serviços, peças e modelos — período inteiro, sem OS canceladas."
        breadcrumbs={[{ label: "Relatórios" }, { label: "Análise de OS" }]} />

      <div className="flex flex-wrap gap-3">
        <Select value={preset} onValueChange={aplicar}>
          <SelectTrigger className="w-48" aria-label="Período"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="3m">Últimos 3 meses</SelectItem>
            <SelectItem value="12m">Últimos 12 meses</SelectItem>
            <SelectItem value="ano">Este ano</SelectItem>
            <SelectItem value="ano_anterior">Ano anterior</SelectItem>
            <SelectItem value="tudo">Todo o histórico</SelectItem>
            <SelectItem value="custom">Personalizado</SelectItem>
          </SelectContent>
        </Select>
        {preset === "custom" && (
          <>
            <Input type="date" value={ini} onChange={(e) => setIni(e.target.value)} className="w-44" aria-label="Início" />
            <Input type="date" value={fim} onChange={(e) => setFim(e.target.value)} className="w-44" aria-label="Fim" />
          </>
        )}
      </div>

      {q.isLoading ? <LoadingSkeleton cards={4} /> : q.error ? (
        <p className="text-sm text-destructive">{(q.error as Error).message}</p>
      ) : r && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="analise-resumo">
            {[
              { l: "Faturamento", v: moeda0(r.faturamento), s: `${r.os.toLocaleString("pt-BR")} OS` },
              { l: "Ticket médio", v: formatCurrency(r.ticket_medio), s: "por OS" },
              { l: "Mão de obra / peças", v: `${pct(r.mao_obra, r.mao_obra + r.pecas)} / ${pct(r.pecas, r.mao_obra + r.pecas)}`, s: `${moeda0(r.mao_obra)} / ${moeda0(r.pecas)}` },
              { l: "Veículos / clientes", v: `${r.veiculos.toLocaleString("pt-BR")} / ${r.clientes.toLocaleString("pt-BR")}`, s: "atendidos no período" },
            ].map((c) => (
              <Card key={c.l}><CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{c.l}</p>
                <p className="text-lg font-bold">{c.v}</p>
                <p className="text-xs text-muted-foreground">{c.s}</p>
              </CardContent></Card>
            ))}
          </div>

          <Card>
            <CardHeader><CardTitle className="text-sm">Faturamento por mês — mão de obra e peças</CardTitle></CardHeader>
            <CardContent>
              {mensal.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Sem OS no período.</p> : (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={mensal} margin={{ left: 8, right: 8, top: 8 }} barCategoryGap="25%">
                    <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.08} />
                    <XAxis dataKey="rotulo" tick={{ fontSize: 11, fill: "currentColor" }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "currentColor" }} tickLine={false} axisLine={false} width={64}
                      tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)} mil` : String(v))} />
                    <Tooltip cursor={{ fillOpacity: 0.06 }}
                      contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                      formatter={(v: number, nome: string) => [formatCurrency(Number(v)), nome]}
                      labelFormatter={(l: string, p) => {
                        const m = p?.[0]?.payload as (typeof mensal)[number] | undefined;
                        return m ? `${l} · ${m.os} OS · total ${formatCurrency(m.faturamento)} · ticket ${formatCurrency(m.ticket_medio)}` : l;
                      }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v: string) => <span style={{ color: "hsl(var(--foreground))" }}>{v}</span>} />
                    <Bar dataKey="mao_obra" name="Mão de obra" stackId="f" fill={COR_MAO_OBRA} stroke="hsl(var(--card))" strokeWidth={2} />
                    <Bar dataKey="pecas" name="Peças" stackId="f" fill={COR_PECAS} radius={[4, 4, 0, 0]} stroke="hsl(var(--card))" strokeWidth={2} />
                  </BarChart>
                </ResponsiveContainer>
              )}
              {mensal.length > 0 && (
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer text-muted-foreground">Ver tabela mês a mês</summary>
                  <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label="Tabela mês a mês">
                  <table className="w-full whitespace-nowrap">
                    <thead className="text-muted-foreground"><tr>{["Mês", "OS", "Mão de obra", "Peças", "Faturamento", "Ticket médio"].map((h) => <th key={h} className="px-2 py-1 text-left font-medium">{h}</th>)}</tr></thead>
                    <tbody>{mensal.map((m) => (
                      <tr key={m.mes} className="border-t border-border">
                        <td className="px-2 py-1">{m.rotulo}</td><td className="px-2 py-1">{m.os}</td>
                        <td className="px-2 py-1">{formatCurrency(m.mao_obra)}</td><td className="px-2 py-1">{formatCurrency(m.pecas)}</td>
                        <td className="px-2 py-1 font-medium">{formatCurrency(m.faturamento)}</td><td className="px-2 py-1">{formatCurrency(m.ticket_medio)}</td>
                      </tr>))}</tbody>
                  </table>
                  </div>
                </details>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-sm">Tipo de atendimento</CardTitle></CardHeader>
              <CardContent className="space-y-2" data-testid="analise-tipos">
                <p className="text-xs text-muted-foreground">
                  Garantia + retorno: <strong className="text-foreground">{qualidade} OS ({pct(qualidade, totalTipos)})</strong> — indicador de qualidade (quanto menor, melhor).
                </p>
                <TabelaRank linhas={(a?.tipo_atendimento ?? []).map((t) => ({ k: t.tipo, a: t.tipo, b: `${t.os} OS · ${pct(t.os, totalTipos)}`, v: t.total, destaque: QUALIDADE.includes(t.tipo) }))} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Modelos mais atendidos</CardTitle></CardHeader>
              <CardContent>
                <TabelaRank linhas={(a?.modelos ?? []).map((m) => ({ k: m.modelo, a: m.modelo || "sem modelo", b: `${m.os} OS · ${m.veiculos} veículo(s)`, v: m.total }))} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Serviços mais feitos</CardTitle></CardHeader>
              <CardContent>
                <TabelaRank linhas={(a?.servicos ?? []).map((s) => ({ k: s.nome, a: s.nome, b: `${s.vezes}× em ${s.os} OS`, v: s.total }))} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Peças que mais faturaram</CardTitle></CardHeader>
              <CardContent>
                <TabelaRank linhas={(a?.pecas ?? []).map((p) => ({ k: `${p.codigo}-${p.nome}`, a: `${p.codigo ? `${p.codigo} · ` : ""}${p.nome}`, b: `${p.quantidade.toLocaleString("pt-BR")} un. em ${p.os} OS`, v: p.total }))} />
              </CardContent>
            </Card>
          </div>
          <p className="text-xs text-muted-foreground">
            “SERVICOS DIVERSOS” e nomes parecidos (ex.: variações de alinhamento) vêm do sistema antigo; padronizar o catálogo deixa este ranking mais preciso.
          </p>
        </>
      )}
    </div>
  );
}

/** lista ranqueada: barra fina proporcional ao valor (uma só cor; valor sempre em texto) */
function TabelaRank({ linhas }: { linhas: Array<{ k: string; a: string; b: string; v: number; destaque?: boolean }> }) {
  if (!linhas.length) return <p className="py-4 text-center text-sm text-muted-foreground">Sem dados no período.</p>;
  const max = Math.max(...linhas.map((l) => l.v), 1);
  return (
    <ul className="space-y-2">
      {linhas.map((l) => (
        <li key={l.k} className="text-sm" title={`${l.a}: ${formatCurrency(l.v)}`}>
          <div className="flex items-baseline justify-between gap-2">
            <span className={`min-w-0 truncate ${l.destaque ? "font-semibold text-warning-strong" : ""}`}>{l.a}</span>
            <span className="shrink-0 font-medium tabular-nums">{formatCurrency(l.v)}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 rounded-full bg-muted/50">
              <div className="h-1.5 rounded-full" style={{ width: `${Math.max(2, (l.v / max) * 100)}%`, background: COR_MAO_OBRA }} />
            </div>
            <span className="shrink-0 text-[11px] text-muted-foreground">{l.b}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
