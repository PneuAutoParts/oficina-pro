import { useState, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { podeAcessar } from "@/lib/permissoes";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, Search, Zap } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { OSCard } from "@/components/os/OSCard";
import { useOrdensKanban, useAtualizarStatusOS } from "@/hooks/useOrdens";
import { supabase } from "@/lib/supabase";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { OSStatus, OSRow } from "@/hooks/useOrdens";

export const Route = createFileRoute("/_app/os/")({
  head: () => ({
    meta: [
      { title: "Ordens de Serviço | OficinaCalc Pro" },
      { name: "description", content: "Kanban de ordens de serviço por status de execução." },
      { property: "og:title", content: "Kanban de OS | OficinaCalc Pro" },
      { property: "og:description", content: "Ordens de serviço organizadas por status de execução." },
    ],
  }),
  component: OSKanbanPage,
});

const COLUNAS: OSStatus[] = ["aberta", "em_execucao", "aguardando_peca", "concluida", "faturada"];

const COLUNA_LABEL: Record<OSStatus, string> = {
  aberta: "Abertas",
  em_execucao: "Em Execução",
  aguardando_peca: "Aguardando Peça",
  concluida: "Concluídas",
  faturada: "Faturadas",
  cancelada: "Canceladas",
};

const COLUNA_COR: Record<OSStatus, string> = {
  aberta: "border-slate-500",
  em_execucao: "border-blue-500",
  aguardando_peca: "border-amber-500",
  concluida: "border-emerald-500",
  faturada: "border-purple-500",
  cancelada: "border-red-500",
};

// Regras de transição válidas entre status
const TRANSICOES_VALIDAS: Partial<Record<OSStatus, OSStatus[]>> = {
  aberta: ["em_execucao", "aguardando_peca", "cancelada"],
  em_execucao: ["aguardando_peca", "concluida", "aberta"],
  aguardando_peca: ["em_execucao", "aberta"],
  concluida: ["faturada"],
  faturada: [],
};

function podeTransicionar(de: OSStatus, para: OSStatus): boolean {
  return TRANSICOES_VALIDAS[de]?.includes(para) ?? false;
}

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
    } as never).eq("id", s.id);

    localStorage.removeItem(`timer_os_servico_${s.id}`);
  }
}

