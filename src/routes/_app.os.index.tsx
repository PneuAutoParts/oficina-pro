// FEAT-OS-STATUS-001 — Pátio: uma coluna por status configurado da OS (Configurações > Status e pátio),
// nas fases em que o carro está na oficina (aberta → concluída). Mostra há quanto tempo cada OS está no status,
// previsão (atrasada em vermelho), urgência e andamento dos serviços.
// Arrastar dentro da mesma fase só troca a etapa; entre fases segue as transições válidas e os efeitos do cronômetro.
// Faturar continua só pela OS (gera o contas a receber); o pátio não fatura.
import { PerguntaTempoOS, semTempo } from "@/components/os/TempoRapido";
import { TipoVeiculoIcone } from "@/components/shared/VeiculoBadge";
import { useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Car, Clock, Flame, Plus, Search, Settings2, Truck, User, Wrench, Zap } from "lucide-react";
import { toast } from "sonner";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { tempoDesde, usePatio, type OSPatio } from "@/hooks/usePatio";
import { FASES, FASES_PATIO, statusEfetivo, useStatusConfig, type StatusConfig } from "@/hooks/useStatusConfig";
import { podeAcessar } from "@/lib/permissoes";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/os/")({
  head: () => ({
    meta: [
      { title: "Pátio | OficinaCalc Pro" },
      { name: "description", content: "Pátio da oficina: OS por status configurado, tempo em cada status e previsão." },
    ],
  }),
  component: PatioPage,
});

// transições válidas entre FASES (as etapas dentro de uma fase são livres)
const TRANSICOES: Record<string, string[]> = {
  aberta: ["aguardando_aprovacao", "em_execucao", "aguardando_peca"],
  aguardando_aprovacao: ["aberta", "em_execucao"],
  em_execucao: ["aberta", "aguardando_aprovacao", "aguardando_peca", "concluida"],
  aguardando_peca: ["aberta", "em_execucao"],
  concluida: [],
};
const nomeFase = (f: string) => FASES.os.find((x) => x.fase === f)?.nome ?? f;
const podeIr = (de: string, para: string) => de === para || (TRANSICOES[de] ?? []).includes(para);

async function pausarTimerAtivo(osId: string) {
  // Pausa qualquer serviço em execução ao mover para aguardando_peca
  const { data: servicos } = await supabase
    .from("os_servicos")
    .select("id, tempo_acumulado_segundos, timer_iniciado_em")
    .eq("os_id", osId)
    .eq("status", "em_execucao");

  if (!servicos?.length) return;

  for (const s of servicos) {
    const agora = new Date();
    const iniciado = s.timer_iniciado_em ? new Date(s.timer_iniciado_em) : agora;
    const segundosExtras = Math.floor((agora.getTime() - iniciado.getTime()) / 1000);
    const totalSegundos = (s.tempo_acumulado_segundos ?? 0) + segundosExtras;

    await supabase.from("os_servicos").update({
      status: "pausado",
      timer_pausado_em: agora.toISOString(),
      tempo_acumulado_segundos: totalSegundos,
      tempo_real: totalSegundos / 3600,
      motivo_pausa: "Aguardando Peça",
    } as never).eq("id", s.id);

    // Limpa localStorage
    localStorage.removeItem(`timer_os_servico_${s.id}`);
  }
}

async function concluirServicosAtivos(osId: string) {
  // Ao mover para concluída, conclui todos os serviços pendentes/pausados
  const { data: servicos } = await supabase
    .from("os_servicos")
    .select("id, tempo_acumulado_segundos, timer_iniciado_em, status")
    .eq("os_id", osId)
    .in("status", ["em_execucao", "pausado", "pendente"]);

  if (!servicos?.length) return;

  for (const s of servicos) {
    const agora = new Date();
    let totalSegundos = s.tempo_acumulado_segundos ?? 0;
    if (s.status === "em_execucao" && s.timer_iniciado_em) {
      const iniciado = new Date(s.timer_iniciado_em);
      totalSegundos += Math.floor((agora.getTime() - iniciado.getTime()) / 1000);
    }

    await supabase.from("os_servicos").update({
      status: "concluido",
      timer_pausado_em: agora.toISOString(),
      tempo_acumulado_segundos: totalSegundos,
      tempo_real: totalSegundos / 3600,
      ...(totalSegundos > 0 ? { tempo_real_origem: "cronometro" } : {}), // TEMPO-002
    } as never).eq("id", s.id);

    localStorage.removeItem(`timer_os_servico_${s.id}`);
  }
}

