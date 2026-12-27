// PDV-001 — relatório de vendas do balcão: resumo, formas de pagamento, produtos mais vendidos, vendedores, clientes e
// vendas por dia (função relatorio_vendas, migration 110). Opcional: somar as peças vendidas nas OS ao ranking de produtos.
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer, Receipt, ShoppingCart, Undo2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { CancelarVenda } from "@/components/vendas/CancelarVenda";
import { DevolverVenda } from "@/components/vendas/DevolverVenda";
import { imprimirDanfeDaVenda } from "@/lib/danfeNfce";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "@/lib/format";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/relatorios/vendas")({
  head: () => ({ meta: [{ title: "Relatório de vendas | OficinaCalc Pro" }] }),
  component: RelatorioVendas,
});

interface Rel {
  resumo: { vendas: number; canceladas?: number; devolucoes?: { quantidade: number; valor: number }; faturamento: number; descontos: number; ticket_medio: number; itens: number; custo: number; sem_custo: number; consumidor_final: number };
  por_forma: Array<{ forma: string; vendas: number; valor: number }>;
  produtos: Array<{ peca_id: string | null; codigo: string | null; nome: string; marca: string | null; quantidade: number; valor: number; custo: number; vendas: number; no_balcao: number; estoque: number | null }>;
  por_vendedor: Array<{ nome: string; vendas: number; valor: number }>;
  por_dia: Array<{ dia: string; vendas: number; valor: number }>;
  clientes: Array<{ cliente_id: string | null; nome: string; vendas: number; valor: number }>;
  ultimas: Array<{ id: string; numero: string; quando: string; total: number; cliente: string; nfce: string | null }>;
}
const FORMA: Record<string, string> = { pix: "PIX", dinheiro: "Dinheiro", debito: "Débito", credito: "Crédito", boleto: "Boleto", transferencia: "Transferência", cheque: "Cheque", parcelado: "Parcelado" };
const iso = (d: Date) => d.toLocaleDateString("sv-SE");
const pct = (v: number) => `${(Number.isFinite(v) ? v : 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const n = (v: number) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

function baixarCsv(nome: string, linhas: Array<Array<string | number>>) {
  const csv = linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" }));
  a.download = nome; a.click(); URL.revokeObjectURL(a.href);
}

function RelatorioVendas() {
  const hoje = new Date();
  const [de, setDe] = useState(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
  const [ate, setAte] = useState(iso(hoje));
  const [comOS, setComOS] = useState(false);
  const [cancelar, setCancelar] = useState<{ id: string; numero: string; total: number } | null>(null);
  const [devolver, setDevolver] = useState<{ id: string; numero: string } | null>(null);
  const atalho = (dias: number | "mes") => {
    const h = new Date();
    if (dias === "mes") { setDe(iso(new Date(h.getFullYear(), h.getMonth(), 1))); setAte(iso(h)); return; }
    const d = new Date(); d.setDate(d.getDate() - dias + 1); setDe(iso(d)); setAte(iso(h));
  };
  const q = useQuery({
    queryKey: ["relatorio-vendas", de, ate, comOS],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)("relatorio_vendas", { p_de: de, p_ate: ate, p_incluir_os: comOS });
      if (error) throw new Error(error.message);
      return data as Rel;
    },
  });
  const r = q.data;
  const margem = r && r.resumo.faturamento > 0 ? ((r.resumo.faturamento - r.resumo.custo) / r.resumo.faturamento) * 100 : 0;

  return (
    <div className="space-y-4">
      <PageHeader title="Relatório de vendas" description="Vendas do balcão: quanto vendeu, como recebeu, o que mais saiu e quem vendeu."
        breadcrumbs={[{ label: "Relatórios" }, { label: "Vendas" }]}
        action={<Button asChild size="sm"><Link to="/vendas/balcao"><ShoppingCart className="mr-1 size-4" aria-hidden /> Nova venda</Link></Button>} />

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-4 text-sm">
          <div className="space-y-1"><Label htmlFor="rv-de">De</Label><Input id="rv-de" type="date" value={de} onChange={(e) => e.target.value && setDe(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="rv-ate">Até</Label><Input id="rv-ate" type="date" value={ate} onChange={(e) => e.target.value && setAte(e.target.value)} /></div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" onClick={() => atalho(1)}>Hoje</Button>
            <Button size="sm" variant="outline" onClick={() => atalho(7)}>7 dias</Button>
            <Button size="sm" variant="outline" onClick={() => atalho("mes")}>Este mês</Button>
            <Button size="sm" variant="outline" onClick={() => atalho(90)}>90 dias</Button>
          </div>
          <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={comOS} onChange={(e) => setComOS(e.target.checked)} data-testid="rv-com-os" /> Somar as peças vendidas nas OS ao ranking de produtos</label>
        </CardContent>
      </Card>

      {q.isLoading ? <LoadingSkeleton /> : q.error ? <p className="text-sm text-danger">{(q.error as Error).message}</p> : r && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5" data-testid="rv-resumo">
            {[
              ["Vendas", n(r.resumo.vendas), `${r.resumo.consumidor_final} para consumidor final${r.resumo.canceladas ? ` · ${r.resumo.canceladas} cancelada(s)` : ""}`],
              ["Faturamento", formatCurrency(r.resumo.faturamento), [r.resumo.descontos > 0 ? `descontos ${formatCurrency(r.resumo.descontos)}` : "sem descontos", r.resumo.devolucoes?.quantidade ? `${r.resumo.devolucoes.quantidade} devolução(ões) de ${formatCurrency(r.resumo.devolucoes.valor)}` : ""].filter(Boolean).join(" · ")],
              ["Ticket médio", formatCurrency(r.resumo.ticket_medio), `${n(r.resumo.itens)} itens vendidos`],
              ["Custo das peças", formatCurrency(r.resumo.custo), r.resumo.sem_custo > 0 ? `${r.resumo.sem_custo} item(ns) sem custo (avulsos)` : "pelo custo de cada baixa"],
              ["Margem", pct(margem), formatCurrency(r.resumo.faturamento - r.resumo.custo)],
            ].map(([t, v, s]) => (
              <Card key={t}><CardContent className="space-y-0.5 pt-4"><p className="text-xs text-muted-foreground">{t}</p><p className="text-xl font-bold">{v}</p><p className="text-[11px] text-muted-foreground">{s}</p></CardContent></Card>
            ))}
          </div>

          {r.resumo.vendas === 0 && <p className="text-sm text-muted-foreground">Nenhuma venda no balcão neste período. As vendas aparecem aqui assim que forem finalizadas em <Link to="/vendas/balcao" className="underline">Venda balcão</Link>.</p>}

          {r.por_dia.length > 1 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Vendas por dia</CardTitle></CardHeader>
              <CardContent className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={r.por_dia.map((d) => ({ ...d, rotulo: new Date(`${d.dia}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) }))}>
                    <XAxis dataKey="rotulo" fontSize={11} /><YAxis fontSize={11} width={60} tickFormatter={(v: number) => formatCurrency(v)} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} labelFormatter={(l) => `Dia ${l}`} />
                    <Bar dataKey="valor" name="Vendido" fill="hsl(217 91% 60%)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">Produtos mais vendidos{comOS ? " (balcão + OS)" : ""}</CardTitle>
              <Button size="sm" variant="outline" disabled={r.produtos.length === 0} onClick={() => baixarCsv(`produtos-vendidos-${de}-a-${ate}.csv`,
                [["Código", "Produto", "Marca", "Quantidade", "Vendido (R$)", "Custo (R$)", "Margem (%)", "Vendas", "Estoque atual"],
                 ...r.produtos.map((p) => [p.codigo ?? "avulso", p.nome, p.marca ?? "", n(p.quantidade), n(p.valor), n(p.custo), p.valor > 0 ? n(((p.valor - p.custo) / p.valor) * 100) : "", p.vendas, p.estoque ?? ""])])}>
                <Download className="mr-1 size-4" aria-hidden /> CSV
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto" role="region" aria-label="Produtos mais vendidos" tabIndex={0}>
                <Table data-testid="rv-produtos">
                  <TableHeader><TableRow><TableHead>Produto</TableHead><TableHead className="text-right">Qtd</TableHead><TableHead className="text-right">Vendido</TableHead><TableHead className="text-right">Margem</TableHead><TableHead className="text-right">Estoque</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {r.produtos.length === 0 && <TableRow><TableCell colSpan={5} className="text-muted-foreground">Sem produtos no período.</TableCell></TableRow>}
                    {r.produtos.map((p, i) => (
                      <TableRow key={`${p.peca_id ?? p.nome}-${i}`}>
                        <TableCell><span className="font-medium">{p.nome}</span><span className="block text-xs text-muted-foreground">{p.codigo ?? "avulso"}{p.marca ? ` · ${p.marca}` : ""}</span></TableCell>
                        <TableCell className="text-right">{n(p.quantidade)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(p.valor)}</TableCell>
                        <TableCell className="text-right">{p.custo > 0 && p.valor > 0 ? pct(((p.valor - p.custo) / p.valor) * 100) : "—"}</TableCell>
                        <TableCell className="text-right">{p.estoque ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            <Lista titulo="Formas de pagamento" linhas={r.por_forma.map((f) => [FORMA[f.forma] ?? f.forma, `${f.vendas} venda(s)`, f.valor])} />
            <Lista titulo="Por vendedor" linhas={r.por_vendedor.map((v) => [v.nome, `${v.vendas} venda(s)`, v.valor])} />
            <Lista titulo="Clientes que mais compraram" linhas={r.clientes.map((c) => [c.nome, `${c.vendas} venda(s)`, c.valor])} />
          </div>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Últimas vendas</CardTitle></CardHeader>
            <CardContent>
              {r.ultimas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma venda no período.</p> : (
                <ul className="divide-y text-sm" data-testid="rv-ultimas">
                  {r.ultimas.map((u) => (
                    <li key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1.5">
                      <Link to="/os/$id" params={{ id: u.id }} className="font-medium underline-offset-4 hover:underline">{u.numero}</Link>
                      <span className="text-muted-foreground">{new Date(u.quando).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
                      <span className="min-w-0 flex-1 truncate">{u.cliente}</span>
                      <span className="text-xs text-muted-foreground">{u.nfce ? `NFC-e: ${u.nfce}` : "sem NFC-e"}</span>
                      <span className="font-semibold">{formatCurrency(u.total)}</span>
                      {!u.nfce && (
                        <Button size="sm" variant="ghost" className="h-8" data-testid="rv-gerar-nfce" onClick={() => void (async () => {
                          const { error } = await (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ error: { message: string } | null }>)("nf_gerar_nfce", { p_os: u.id, p_cpf: null });
                          if (error) toast.error(error.message); else { toast.success("NFC-e gerada: transmita em Notas fiscais."); void q.refetch(); }
                        })()}><Receipt className="mr-1 size-4" aria-hidden /> Gerar NFC-e</Button>
                      )}
                      {u.nfce === "autorizada" && (
                        <Button size="sm" variant="ghost" className="h-8" aria-label={`Imprimir DANFE NFC-e da venda ${u.numero}`}
                          onClick={() => void imprimirDanfeDaVenda(u.id).then((m) => m && toast.error(m))}><Printer className="size-4" /></Button>
                      )}
                      <Button size="sm" variant="ghost" className="h-8" onClick={() => setDevolver({ id: u.id, numero: u.numero })} data-testid="rv-devolver">
                        <Undo2 className="mr-1 size-4" aria-hidden /> Devolver</Button>
                      <Button size="sm" variant="ghost" className="h-8 text-danger" onClick={() => setCancelar({ id: u.id, numero: u.numero, total: u.total })} data-testid="rv-cancelar">
                        <XCircle className="mr-1 size-4" aria-hidden /> Cancelar</Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
      <CancelarVenda venda={cancelar} onFechar={() => setCancelar(null)} onCancelada={() => { setCancelar(null); void q.refetch(); }} />
      <DevolverVenda venda={devolver} onFechar={() => setDevolver(null)} onDevolvida={() => { setDevolver(null); void q.refetch(); }} />
    </div>
  );
}

function Lista({ titulo, linhas }: { titulo: string; linhas: Array<[string, string, number]> }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base">{titulo}</CardTitle></CardHeader>
      <CardContent>
        {linhas.length === 0 ? <p className="text-sm text-muted-foreground">Sem dados no período.</p> : (
          <ul className="space-y-1.5 text-sm">{linhas.map(([a, b, v], i) => (
            <li key={`${a}-${i}`} className="flex items-baseline gap-2"><span className="min-w-0 flex-1 truncate">{a}</span><span className="text-xs text-muted-foreground">{b}</span><span className="font-semibold">{formatCurrency(v)}</span></li>
          ))}</ul>
        )}
      </CardContent>
    </Card>
  );
}
