// Painel de Atendimento.
// FEAT-ATEND-002 (pedido do dono 2026-12-24): filtros e ordenação em todas as colunas, status pelos STATUS CADASTRADOS
// (Configurações → Status e pátio), "Prontas para faturar/entregar", mecânico responsável na fila e atalhos.
// Correção: a fila mostrava serviços de OS já concluídas/faturadas (não filtrava o status da OS) e cortava em 20.
import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Car, CheckCircle, ClipboardList, Clock, FilePlus2, LayoutGrid, Receipt, RefreshCw, Search, ShoppingCart, Truck, Wallet } from "lucide-react";
import { CabecalhoColuna, FiltroFaixa, FiltroOpcoes, FiltroTexto, normalizar, ordenar, type Ordem } from "@/components/shared/ColunaTabela";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { AbasTela, ABAS_INICIO } from "@/components/shared/AbasTela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useColaboradores } from "@/hooks/useComissoes";
import { statusEfetivo, useStatusConfig, type StatusConfig, corTexto } from "@/hooks/useStatusConfig";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { podeAcessar } from "@/lib/permissoes";

export const Route = createFileRoute("/_app/atendimento")({
  head: () => ({ meta: [{ title: "Atendimento | OficinaCalc Pro" }] }),
  component: AtendimentoPage,
});

