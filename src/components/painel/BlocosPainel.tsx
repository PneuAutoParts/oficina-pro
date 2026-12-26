// FEAT-DASH-001 — blocos do painel. Cada bloco recebe só o pedaço de dados que o banco liberou para o perfil.
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dataBR } from "@/lib/csv";

/* eslint-disable @typescript-eslint/no-explicit-any */
type D = any;
const moeda = (v: unknown) => Number(v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const moedaCurta = (v: unknown) => { const n = Number(v ?? 0); return Math.abs(n) >= 10000 ? `R$ ${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : moeda(n); };
const num = (v: unknown) => Number(v ?? 0).toLocaleString("pt-BR");
const dataHora = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "—");

function Variacao({ atual, anterior, inverso = false }: { atual: number; anterior: number; inverso?: boolean }) {
  if (!anterior) return <span className="text-xs text-muted-foreground">sem base anterior</span>;
  const pct = ((atual - anterior) / Math.abs(anterior)) * 100;
  const bom = inverso ? pct < 0 : pct > 0;
  const Icone = Math.abs(pct) < 0.5 ? Minus : pct > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs ${Math.abs(pct) < 0.5 ? "text-muted-foreground" : bom ? "text-success" : "text-danger"}`}>
      <Icone className="size-3.5" />{Math.abs(pct).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% vs. período anterior
    </span>
  );
}

function Bloco({ titulo, link, linkTexto = "Abrir", children, testid }: { titulo: string; link?: string; linkTexto?: string; children: ReactNode; testid: string }) {
  return (
    <Card className="flex flex-col" data-testid={`bloco-${testid}`}>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{titulo}</CardTitle>
        {link && <Link to={link} className="inline-flex items-center text-xs text-primary hover:underline">{linkTexto}<ArrowRight className="ml-0.5 size-3" /></Link>}
      </CardHeader>
      <CardContent className="flex-1 text-sm">{children}</CardContent>
    </Card>
  );
}

const Linha = ({ rotulo, valor, destaque }: { rotulo: ReactNode; valor: ReactNode; destaque?: string | undefined }) => (
  <div className="flex items-baseline justify-between gap-2 py-0.5"><span className="text-muted-foreground">{rotulo}</span><span className={`tabular-nums ${destaque ?? ""}`}>{valor}</span></div>
);
const Vazio = ({ children }: { children: ReactNode }) => <p className="py-3 text-center text-xs text-muted-foreground">{children}</p>;

function Contas({ d, tipo }: { d: D; tipo: "receber" | "pagar" }) {
  const cor = tipo === "receber" ? "text-success" : "text-danger";
  return (
    <>
      <p className={`text-2xl font-semibold tabular-nums ${cor}`}>{moeda(d.total)}</p>
      <p className="mb-2 text-xs text-muted-foreground">{num(d.qtd)} título(s) em aberto</p>
      <Linha rotulo="Vencido" valor={`${moeda(d.vencido)} (${num(d.qtd_vencido)})`} destaque={Number(d.vencido) > 0 ? "text-danger font-medium" : undefined} />
      <Linha rotulo="Vence hoje" valor={`${moeda(d.hoje)} (${num(d.qtd_hoje)})`} destaque={Number(d.hoje) > 0 ? "text-warning-soft" : undefined} />
      <Linha rotulo="Próximos 7 dias" valor={moeda(d.semana)} />
    </>
  );
}