function PatioPage() {
  const { data, isLoading, error } = usePatio();
  const configs = useStatusConfig();
  const { role } = useAuth();
  const podeAbrirOS = podeAcessar("/os/entrada", role);
  const podeConfigurar = podeAcessar("/configuracoes/status", role);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("");
  const [arrastando, setArrastando] = useState<OSPatio | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [movendo, setMovendo] = useState(false);
  const arrastado = useRef<OSPatio | null>(null);
  // TEMPO-002: depois de concluir, pergunta (opcional) quanto tempo levou cada serviço sem tempo
  const [perguntaTempo, setPerguntaTempo] = useState<{ numero: string; servicos: Array<{ id: string; nome_servico: string }> } | null>(null);

  const colunas = useMemo(() => (configs.data ?? [])
    .filter((c) => c.tipo === "os" && c.ativo && FASES_PATIO.includes(c.fase))
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome)), [configs.data]);

  const agora = Date.now();
  const todas = data ?? [];
  const f = filtro.trim().toLowerCase();
  const visiveis = f ? todas.filter((o) => [o.numero, o.veiculos?.placa, o.veiculos?.modelo, o.clientes?.nome].some((t) => t?.toLowerCase().includes(f))) : todas;

  // coluna de cada OS: a etapa configurada (se ativa) ou o padrão da fase
  const colunaDe = (o: OSPatio): string | null => {
    const st = statusEfetivo(configs.data, "os", o.status, o.status_config_id);
    if (st && st.ativo && FASES_PATIO.includes(st.fase)) return st.id;
    return colunas.find((c) => c.fase === o.status && c.padrao)?.id ?? null;
  };

  const atrasada = (o: OSPatio) => !!o.data_prevista && new Date(o.data_prevista).getTime() < agora && o.status !== "concluida";
  const resumo = {
    total: todas.length,
    urgentes: todas.filter((o) => o.prioridade === "urgente").length,
    atrasadas: todas.filter(atrasada).length,
    prontas: todas.filter((o) => o.status === "concluida").length,
  };

  const mover = async (o: OSPatio, destino: StatusConfig) => {
    if (colunaDe(o) === destino.id) return;
    if (!podeIr(o.status, destino.fase)) {
      toast.error(`Não dá para ir de “${nomeFase(o.status)}” para “${nomeFase(destino.fase)}”.`);
      return;
    }
    setMovendo(true);
    try {
      const patch: Record<string, unknown> = { status_config_id: destino.padrao ? null : destino.id };
      if (destino.fase !== o.status) {
        if (destino.fase === "aguardando_peca") await pausarTimerAtivo(o.id);
        if (destino.fase === "concluida") await concluirServicosAtivos(o.id);
        patch["status"] = destino.fase;
        if (destino.fase === "concluida") patch["data_conclusao"] = new Date().toISOString();
      }
      const { error: e } = await supabase.from("ordens_servico").update(patch as never).eq("id", o.id);
      if (e) throw new Error(e.message);
      toast.success(`${o.numero} → ${destino.nome}`);
      if (destino.fase === "concluida" && o.status !== "concluida") { // o pátio já não mostra OS importadas
        // a OS já está concluída e salva; a pergunta é só um extra, e um erro aqui não atrapalha nada
        try {
          const { data: sv } = await supabase.from("os_servicos").select("id,nome_servico,status,tempo_real").eq("os_id", o.id);
          const faltando = ((sv ?? []) as Array<{ id: string; nome_servico: string; status: string; tempo_real: number | null }>).filter(semTempo);
          if (faltando.length) setPerguntaTempo({ numero: o.numero, servicos: faltando });
        } catch { /* opcional */ }
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["patio"] }),
        qc.invalidateQueries({ queryKey: ["ordem", o.id] }),
        qc.invalidateQueries({ queryKey: ["ordens-kanban"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao mover a OS.");
    } finally {
      setMovendo(false);
    }
  };

  if (isLoading || configs.isLoading) return <LoadingSkeleton />;
  if (error || configs.error) return <div className="py-20 text-center text-sm text-destructive">Erro ao carregar o pátio: {((error ?? configs.error) as Error).message}</div>;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Pátio"
        description="Carros na oficina por status. Arraste o cartão para mudar o status; clique para abrir a OS."
        descricaoNoCelular={false}
        breadcrumbs={[{ label: "OS" }, { label: "Pátio" }]}
        action={(
          <div className="flex flex-wrap gap-2">
            {podeAbrirOS && <Link to="/os/entrada" className="flex-1 sm:flex-none"><Button className="h-11 w-full sm:h-9"><Zap className="mr-2 size-4" /> Entrada rápida</Button></Link>}
            {podeAbrirOS && <Link to="/os/nova" className="flex-1 sm:flex-none"><Button variant="outline" className="h-11 w-full sm:h-9"><Plus className="mr-2 size-4" /> Nova OS</Button></Link>}
            {podeConfigurar && <Link to="/configuracoes/status" className="hidden sm:block"><Button variant="ghost"><Settings2 className="mr-2 size-4" /> Status</Button></Link>}
          </div>
        )}
      />

      {/* VISUAL-V2: no celular o resumo fica numa linha só (rola para o lado) */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 text-sm sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&>span]:shrink-0" data-testid="patio-resumo" tabIndex={0} role="region" aria-label="Resumo do pátio">
        <span className="rounded-lg border border-border bg-card px-3 py-1.5"><strong>{resumo.total}</strong> no pátio</span>
        <span className={`rounded-lg border px-3 py-1.5 ${resumo.urgentes ? "border-danger-strong/40 bg-danger-strong/10" : "border-border bg-card"}`}><strong>{resumo.urgentes}</strong> urgente(s)</span>
        <span className={`rounded-lg border px-3 py-1.5 ${resumo.atrasadas ? "border-danger-strong/40 bg-danger-strong/10" : "border-border bg-card"}`}><strong>{resumo.atrasadas}</strong> atrasada(s)</span>
        <span className="rounded-lg border border-border bg-card px-3 py-1.5"><strong>{resumo.prontas}</strong> pronta(s) p/ retirada</span>
      </div>

      <div className="flex gap-2 sm:flex-wrap">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={filtro} onChange={(e) => setFiltro(e.target.value)} className="h-11 pl-9 sm:h-9" placeholder="Filtrar o pátio (placa, cliente, nº)" aria-label="Filtrar o pátio" />
        </div>
        {/* FEAT-OS-BUSCA-001: a busca completa (todas as OS, inclusive histórico) fica na Consulta de OS */}
        {/* VISUAL-V2: no celular, "consultar todas as OS" vira um botão de lupa (a busca completa fica na Consulta de OS) */}
        <Button asChild variant="outline" size="icon" className="size-11 shrink-0 sm:hidden"><Link to="/os/lista" aria-label="Consultar todas as OS"><Search className="size-5" /></Link></Button>
        <form className="relative hidden min-w-0 flex-1 sm:block sm:max-w-md" onSubmit={(e) => { e.preventDefault(); const q = busca.trim(); navigate({ to: "/os/lista", search: q ? { q } : {} }); }}>
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Consultar todas as OS (Enter)" aria-label="Buscar OS" />
        </form>
      </div>

      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0" data-testid="patio">
        {colunas.map((col) => {
          const cards = visiveis.filter((o) => colunaDe(o) === col.id);
          const aceita = arrastando ? podeIr(arrastando.status, col.fase) && colunaDe(arrastando) !== col.id : false;
          const realce = sobre === col.id && aceita;
          return (
            <div key={col.id} className="flex w-64 flex-shrink-0 flex-col gap-2" data-coluna={col.nome}
              onDragOver={(e) => { if (!arrastado.current) return; e.preventDefault(); e.dataTransfer.dropEffect = aceita ? "move" : "none"; setSobre(col.id); }}
              onDragLeave={() => setSobre(null)}
              onDrop={(e) => { e.preventDefault(); setSobre(null); const o = arrastado.current; arrastado.current = null; setArrastando(null); if (o && aceita) void mover(o, col); else if (o && colunaDe(o) !== col.id) toast.error(`Não dá para ir de “${nomeFase(o.status)}” para “${nomeFase(col.fase)}”.`); }}>
              <div className="flex items-center justify-between rounded-t-lg border-t-4 bg-muted/40 px-2 py-1.5" style={{ borderTopColor: col.cor }}>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-medium">{col.nome}</h3>
                  {!col.padrao && <p className="truncate text-xs sm:text-[10px] text-muted-foreground">{nomeFase(col.fase)}</p>}
                </div>
                <span className="rounded-full bg-background/60 px-2 py-0.5 text-xs font-semibold">{cards.length}</span>
              </div>
              <div className={`flex min-h-[120px] flex-col gap-2 rounded-b-lg p-2 transition-colors ${realce ? "bg-primary/10 ring-1 ring-primary" : "bg-muted/20"} ${arrastando && !aceita && colunaDe(arrastando) !== col.id ? "opacity-50" : ""}`}>
                {cards.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">{realce ? "Solte aqui" : "Nenhum carro"}</p>}
                {cards.map((o) => (
                  <div key={o.id} draggable={!movendo}
                    onDragStart={(e) => { arrastado.current = o; setArrastando(o); e.dataTransfer.effectAllowed = "move"; }}
                    onDragEnd={() => { arrastado.current = null; setArrastando(null); setSobre(null); }}
                    className={`cursor-grab active:cursor-grabbing ${arrastando?.id === o.id ? "opacity-40" : ""}`}>
                    <CartaoPatio o={o} atrasada={atrasada(o)} agora={agora} etapas={colunas} mover={(c) => void mover(o, c)} />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {perguntaTempo && (
        <PerguntaTempoOS aberto numero={perguntaTempo.numero} servicos={perguntaTempo.servicos}
          onFechar={() => { setPerguntaTempo(null); void qc.invalidateQueries({ queryKey: ["servicos_estatisticas"] }); }} />
      )}
      <p className="text-center text-xs text-muted-foreground">
        Arraste entre colunas (no celular, use “Mover para” no cartão). Faturar é feito na OS, que gera o contas a receber.
        {podeConfigurar && <> Colunas e cores em <Link to="/configuracoes/status" className="underline">Configurações › Status e pátio</Link>.</>}
      </p>
    </div>
  );
}

function CartaoPatio({ o, atrasada, agora, etapas, mover }: { o: OSPatio; atrasada: boolean; agora: number; etapas: StatusConfig[]; mover: (c: StatusConfig) => void }) {
  const navigate = useNavigate();
  const t = tempoDesde(o.desde, agora);
  const serv = o.os_servicos ?? [];
  const feitos = serv.filter((s) => s.status === "concluido").length;
  const validos = serv.filter((s) => s.status !== "cancelado").length;
  const destinos = etapas.filter((c) => c.id !== o.status_config_id && podeIr(o.status, c.fase) && !(c.padrao && c.fase === o.status && !o.status_config_id));
  return (
    <Card className="transition-all hover:ring-1 hover:ring-primary" data-os={o.numero}>
      <CardContent className="space-y-1.5 p-3">
        <button type="button" className="block w-full space-y-1.5 text-left" onClick={() => navigate({ to: "/os/$id", params: { id: o.id } })}>
          <div className="flex items-start justify-between gap-2">
            <span className="font-mono text-base font-bold tracking-widest">{o.veiculos?.placa ?? "sem placa"}</span>
            <span className="text-xs sm:text-[11px] text-muted-foreground">{o.numero}</span>
          </div>
          {o.veiculos && (
            <div className="flex items-center gap-1 truncate text-xs text-muted-foreground">
              <TipoVeiculoIcone tipo={o.veiculos.tipo_veiculo} />
              <span className="truncate">{[o.veiculos.marca, o.veiculos.modelo].filter(Boolean).join(" ") || "modelo não informado"}</span>
            </div>
          )}
          {o.clientes && <div className="flex items-center gap-1 truncate text-xs text-muted-foreground"><User className="size-3 shrink-0" /><span className="truncate">{o.clientes.nome}</span></div>}
          <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-[11px]">
            <span className={`flex items-center gap-1 rounded px-1.5 py-0.5 ${t.horas >= 72 ? "bg-danger-strong/15 text-danger" : t.horas >= 24 ? "bg-warning-strong/15 text-warning" : "bg-muted text-muted-foreground"}`} data-tempo title="Tempo neste status">
              <Clock className="size-3" />{t.texto}
            </span>
            {o.prioridade === "urgente" && <Badge variant="destructive" className="h-5 px-1.5 text-xs sm:text-[10px]"><Flame className="mr-0.5 size-3" />Urgente</Badge>}
            {validos > 0 && <span className="flex items-center gap-1 text-muted-foreground"><Wrench className="size-3" />{feitos}/{validos}</span>}
          </div>
          {o.data_prevista && (
            <p className={`flex items-center gap-1 text-xs sm:text-[11px] ${atrasada ? "font-medium text-danger" : "text-muted-foreground"}`}>
              {atrasada && <AlertTriangle className="size-3" />}Entrega {new Date(o.data_prevista).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
            </p>
          )}
        </button>
        {destinos.length > 0 && (
          <select aria-label={`Mover ${o.numero} para`} className="h-11 w-full rounded-md border border-border bg-background px-2 text-sm text-muted-foreground sm:h-7 sm:px-1 sm:text-[11px]"
            value="" onChange={(e) => { const c = etapas.find((x) => x.id === e.target.value); if (c) mover(c); }}>
            <option value="">Mover para…</option>
            {destinos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        )}
      </CardContent>
    </Card>
  );
}
