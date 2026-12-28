// FEAT-MKT-001 — Marketing > Satisfação: NPS, CES, notas por aspecto, taxa de resposta, cliques no Google,
// evolução por mês, por mecânico e por serviço. Explicações em Marketing > Como funciona.
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { PageHeader } from "@/components/shared/PageHeader";
import { AbasTela, ABAS_PESQUISAS } from "@/components/shared/AbasTela";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMetricasPesquisa } from "@/hooks/usePesquisas";
import { ASPECTOS, dataNoFuso, faixaNps, fusoEmpresa, indiceNps } from "@/lib/marketing";
import { useConfigOficina } from "@/hooks/useConfigOficina";

export const Route = createFileRoute("/_app/marketing/satisfacao")({ component: SatisfacaoPage });

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function SatisfacaoPage() {
  const { config } = useConfigOficina();
  const fuso = fusoEmpresa(config); // fuso da empresa (Configurações > Oficina)
  const iso = (d: Date) => dataNoFuso(d, fuso);
  const [inicio, setInicio] = useState(iso(new Date(Date.now() - 89 * 86400000)));
  const [fim, setFim] = useState(iso(new Date()));
  const { data: m, isLoading } = useMetricasPesquisa(inicio, fim);
  const nps = m ? indiceNps(m.promotores, m.detratores, m.respondidas) : null;
  const faixa = faixaNps(nps);
  const mensal = (m?.por_mes ?? []).map((x) => ({ ...x, rotulo: `${MES[Number(x.mes.slice(5)) - 1]}/${x.mes.slice(2, 4)}` }));

  return (
    <div className="space-y-4">
      <MarketingNav />
      <AbasTela abas={ABAS_PESQUISAS} rotulo="Pesquisas de satisfação" />
      <PageHeader title="Pesquisas de satisfação: resultados" description="Resultado das pesquisas pós-serviço: lealdade (NPS), facilidade (CES) e notas por aspecto."
        action={<Button asChild variant="outline"><Link to="/marketing/como-funciona"><BookOpen className="mr-1 size-4" /> Como funciona</Link></Button>} />

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1"><Label htmlFor="s-ini" className="text-xs">De</Label><Input id="s-ini" type="date" value={inicio} max={fim} onChange={(e) => setInicio(e.target.value)} className="h-9 w-40" /></div>
        <div className="space-y-1"><Label htmlFor="s-fim" className="text-xs">Até</Label><Input id="s-fim" type="date" value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} className="h-9 w-40" /></div>
        {[30, 90, 365].map((n) => <Button key={n} size="sm" variant="outline" onClick={() => { setInicio(iso(new Date(Date.now() - (n - 1) * 86400000))); setFim(iso(new Date())); }}>{n === 365 ? "12 meses" : `${n} dias`}</Button>)}
      </div>

      {isLoading || !m ? <p className="text-sm text-muted-foreground">Carregando…</p> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="s-cartoes">
            <Card><CardContent className="p-3">
              <p className="text-xs text-muted-foreground">NPS (lealdade)</p>
              <p className={`text-3xl font-bold ${faixa.cor}`}>{nps == null ? "—" : nps > 0 ? `+${nps}` : nps}</p>
              <p className="text-[11px] text-muted-foreground">{faixa.rotulo} · escala −100 a +100</p>
            </CardContent></Card>
            <Card><CardContent className="p-3">
              <p className="text-xs text-muted-foreground">CES (facilidade)</p>
              <p className="text-3xl font-bold">{m.ces_medio == null ? "—" : Number(m.ces_medio).toFixed(1).replace(".", ",")}<span className="text-base font-normal text-muted-foreground">/5</span></p>
              <p className="text-[11px] text-muted-foreground">{m.ces_respostas ? `${pct(m.ces_facil, m.ces_respostas)}% acharam fácil · ${m.ces_dificil} difícil` : "sem respostas"}</p>
            </CardContent></Card>
            <Card><CardContent className="p-3">
              <p className="text-xs text-muted-foreground">Taxa de resposta</p>
              <p className="text-3xl font-bold">{m.enviadas ? `${pct(m.respondidas, m.enviadas)}%` : "—"}</p>
              <p className="text-[11px] text-muted-foreground">{m.respondidas} de {m.enviadas} enviadas · {m.pendentes} na fila</p>
            </CardContent></Card>
            <Card><CardContent className="p-3">
              <p className="text-xs text-muted-foreground">Foram avaliar no Google</p>
              <p className="text-3xl font-bold">{m.cliques_google}</p>
              <p className="text-[11px] text-muted-foreground">{m.respondidas ? `${pct(m.cliques_google, m.respondidas)}% de quem respondeu` : "—"} · site: {m.cliques_site}</p>
            </CardContent></Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Composição do NPS</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {m.respondidas === 0 ? <p className="text-sm text-muted-foreground">Sem respostas no período.</p> : (
                  <>
                    <div className="flex h-6 overflow-hidden rounded" data-testid="s-composicao">
                      <div className="bg-danger-solid" style={{ width: `${pct(m.detratores, m.respondidas)}%` }} />
                      <div className="bg-warning-strong" style={{ width: `${pct(m.neutros, m.respondidas)}%` }} />
                      <div className="bg-success-solid" style={{ width: `${pct(m.promotores, m.respondidas)}%` }} />
                    </div>
                    <div className="grid grid-cols-3 text-center text-xs">
                      <div><p className="font-semibold text-danger">{m.detratores} detratores</p><p className="text-muted-foreground">notas 0–6 · {pct(m.detratores, m.respondidas)}%</p></div>
                      <div><p className="font-semibold text-warning-strong">{m.neutros} neutros</p><p className="text-muted-foreground">notas 7–8 · {pct(m.neutros, m.respondidas)}%</p></div>
                      <div><p className="font-semibold text-success-strong">{m.promotores} promotores</p><p className="text-muted-foreground">notas 9–10 · {pct(m.promotores, m.respondidas)}%</p></div>
                    </div>
                  </>
                )}
                <p className="pt-1 text-xs text-muted-foreground">
                  Notas baixas para tratar: <b>{m.tratamento.aberto}</b> em aberto · {m.tratamento.contatado} contatados · {m.tratamento.resolvido} resolvidos.{" "}
                  <Link to="/marketing/pesquisas" className="underline">Ver lista</Link>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Notas por aspecto (1 a 5)</CardTitle></CardHeader>
              <CardContent className="space-y-2" data-testid="s-aspectos">
                {ASPECTOS.map((a) => {
                  const v = m.aspectos[a.k];
                  return (
                    <div key={a.k} className="flex items-center gap-2 text-sm">
                      <span className="w-40 shrink-0">{a.nome}</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded bg-muted"><div className="h-full rounded bg-[#338ced]" style={{ width: `${v ? (Number(v) / 5) * 100 : 0}%` }} /></div>
                      <span className="w-10 text-right font-medium">{v == null ? "—" : Number(v).toFixed(1).replace(".", ",")}</span>
                    </div>
                  );
                })}
                <p className="text-xs text-muted-foreground">O aspecto com a menor nota é por onde começar a melhorar.</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">NPS por mês</CardTitle></CardHeader>
            <CardContent>
              {mensal.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Sem respostas no período.</p> : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={mensal} margin={{ left: 0, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.08} />
                    <XAxis dataKey="rotulo" tick={{ fontSize: 11, fill: "currentColor" }} tickLine={false} axisLine={false} />
                    <YAxis domain={[-100, 100]} ticks={[-100, -50, 0, 50, 100]} tick={{ fontSize: 11, fill: "currentColor" }} tickLine={false} axisLine={false} width={36} />
                    <ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.3} />
                    <Tooltip cursor={{ fillOpacity: 0.06 }} contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                      formatter={(v: number) => [v, "NPS"]} labelFormatter={(l: string, p) => { const x = p?.[0]?.payload as (typeof mensal)[number] | undefined; return x ? `${l} · ${x.respostas} respostas · CES ${x.ces ?? "—"}` : l; }} />
                    <Bar dataKey="nps" name="NPS" fill="#338ced" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Por mecânico</CardTitle></CardHeader>
              <CardContent>
                <table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-1">Mecânico</th><th className="py-1 text-right">Respostas</th><th className="py-1 text-right">NPS</th><th className="py-1 text-right">CES</th></tr></thead>
                  <tbody>{m.por_mecanico.map((x) => <tr key={x.nome} className="border-b border-border/50"><td className="py-1">{x.nome}</td><td className="py-1 text-right">{x.respostas}</td><td className="py-1 text-right">{x.nps}</td><td className="py-1 text-right">{x.ces ?? "—"}</td></tr>)}
                    {m.por_mecanico.length === 0 && <tr><td colSpan={4} className="py-3 text-center text-muted-foreground">Sem respostas.</td></tr>}</tbody></table>
                <p className="mt-1 text-xs text-muted-foreground">Depende do mecânico estar atribuído na OS.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Por serviço (10 mais respondidos)</CardTitle></CardHeader>
              <CardContent>
                <table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-1">Serviço</th><th className="py-1 text-right">Respostas</th><th className="py-1 text-right">NPS</th></tr></thead>
                  <tbody>{m.por_servico.map((x) => <tr key={x.servico} className="border-b border-border/50"><td className="py-1">{x.servico}</td><td className="py-1 text-right">{x.respostas}</td><td className="py-1 text-right">{x.nps}</td></tr>)}
                    {m.por_servico.length === 0 && <tr><td colSpan={3} className="py-3 text-center text-muted-foreground">Sem respostas.</td></tr>}</tbody></table>
              </CardContent>
            </Card>
          </div>
          <p className="text-xs text-muted-foreground">Poucas respostas oscilam muito: considere o NPS confiável a partir de umas 30 respostas no período.</p>
        </>
      )}
    </div>
  );
}