export const BLOCOS: Record<string, { largura?: 1 | 2; render: (d: D, titulo: string) => ReactNode }> = {
  fat_mes: { render: (d, t) => (
    <Bloco titulo={t} link="/relatorios/financeiro" linkTexto="Relatório" testid="fat_mes">
      <p className="text-2xl font-semibold tabular-nums text-success">{moeda(d.faturamento)}</p>
      <Variacao atual={Number(d.faturamento)} anterior={Number(d.anterior)} />
      {d.meta ? (() => { const pct = Math.min(100, (Number(d.faturamento) / Number(d.meta)) * 100); return (
        <div className="mt-2"><div className="mb-0.5 flex justify-between text-xs text-muted-foreground"><span>Meta {moeda(d.meta)}</span><span>{pct.toFixed(0)}%</span></div>
          <div className="h-1.5 rounded bg-muted"><div className="h-1.5 rounded bg-success-strong" style={{ width: `${pct}%` }} /></div></div>); })()
        : <p className="mt-1 text-[11px] text-muted-foreground">Sem meta definida (Configurações → Painel).</p>}
      <div className="mt-2 border-t pt-2">
        <Linha rotulo="OS faturadas" valor={<>{num(d.qtd_os)} <span className="text-xs text-muted-foreground">(antes {num(d.qtd_os_anterior)})</span></>} />
        <Linha rotulo="Ticket médio" valor={<>{moeda(d.ticket)} <span className="text-xs text-muted-foreground">(antes {moeda(d.ticket_anterior)})</span></>} />
      </div>
    </Bloco>) },
  lucro: { render: (d, t) => (
    <Bloco titulo={t} link="/financeiro/dre" linkTexto="DRE" testid="lucro">
      <p className={`text-2xl font-semibold tabular-nums ${Number(d.lucro_liquido) >= 0 ? "text-success" : "text-danger"}`}>{moeda(d.lucro_liquido)}</p>
      <Variacao atual={Number(d.lucro_liquido)} anterior={Number(d.lucro_liquido_anterior)} />
      <div className="mt-2 border-t pt-2">
        <Linha rotulo="Receita líquida" valor={moeda(d.receita_liquida)} />
        <Linha rotulo="Lucro bruto" valor={`${moeda(d.lucro_bruto)} · ${Number(d.margem_bruta ?? 0).toFixed(1)}%`} />
        <Linha rotulo="Despesas" valor={moeda(d.despesas)} />
        <Linha rotulo="Margem líquida" valor={`${Number(d.margem_liquida ?? 0).toFixed(1)}%`} />
      </div>
    </Bloco>) },
  mix: { render: (d, t) => { const tot = Number(d.servicos) + Number(d.pecas); const ps = tot ? (Number(d.servicos) / tot) * 100 : 0; return (
    <Bloco titulo={t} testid="mix">
      <div className="mb-2 flex h-3 overflow-hidden rounded bg-muted">{tot > 0 && <><div className="bg-info-strong" style={{ width: `${ps}%` }} /><div className="bg-warning-strong" style={{ width: `${100 - ps}%` }} /></>}</div>
      <Linha rotulo={<><span className="mr-1 inline-block size-2 rounded-full bg-info-strong" />Serviços</>} valor={`${moeda(d.servicos)} · ${ps.toFixed(0)}%`} />
      <Linha rotulo={<><span className="mr-1 inline-block size-2 rounded-full bg-warning-strong" />Peças</>} valor={`${moeda(d.pecas)} · ${tot ? (100 - ps).toFixed(0) : 0}%`} />
      <Linha rotulo="Custo das peças" valor={moeda(d.custo_pecas)} />
      <Linha rotulo="Margem nas peças" valor={d.margem_pecas == null ? "—" : `${Number(d.margem_pecas).toFixed(1)}%`} />
    </Bloco>); } },
  top_servicos: { render: (d: D[], t) => (
    <Bloco titulo={t} testid="top_servicos">
      {!d.length ? <Vazio>Nenhuma OS faturada no período.</Vazio> : (() => { const max = Math.max(...d.map((x: D) => Number(x.valor))); return d.map((x: D) => (
        <div key={x.nome} className="py-0.5"><div className="flex justify-between gap-2 text-xs"><span className="truncate">{x.nome}</span><span className="tabular-nums">{moeda(x.valor)} · {num(x.qtd)}×</span></div>
          <div className="h-1 rounded bg-muted"><div className="h-1 rounded bg-info-strong" style={{ width: `${(Number(x.valor) / max) * 100}%` }} /></div></div>)); })()}
    </Bloco>) },
  produtividade: { render: (d: D[], t) => (
    <Bloco titulo={t} link="/comissoes" linkTexto="Comissões" testid="produtividade">
      {!d.length ? <Vazio>Ninguém com serviço concluído no período. Indique o mecânico de cada serviço na OS para aparecer aqui.</Vazio> : (
        <table className="w-full text-xs"><thead><tr className="text-muted-foreground"><th className="text-left font-normal">Mecânico</th><th className="text-right font-normal">OS</th><th className="text-right font-normal">Horas vend.</th><th className="text-right font-normal">Mão de obra</th></tr></thead>
          <tbody>{d.map((x: D) => <tr key={x.nome}><td className="py-0.5">{x.nome}</td><td className="text-right tabular-nums">{num(x.os)}</td><td className="text-right tabular-nums">{Number(x.horas_vendidas).toLocaleString("pt-BR")}</td><td className="text-right tabular-nums">{moeda(x.valor)}</td></tr>)}</tbody></table>)}
    </Bloco>) },
  caixa: { render: (d, t) => (
    <Bloco titulo={t} link="/financeiro/fechamento" linkTexto="Fechamento" testid="caixa">
      <p className={`text-2xl font-semibold tabular-nums ${Number(d.total) >= 0 ? "" : "text-danger"}`}>{moeda(d.total)}</p>
      <p className="mb-2 text-xs text-muted-foreground">saldo pelas movimentações lançadas</p>
      <Linha rotulo="Gaveta (dinheiro)" valor={moeda(d.caixa)} destaque={Number(d.caixa) < 0 ? "text-danger" : undefined} />
      <Linha rotulo="Banco / PIX / cartão" valor={moeda(d.banco)} />
      <Linha rotulo="Hoje" valor={<><span className="text-success">+{moeda(d.entradas_hoje)}</span> <span className="text-danger">−{moeda(d.saidas_hoje)}</span></>} />
      {Number(d.caixa) < 0 && <p className="mt-1 flex items-center gap-1 text-[11px] text-warning-soft"><AlertTriangle className="size-3" />Gaveta negativa: confira saídas lançadas como dinheiro.</p>}
    </Bloco>) },
  receber: { render: (d, t) => <Bloco titulo={t} link="/financeiro/contas-receber" testid="receber"><Contas d={d} tipo="receber" /></Bloco> },
  pagar: { render: (d, t) => <Bloco titulo={t} link="/financeiro/contas-pagar" testid="pagar"><Contas d={d} tipo="pagar" /></Bloco> },
  fluxo: { largura: 2, render: (d: D[], t) => (
    <Bloco titulo={t} link="/relatorios/financeiro" linkTexto="Detalhar" testid="fluxo">
      {!d.length ? <Vazio>Sem previsão.</Vazio> : (
        <div className="h-48"><ResponsiveContainer width="100%" height="100%">
          <BarChart data={[...d].sort((a: D, b: D) => Number(!!b.atrasado) - Number(!!a.atrasado)).map((x: D) => ({ ...x, semana: x.atrasado ? "Atrasadas" : `sem. ${dataHora(x.semana_inicio)}`, a_receber: Number(x.a_receber), a_pagar: -Number(x.a_pagar) }))} stackOffset="sign">
            <CartesianGrid strokeDasharray="3 3" stroke="#33415555" />
            <XAxis dataKey="semana" fontSize={11} /><YAxis fontSize={11} tickFormatter={(v) => moedaCurta(v)} width={80} />
            <Tooltip formatter={(v: number, n: string) => [moeda(Math.abs(v)), n === "a_receber" ? "A receber" : "A pagar"]} contentStyle={{ background: "#0f172a", border: "1px solid #334155", fontSize: 12 }} />
            <Bar dataKey="a_receber" fill="#10b981" stackId="s" /><Bar dataKey="a_pagar" fill="#ef4444" stackId="s" />
          </BarChart></ResponsiveContainer></div>)}
      {d.length > 0 && <p className="text-xs text-muted-foreground">Saldo projetado ao fim: <b className={Number(d[d.length - 1].saldo_projetado) >= 0 ? "text-success" : "text-danger"}>{moeda(d[d.length - 1].saldo_projetado)}</b></p>}
    </Bloco>) },
  pendencias_fin: { render: (d, t) => { const itens: Array<[boolean, ReactNode, string]> = [
      [Number(d.dias_sem_fechar) > 0, `${num(d.dias_sem_fechar)} dia(s) com movimento sem fechamento de caixa (30 dias)`, "/financeiro/fechamento"],
      [Number(d.extrato_pendente) > 0, `${num(d.extrato_pendente)} lançamento(s) do extrato para conciliar`, "/financeiro/conciliacao"],
      [Number(d.os_sem_faturar) > 0, `${num(d.os_sem_faturar)} OS concluída(s) sem faturar · ${moeda(d.os_sem_faturar_valor)}`, "/os/lista"],
    ]; const ativos = itens.filter((i) => i[0]); return (
    <Bloco titulo={t} testid="pendencias_fin">
      {!ativos.length ? <Vazio>Nada pendente. 👍</Vazio> : <ul className="space-y-1.5">{ativos.map(([, txt, to], i) => (
        <li key={i}><Link to={to} className="flex items-start gap-1.5 hover:underline"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning-soft" />{txt}</Link></li>))}</ul>}
    </Bloco>); } },
  os_status: { render: (d: D[], t) => { const tot = d.reduce((s: number, x: D) => s + Number(x.qtd), 0); return (
    <Bloco titulo={t} link="/os/kanban" linkTexto="Pátio" testid="os_status">
      <p className="text-2xl font-semibold tabular-nums">{num(tot)} <span className="text-sm font-normal text-muted-foreground">OS em andamento</span></p>
      <div className="mt-2 space-y-1">{d.map((x: D) => (
        <div key={x.nome} className="flex items-center gap-2 text-xs"><span className="inline-block size-2 shrink-0 rounded-full" style={{ background: x.cor || "#64748b" }} /><span className="flex-1">{x.nome}</span><span className="tabular-nums">{num(x.qtd)}</span></div>))}</div>
    </Bloco>); } },
  os_atrasadas: { render: (d: D[], t) => (
    <Bloco titulo={t} link="/atendimento" testid="os_atrasadas">
      {!d.length ? <Vazio>Nenhuma OS atrasada. 👍</Vazio> : <ul className="divide-y">{d.map((x: D) => (
        <li key={x.id}><Link to="/os/$id" params={{ id: x.id }} className="flex items-center justify-between gap-2 py-1 hover:underline">
          <span className="truncate"><b>{x.numero}</b> · {x.placa ?? "—"} · {x.cliente ?? "—"}</span><span className="shrink-0 text-xs text-danger">{num(x.dias)} dia(s)</span></Link></li>))}</ul>}
    </Bloco>) },
  entregas_hoje: { render: (d: D[], t) => (
    <Bloco titulo={t} link="/atendimento" testid="entregas_hoje">
      {!d.length ? <Vazio>Nenhuma entrega prevista para hoje.</Vazio> : <ul className="divide-y">{d.map((x: D) => (
        <li key={x.id}><Link to="/os/$id" params={{ id: x.id }} className="flex items-center justify-between gap-2 py-1 hover:underline">
          <span className="truncate"><b>{x.numero}</b> · {x.placa ?? "—"} · {x.cliente ?? "—"}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{new Date(x.data_prevista).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span></Link></li>))}</ul>}
    </Bloco>) },
  orcamentos: { render: (d, t) => (
    <Bloco titulo={t} link="/orcamentos" testid="orcamentos">
      <p className="text-2xl font-semibold tabular-nums">{num(d.qtd)} <span className="text-sm font-normal text-muted-foreground">em aberto · {moeda(d.valor)}</span></p>
      {d.lista?.length > 0 && <ul className="mt-2 divide-y">{d.lista.map((x: D) => (
        <li key={x.id}><Link to="/orcamentos/$id" params={{ id: x.id }} className="flex items-center justify-between gap-2 py-1 hover:underline">
          <span className="truncate"><b>{x.numero}</b> · {x.cliente ?? "—"}</span>
          <span className={`shrink-0 text-xs ${x.dias_validade != null && x.dias_validade < 0 ? "text-danger" : x.dias_validade != null && x.dias_validade <= 2 ? "text-warning-soft" : "text-muted-foreground"}`}>
            {x.dias_validade == null ? `${num(x.dias_parado)} dia(s) parado` : x.dias_validade < 0 ? "vencido" : `vence ${dataBR(x.data_validade)}`}</span></Link></li>))}</ul>}
    </Bloco>) },
  conversao: { render: (d, t) => { const dec = Number(d.aprovados) + Number(d.recusados); const taxa = dec ? (Number(d.aprovados) / dec) * 100 : null; return (
    <Bloco titulo={t} link="/orcamentos" testid="conversao">
      <p className="text-2xl font-semibold tabular-nums">{taxa == null ? "—" : `${taxa.toFixed(0)}%`}</p>
      <p className="mb-2 text-xs text-muted-foreground">aprovados entre os que já tiveram resposta</p>
      <Linha rotulo="Criados no período" valor={num(d.criados)} />
      <Linha rotulo="Aprovados" valor={num(d.aprovados)} destaque="text-success" />
      <Linha rotulo="Recusados / vencidos" valor={num(d.recusados)} destaque="text-danger" />
      <Linha rotulo="Ainda em aberto" valor={num(d.abertos)} />
    </Bloco>); } },
  estoque_falta: { render: (d, t) => (
    <Bloco titulo={t} link="/catalogo/pecas" testid="estoque_falta">
      <p className="text-2xl font-semibold tabular-nums">{num(d.qtd)} <span className="text-sm font-normal text-muted-foreground">peça(s) · {num(d.zeradas)} zerada(s)</span></p>
      {d.lista?.length > 0 ? <ul className="mt-2 space-y-0.5 text-xs">{d.lista.map((x: D) => (
        <li key={x.id} className="flex justify-between gap-2"><span className="truncate">{x.nome}</span><span className={`shrink-0 tabular-nums ${Number(x.quantidade_estoque) <= 0 ? "text-danger" : "text-warning-soft"}`}>{num(x.quantidade_estoque)} / mín. {num(x.quantidade_minima)}</span></li>))}</ul>
        : <Vazio>Nenhuma peça abaixo do mínimo (só contam peças com estoque mínimo cadastrado).</Vazio>}
    </Bloco>) },
  satisfacao: { render: (d, t) => (
    <Bloco titulo={t} link="/marketing/pesquisas" testid="satisfacao">
      {!Number(d.respostas) ? <Vazio>Nenhuma pesquisa respondida nos últimos 90 dias.</Vazio> : <>
        <p className={`text-2xl font-semibold tabular-nums ${Number(d.nps) >= 50 ? "text-success" : Number(d.nps) >= 0 ? "text-warning-soft" : "text-danger"}`}>NPS {num(d.nps)}</p>
        <p className="mb-2 text-xs text-muted-foreground">{num(d.respostas)} resposta(s) em 90 dias</p>
        {Number(d.detratores_sem_tratar) > 0 && <p className="flex items-center gap-1 text-xs text-danger"><AlertTriangle className="size-3.5" />{num(d.detratores_sem_tratar)} cliente(s) insatisfeito(s) sem retorno</p>}
      </>}
    </Bloco>) },
  minhas_os: { largura: 2, render: (d, t) => (
    <Bloco titulo={t} link="/os" linkTexto="Minhas OS" testid="minhas_os">
      {!d.lista?.length ? <Vazio>{d.vinculado ? "Nenhum serviço em aberto para você." : "Nenhum serviço em aberto. Peça ao gestor para vincular seu usuário ao seu cadastro de mecânico (Configurações → Comissões → Equipe)."}</Vazio> : (
        <ul className="divide-y">{d.lista.map((x: D) => (
          <li key={x.servico_id}><Link to="/os/$id" params={{ id: x.os_id }} className="flex items-center justify-between gap-2 py-1.5 hover:underline">
            <span className="min-w-0 truncate"><b>{x.numero}</b> · {x.placa ?? "—"} {x.veiculo ? `(${x.veiculo})` : ""} · {x.nome_servico}</span>
            <span className={`shrink-0 rounded-full border px-2 text-xs ${x.status_servico === "em_execucao" ? "border-info-strong text-info" : x.status_servico === "pausado" ? "border-warning-strong text-warning-soft" : "text-muted-foreground"}`}>
              {x.status_servico === "em_execucao" ? "em execução" : x.status_servico}</span></Link></li>))}</ul>)}
    </Bloco>) },
  minha_comissao: { render: (d, t) => (
    <Bloco titulo={t} link="/comissoes" testid="minha_comissao">
      {!d.ativa ? <Vazio>A empresa não usa comissão, ou seu usuário não está ligado a um cadastro da equipe.</Vazio> : <>
        <p className="text-2xl font-semibold tabular-nums text-success">{moeda(d.valor)}</p>
        <p className="mb-2 text-xs text-muted-foreground">{num(d.itens)} lançamento(s) no período</p>
        <Linha rotulo="Já pago" valor={moeda(d.pago)} />
        <Linha rotulo="A receber" valor={moeda(Number(d.valor) - Number(d.pago))} />
      </>}
    </Bloco>) },
};