function OSKanbanPage() {
  const { data, isLoading, error } = useOrdensKanban();
  const { role } = useAuth();
  const podeAbrirOS = podeAcessar("/os/entrada", role);
  const navigate = useNavigate();
  const [buscaKanban, setBuscaKanban] = useState("");
  const atualizarStatus = useAtualizarStatusOS();
  const qc = useQueryClient();

  // Drag & drop state
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [draggingStatus, setDraggingStatus] = useState<OSStatus | null>(null);
  const [overColuna, setOverColuna] = useState<OSStatus | null>(null);
  const dragItem = useRef<OSRow | null>(null);

  if (isLoading) return <LoadingSkeleton />;
  if (error) return (
    <div className="text-center py-20 text-destructive text-sm">
      Erro ao carregar OS: {(error as Error).message}
    </div>
  );

  const rows = data ?? [];
  const porStatus = (status: OSStatus): OSRow[] => rows.filter((r) => r.status === status);

  const handleDragStart = (e: React.DragEvent, os: OSRow) => {
    dragItem.current = os;
    setDraggingId(os.id);
    setDraggingStatus(os.status);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, status: OSStatus) => {
    e.preventDefault();
    if (!dragItem.current) return;
    if (!podeTransicionar(dragItem.current.status, status)) {
      e.dataTransfer.dropEffect = "none";
      return;
    }
    e.dataTransfer.dropEffect = "move";
    setOverColuna(status);
  };

  const handleDragLeave = () => setOverColuna(null);

  const handleDrop = async (e: React.DragEvent, novoStatus: OSStatus) => {
    e.preventDefault();
    setOverColuna(null);
    setDraggingId(null);
    setDraggingStatus(null);

    const os = dragItem.current;
    dragItem.current = null;

    if (!os || os.status === novoStatus) return;
    if (!podeTransicionar(os.status, novoStatus)) {
      toast.error(`Não é possível mover de "${COLUNA_LABEL[os.status]}" para "${COLUNA_LABEL[novoStatus]}"`);
      return;
    }

    // Efeitos colaterais por transição
    try {
      if (novoStatus === "aguardando_peca") {
        await pausarTimerAtivo(os.id);
      }
      if (novoStatus === "concluida") {
        await concluirServicosAtivos(os.id);
      }
      await atualizarStatus.mutateAsync({ id: os.id, status: novoStatus });
      qc.invalidateQueries({ queryKey: ["ordens-kanban"] });
    } catch (err) {
      toast.error("Erro ao mover OS");
    }
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDraggingStatus(null);
    setOverColuna(null);
    dragItem.current = null;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Ordens de Serviço"
        description={`${rows.length} OS ativas`}
        breadcrumbs={[{ label: "OS" }]}
        action={podeAbrirOS ? (
          <div className="flex gap-2">
            <Link to="/os/entrada">
              <Button><Zap className="mr-2 size-4" /> Entrada rápida</Button>
            </Link>
            <Link to="/os/nova">
              <Button variant="outline"><Plus className="mr-2 size-4" /> Nova OS</Button>
            </Link>
          </div>
        ) : undefined}
      />

      {/* FEAT-OS-BUSCA-001: o Kanban mostra só as OS ativas; a busca leva à Consulta de OS (todas, inclusive histórico) */}
      <form
        className="relative max-w-xl"
        onSubmit={(e) => {
          e.preventDefault();
          const q = buscaKanban.trim();
          navigate({ to: "/os/lista", search: q ? { q } : {} });
        }}
      >
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={buscaKanban} onChange={(e) => setBuscaKanban(e.target.value)} className="pl-9"
          placeholder="Buscar OS por nº, placa ou veículo (Enter) — abre a Consulta de OS" aria-label="Buscar OS" />
      </form>

      <div className="flex gap-4 overflow-x-auto pb-4 -mx-4 px-4 sm:mx-0 sm:px-0">
        {COLUNAS.map((status) => {
          const cards = porStatus(status);
          const isOver = overColuna === status;
          const podeReceberDrag = draggingStatus ? podeTransicionar(draggingStatus, status) : false;

          return (
            <div
              key={status}
              className="flex-shrink-0 w-64 flex flex-col gap-2"
              onDragOver={(e) => handleDragOver(e, status)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, status)}
            >
              {/* Cabeçalho */}
              <div className={`flex items-center justify-between px-2 py-1.5 rounded-t-lg border-t-2 bg-muted/40 ${COLUNA_COR[status]}`}>
                <h3 className="text-sm font-medium">{COLUNA_LABEL[status]}</h3>
                <span className="rounded-full bg-background/60 px-2 py-0.5 text-xs font-semibold">{cards.length}</span>
              </div>

              {/* Área de drop */}
              <div className={`
                flex flex-col gap-2 min-h-[120px] rounded-b-lg p-2 transition-colors duration-150
                ${isOver && podeReceberDrag ? "bg-primary/10 ring-1 ring-primary" : "bg-muted/20"}
                ${draggingId && !podeReceberDrag && status !== draggingStatus ? "opacity-50" : ""}
              `}>
                {cards.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    {isOver && podeReceberDrag ? "Solte aqui" : "Nenhuma OS"}
                  </p>
                ) : (
                  cards.map((os) => (
                    <div
                      key={os.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, os)}
                      onDragEnd={handleDragEnd}
                      className={`cursor-grab active:cursor-grabbing transition-opacity ${draggingId === os.id ? "opacity-40" : ""}`}
                    >
                      <OSCard os={os} />
                    </div>
                  ))
                )}
                {cards.length > 0 && isOver && podeReceberDrag && (
                  <div className="h-16 rounded-lg border-2 border-dashed border-primary/50 flex items-center justify-center">
                    <p className="text-xs text-primary">Solte aqui</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legenda de regras */}
      <p className="text-xs text-muted-foreground text-center">
        Arraste os cards entre colunas para atualizar o status. Transições inválidas são bloqueadas automaticamente.
      </p>
    </div>
  );
}