const moeda = (v: number | null | undefined) => Number(v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const FASES_ABERTAS = ["aberta", "em_execucao", "aguardando_peca", "aguardando_aprovacao"];
const SEM = "__sem__";

interface OSLinha {
  id: string; numero: string; status: string; status_config_id: string | null; total_geral: number | null; tempo_total_estimado: number | null;
  data_abertura: string | null; data_prevista: string | null; prioridade: string | null;
  clientes: { nome: string } | null; veiculos: { placa: string | null; modelo: string | null; is_diesel_leve: boolean | null } | null;
}
interface ServLinha {
  id: string; nome_servico: string; status: string; status_config_id: string | null; tempo_estimado: number | null; os_id: string;
  ordens_servico: { numero: string; status: string; clientes: { nome: string } | null } | null;
}

function BadgeStatus({ st, fallback }: { st: StatusConfig | null; fallback: string }) {
  return <Badge className="text-xs" style={{ background: st?.cor ?? "#64748b", color: corTexto(st?.cor ?? "#64748b") }}>{st?.nome ?? fallback}</Badge>;
}

function AtendimentoPage() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const configs = useStatusConfig();
  const { lista: colaboradores } = useColaboradores();

  // FIX BUG-ATEND-001: usar refetch direto do hook em vez de invalidateQueries
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["atendimento"],
    queryFn: async () => {
      const hoje = new Date();
      const inicioDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).toISOString();
      const fimDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 23, 59, 59).toISOString();
      const hojeLocal = hoje.toLocaleDateString("sv-SE");

      const [abertas, prontas, concluidas, servicos, vencendoHoje] = await Promise.all([
        supabase.from("ordens_servico")
          .select("id,numero,status,status_config_id,total_geral,tempo_total_estimado,data_abertura,data_prevista,prioridade, clientes(nome), veiculos(placa,modelo,is_diesel_leve,tipo_veiculo)")
          .in("status", FASES_ABERTAS).order("data_abertura", { ascending: true }).limit(500),
        supabase.from("ordens_servico")
          .select("id,numero,status,status_config_id,total_geral,tempo_total_estimado,data_abertura,data_prevista,prioridade,data_conclusao, clientes(nome), veiculos(placa,modelo,is_diesel_leve,tipo_veiculo)")
          .eq("status", "concluida").order("data_conclusao", { ascending: true }).limit(200),
        supabase.from("ordens_servico").select("id, numero, total_geral, clientes(nome)")
          .eq("status", "concluida").gte("data_conclusao", inicioDia).lte("data_conclusao", fimDia),
        // só serviços de OS ainda abertas (antes vinham também de OS concluídas/faturadas)
        supabase.from("os_servicos")
          .select("id, nome_servico, status, status_config_id, tempo_estimado, os_id, ordens_servico!inner(numero, status, clientes(nome))")
          .in("status", ["pendente", "em_execucao", "pausado"])
          .in("ordens_servico.status", FASES_ABERTAS)
          .order("ordem", { ascending: true }).limit(500),
        supabase.from("contas_receber").select("id, numero_documento, valor_saldo, clientes(nome)")
          .eq("data_vencimento", hojeLocal).not("status", "in", "(pago,cancelado)"),
      ]);
      const osIds = (abertas.data ?? []).map((o) => o.id);
      const resp = osIds.length
        ? await supabase.from("os_responsaveis").select("item_id, item_tipo, papel, colaborador_id").in("os_id", osIds).in("papel", ["mecanico", "consultor"])
        : { data: [] as Array<{ item_id: string | null; item_tipo: string; papel: string; colaborador_id: string }> };
      return {
        abertas: (abertas.data ?? []) as unknown as OSLinha[],
        prontas: (prontas.data ?? []) as unknown as Array<OSLinha & { data_conclusao: string | null }>,
        concluidas: concluidas.data ?? [],
        servicos: (servicos.data ?? []) as unknown as ServLinha[],
        vencendoHoje: vencendoHoje.data ?? [],
        responsaveis: (resp.data ?? []) as Array<{ item_id: string | null; item_tipo: string; papel: string; colaborador_id: string }>,
      };
    },
    refetchInterval: 60000,
  });

  const nomeColab = useMemo(() => new Map(colaboradores.map((c) => [c.id, c.nome])), [colaboradores]);
  const mecanicosDo = (servicoId: string) => (data?.responsaveis ?? []).filter((r) => r.item_tipo === "servico" && r.item_id === servicoId && r.papel === "mecanico").map((r) => r.colaborador_id);
  const statusOS = (o: OSLinha) => statusEfetivo(configs.data, "os", o.status, o.status_config_id);
  const statusServ = (s: ServLinha) => statusEfetivo(configs.data, "servico", s.status, s.status_config_id);
  const agora = Date.now();
  const atrasada = (o: OSLinha) => !!o.data_prevista && new Date(o.data_prevista).getTime() < agora;

  if (isLoading) return <LoadingSkeleton />;
  const d = data!;
  const atrasadas = d.abertas.filter(atrasada);

  return (
    <div className="space-y-6">
      <AbasTela abas={ABAS_INICIO} rotulo="Início" />
      <PageHeader
        title="Atendimento"
        description={`${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}`}
        breadcrumbs={[{ label: "Início" }, { label: "Atendimento" }]}
        action={
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-2 size-3 ${isFetching ? "animate-spin" : ""}`} />
            {isFetching ? "Atualizando..." : "Atualizar"}
          </Button>
        }
      />

      {/* atalhos do balcão */}
      <div className="flex flex-wrap gap-2" data-testid="atend-atalhos">
        <Button asChild size="sm"><Link to="/os/entrada"><Search className="mr-1 size-4" /> Entrada pela placa</Link></Button>
        <Button asChild size="sm" variant="outline"><Link to="/os/nova"><ClipboardList className="mr-1 size-4" /> Nova OS</Link></Button>
        <Button asChild size="sm" variant="outline"><Link to="/orcamentos/novo"><FilePlus2 className="mr-1 size-4" /> Novo orçamento</Link></Button>
        <Button asChild size="sm" variant="outline"><Link to="/os/kanban"><LayoutGrid className="mr-1 size-4" /> Pátio</Link></Button>
        {/* PDV-001: venda direta no balcão (o mecânico não vende) */}
        {podeAcessar("/vendas/balcao", role) && <Button asChild size="sm" variant="outline"><Link to="/vendas/balcao"><ShoppingCart className="mr-1 size-4" /> Venda balcão</Link></Button>}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "OS em aberto", value: d.abertas.length, color: "text-blue-400", icon: Clock },
          { label: "Prontas p/ faturar", value: d.prontas.length, color: "text-violet-400", icon: Receipt },
          { label: "Concluídas hoje", value: d.concluidas.length, color: "text-success", icon: CheckCircle },
          { label: "Atrasadas", value: atrasadas.length, color: "text-danger", icon: AlertTriangle },
          { label: "A receber hoje", value: d.vencendoHoje.length, color: "text-warning", icon: Wallet },
        ].map((c) => (
          <Card key={c.label} className={c.value > 0 && c.color === "text-danger" ? "border-danger-strong/30" : ""}>
            <CardContent className="flex items-center gap-3 p-4">
              <c.icon className={`size-7 shrink-0 ${c.color}`} />
              <div><p className="text-xs text-muted-foreground">{c.label}</p><p className={`text-2xl font-bold ${c.color}`}>{c.value}</p></div>
            </CardContent>
          </Card>
        ))}
      </div>

      {d.vencendoHoje.length > 0 && (
        <div className="space-y-2 rounded-lg border border-warning-strong/30 bg-warning-strong/10 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-warning"><Clock className="size-4" /> {d.vencendoHoje.length} título(s) vencendo hoje</p>
          {d.vencendoHoje.map((t) => (
            <div key={t.id} className="flex items-center justify-between text-sm">
              <span className="text-warning-soft">{(t.clientes as { nome?: string } | null)?.nome} — {moeda(t.valor_saldo)}</span>
              <Button size="sm" variant="ghost" className="h-6 text-xs text-warning" onClick={() => navigate({ to: "/financeiro/contas-receber" })}>Receber <ArrowRight className="ml-1 size-3" /></Button>
            </div>
          ))}
        </div>
      )}

      <TabelaOS titulo="OS em andamento" testid="atend-os" linhas={d.abertas} configs={configs.data ?? []} statusOS={statusOS} atrasada={atrasada}
        fases={FASES_ABERTAS} acao={<Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate({ to: "/os/kanban" })}>Ver pátio <ArrowRight className="ml-1 size-3" /></Button>}
        onAbrir={(id) => navigate({ to: "/os/$id", params: { id } })} />

      <TabelaOS titulo="Prontas para faturar / entregar" testid="atend-prontas" linhas={d.prontas} configs={configs.data ?? []} statusOS={statusOS} atrasada={() => false}
        fases={["concluida"]} vazio="Nenhuma OS concluída esperando faturamento." onAbrir={(id) => navigate({ to: "/os/$id", params: { id } })} />

      <TabelaServicos linhas={d.servicos} configs={configs.data ?? []} statusServ={statusServ} mecanicosDo={mecanicosDo} nomeColab={nomeColab}
        onAbrir={(id) => navigate({ to: "/os/$id", params: { id } })} />

      {d.concluidas.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><CheckCircle className="size-4 text-success" /> Concluídas hoje ({d.concluidas.length}) — {moeda(d.concluidas.reduce((s, c) => s + Number(c.total_geral ?? 0), 0))}</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {d.concluidas.map((os) => (
              <button key={os.id} onClick={() => navigate({ to: "/os/$id", params: { id: os.id } })}
                className="rounded-lg border border-success-strong/30 bg-success-strong/10 px-3 py-1.5 text-left text-sm transition-colors hover:bg-success-strong/20">
                <span className="font-medium text-success">{os.numero}</span><span className="ml-2 text-muted-foreground">{(os.clientes as { nome?: string } | null)?.nome}</span>
              </button>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

type CampoOS = "numero" | "cliente" | "veiculo" | "status" | "previsao" | "total" | "tempo";

function TabelaOS({ titulo, linhas, configs, statusOS, atrasada, fases, onAbrir, acao, vazio = "Nenhuma OS.", testid }: {
  titulo: string; linhas: OSLinha[]; configs: StatusConfig[]; statusOS: (o: OSLinha) => StatusConfig | null; atrasada: (o: OSLinha) => boolean;
  fases: string[]; onAbrir: (id: string) => void; acao?: React.ReactNode; vazio?: string; testid: string;
}) {
  const [ordem, setOrdem] = useState<Ordem<CampoOS> | null>(null);
  const [f, setF] = useState({ numero: "", cliente: "", veiculo: "", status: [] as string[], de: "", ate: "", tmin: "", tmax: "", soAtrasadas: false });
  const opcoesStatus = configs.filter((c) => c.tipo === "os" && c.ativo && fases.includes(c.fase)).map((c) => ({ id: c.id, nome: c.nome, cor: c.cor }));
  const filtradas = useMemo(() => {
    const r = linhas.filter((o) => {
      const st = statusOS(o);
      if (f.numero && !normalizar(o.numero).includes(normalizar(f.numero))) return false;
      if (f.cliente && !normalizar(o.clientes?.nome).includes(normalizar(f.cliente))) return false;
      if (f.veiculo && !normalizar(`${o.veiculos?.placa} ${o.veiculos?.modelo}`).includes(normalizar(f.veiculo))) return false;
      if (f.status.length && !(st && f.status.includes(st.id))) return false;
      const prev = o.data_prevista ? new Date(o.data_prevista).toLocaleDateString("sv-SE") : "";
      if (f.de && (!prev || prev < f.de)) return false;
      if (f.ate && (!prev || prev > f.ate)) return false;
      const t = Number(o.total_geral ?? 0);
      if (f.tmin && t < Number(f.tmin)) return false;
      if (f.tmax && t > Number(f.tmax)) return false;
      if (f.soAtrasadas && !atrasada(o)) return false;
      return true;
    });
    return ordenar(r, ordem, (o, c) => c === "numero" ? o.numero : c === "cliente" ? o.clientes?.nome : c === "veiculo" ? o.veiculos?.placa
      : c === "status" ? (statusOS(o)?.ordem ?? 0) * 1000 + fases.indexOf(o.status) : c === "previsao" ? (o.data_prevista ? new Date(o.data_prevista).getTime() : null)
      : c === "total" ? Number(o.total_geral ?? 0) : Number(o.tempo_total_estimado ?? 0));
  }, [linhas, f, ordem, configs]); // eslint-disable-line react-hooks/exhaustive-deps
  const ativos = [f.numero, f.cliente, f.veiculo, f.status.length, f.de || f.ate, f.tmin || f.tmax, f.soAtrasadas].filter(Boolean).length;
  const H = (p: { rotulo: string; campo: CampoOS; filtro?: React.ReactNode; ativo?: boolean; direita?: boolean }) => (
    <th className={`px-2 py-2 ${p.direita ? "text-right" : "text-left"}`}>
      <CabecalhoColuna rotulo={p.rotulo} campo={p.campo} ordem={ordem} onOrdenar={setOrdem} filtro={p.filtro} filtroAtivo={p.ativo} alinhar={p.direita ? "right" : "left"} testid={`${testid}-col-${p.campo}`} />
    </th>
  );
  return (
    <Card data-testid={testid}>
      <CardHeader className="pb-2">
        <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{titulo} ({filtradas.length}{filtradas.length !== linhas.length ? ` de ${linhas.length}` : ""})</span>
          <span className="flex items-center gap-2">
            {fases.length > 1 && <Button size="sm" variant={f.soAtrasadas ? "destructive" : "outline"} className="h-7 text-xs" onClick={() => setF({ ...f, soAtrasadas: !f.soAtrasadas })} data-testid={`${testid}-atrasadas`}><AlertTriangle className="mr-1 size-3" /> Só atrasadas</Button>}
            {ativos > 0 && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setF({ numero: "", cliente: "", veiculo: "", status: [], de: "", ate: "", tmin: "", tmax: "", soAtrasadas: false })}>Limpar filtros ({ativos})</Button>}
            {acao}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b bg-muted/30">
            <tr>
              <H rotulo="Nº" campo="numero" ativo={!!f.numero} filtro={<FiltroTexto valor={f.numero} onChange={(v) => setF({ ...f, numero: v })} placeholder="Nº da OS" />} />
              <H rotulo="Cliente" campo="cliente" ativo={!!f.cliente} filtro={<FiltroTexto valor={f.cliente} onChange={(v) => setF({ ...f, cliente: v })} placeholder="Nome do cliente" />} />
              <H rotulo="Veículo" campo="veiculo" ativo={!!f.veiculo} filtro={<FiltroTexto valor={f.veiculo} onChange={(v) => setF({ ...f, veiculo: v })} placeholder="Placa ou modelo" />} />
              <H rotulo="Status" campo="status" ativo={f.status.length > 0} filtro={<FiltroOpcoes opcoes={opcoesStatus} valor={f.status} onChange={(v) => setF({ ...f, status: v })} />} />
              <H rotulo="Previsão" campo="previsao" ativo={!!(f.de || f.ate)} filtro={<FiltroFaixa tipo="date" de={f.de} ate={f.ate} onChange={(de, ate) => setF({ ...f, de, ate })} />} />
              <H rotulo="Total" campo="total" direita ativo={!!(f.tmin || f.tmax)} filtro={<FiltroFaixa tipo="number" de={f.tmin} ate={f.tmax} onChange={(a, b) => setF({ ...f, tmin: a, tmax: b })} />} />
              <H rotulo="Tempo" campo="tempo" direita />
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtradas.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-muted-foreground">{linhas.length ? "Nenhuma OS com esses filtros." : vazio}</td></tr>}
            {filtradas.map((o) => (
              <tr key={o.id} className="cursor-pointer hover:bg-muted/30" onClick={() => onAbrir(o.id)} data-testid={`${testid}-linha`}>
                <td className="px-3 py-2 font-medium">{o.numero}{o.prioridade === "urgente" && <Badge variant="destructive" className="ml-1 px-1 text-[10px]">Urgente</Badge>}</td>
                <td className="px-3 py-2">{o.clientes?.nome ?? "—"}</td>
                <td className="px-3 py-2"><span className="flex items-center gap-1 text-xs">{o.veiculos?.is_diesel_leve ? <Truck className="size-3 text-warning" /> : <Car className="size-3 text-success" />}{o.veiculos?.placa} · {o.veiculos?.modelo}</span></td>
                <td className="px-3 py-2"><BadgeStatus st={statusOS(o)} fallback={o.status} /></td>
                <td className={`px-3 py-2 text-xs ${atrasada(o) ? "font-semibold text-danger" : "text-muted-foreground"}`}>{o.data_prevista ? new Date(o.data_prevista).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—"}{atrasada(o) && " · atrasada"}</td>
                <td className="px-3 py-2 text-right font-semibold">{moeda(o.total_geral)}</td>
                <td className="px-3 py-2 text-right text-xs text-muted-foreground">{Number(o.tempo_total_estimado ?? 0).toFixed(1)}h</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

type CampoServ = "servico" | "os" | "mecanico" | "tempo" | "status";

function TabelaServicos({ linhas, configs, statusServ, mecanicosDo, nomeColab, onAbrir }: {
  linhas: ServLinha[]; configs: StatusConfig[]; statusServ: (s: ServLinha) => StatusConfig | null; mecanicosDo: (id: string) => string[];
  nomeColab: Map<string, string>; onAbrir: (osId: string) => void;
}) {
  const [ordem, setOrdem] = useState<Ordem<CampoServ> | null>(null);
  const [f, setF] = useState({ servico: "", os: "", mec: [] as string[], status: [] as string[] });
  const opcoesStatus = configs.filter((c) => c.tipo === "servico" && c.ativo && ["pendente", "em_execucao", "pausado"].includes(c.fase)).map((c) => ({ id: c.id, nome: c.nome, cor: c.cor }));
  const nomesMec = (s: ServLinha) => mecanicosDo(s.id).map((id) => nomeColab.get(id) ?? "?");
  const opcoesMec = [{ id: SEM, nome: "Sem mecânico" }, ...[...new Set(linhas.flatMap((s) => mecanicosDo(s.id)))].map((id) => ({ id, nome: nomeColab.get(id) ?? "?" })).sort((a, b) => a.nome.localeCompare(b.nome))];
  const filtradas = useMemo(() => {
    const r = linhas.filter((s) => {
      const st = statusServ(s); const mecs = mecanicosDo(s.id);
      if (f.servico && !normalizar(s.nome_servico).includes(normalizar(f.servico))) return false;
      if (f.os && !normalizar(`${s.ordens_servico?.numero} ${s.ordens_servico?.clientes?.nome}`).includes(normalizar(f.os))) return false;
      if (f.mec.length && !(f.mec.includes(SEM) && !mecs.length) && !mecs.some((m) => f.mec.includes(m))) return false;
      if (f.status.length && !(st && f.status.includes(st.id))) return false;
      return true;
    });
    return ordenar(r, ordem, (s, c) => c === "servico" ? s.nome_servico : c === "os" ? s.ordens_servico?.numero : c === "mecanico" ? nomesMec(s).join(", ")
      : c === "tempo" ? Number(s.tempo_estimado ?? 0) : (statusServ(s)?.ordem ?? 0));
  }, [linhas, f, ordem, configs, nomeColab]); // eslint-disable-line react-hooks/exhaustive-deps
  const ativos = [f.servico, f.os, f.mec.length, f.status.length].filter(Boolean).length;
  const H = (p: { rotulo: string; campo: CampoServ; filtro?: React.ReactNode; ativo?: boolean; direita?: boolean }) => (
    <th className={`px-2 py-2 ${p.direita ? "text-right" : "text-left"}`}>
      <CabecalhoColuna rotulo={p.rotulo} campo={p.campo} ordem={ordem} onOrdenar={setOrdem} filtro={p.filtro} filtroAtivo={p.ativo} alinhar={p.direita ? "right" : "left"} testid={`atend-fila-col-${p.campo}`} />
    </th>
  );
  return (
    <Card data-testid="atend-fila">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-sm">
          <span>Fila de serviços ({filtradas.length}{filtradas.length !== linhas.length ? ` de ${linhas.length}` : ""})</span>
          {ativos > 0 && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setF({ servico: "", os: "", mec: [], status: [] })}>Limpar filtros ({ativos})</Button>}
        </CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b bg-muted/30">
            <tr>
              <H rotulo="Serviço" campo="servico" ativo={!!f.servico} filtro={<FiltroTexto valor={f.servico} onChange={(v) => setF({ ...f, servico: v })} placeholder="Nome do serviço" />} />
              <H rotulo="OS · Cliente" campo="os" ativo={!!f.os} filtro={<FiltroTexto valor={f.os} onChange={(v) => setF({ ...f, os: v })} placeholder="Nº da OS ou cliente" />} />
              <H rotulo="Mecânico" campo="mecanico" ativo={f.mec.length > 0} filtro={<FiltroOpcoes opcoes={opcoesMec} valor={f.mec} onChange={(v) => setF({ ...f, mec: v })} />} />
              <H rotulo="Tempo" campo="tempo" direita />
              <H rotulo="Status" campo="status" ativo={f.status.length > 0} filtro={<FiltroOpcoes opcoes={opcoesStatus} valor={f.status} onChange={(v) => setF({ ...f, status: v })} />} />
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtradas.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">{linhas.length ? "Nenhum serviço com esses filtros." : "Nenhum serviço pendente."}</td></tr>}
            {filtradas.map((s) => (
              <tr key={s.id} className="cursor-pointer hover:bg-muted/30" onClick={() => onAbrir(s.os_id)} data-testid="atend-fila-linha">
                <td className="px-3 py-2 font-medium">{s.nome_servico}</td>
                <td className="px-3 py-2 text-xs text-muted-foreground">{s.ordens_servico?.numero} · {s.ordens_servico?.clientes?.nome}</td>
                <td className="px-3 py-2 text-xs">{nomesMec(s).join(", ") || <span className="text-muted-foreground">—</span>}</td>
                <td className="px-3 py-2 text-right text-xs text-muted-foreground">{Number(s.tempo_estimado ?? 0).toFixed(1)}h</td>
                <td className="px-3 py-2"><BadgeStatus st={statusServ(s)} fallback={s.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
