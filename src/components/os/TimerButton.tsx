import { useState } from "react";
import { Play, Pause, CheckCircle, Timer, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTimer } from "@/hooks/useTimer";
import type { OSServico, OSStatus } from "@/hooks/useOrdens";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const MOTIVOS_PAUSA = ["Aguardando Peça", "Dificuldade Técnica", "Intervalo", "Outro"];

// Status da OS que bloqueiam qualquer ação no timer
const OS_BLOQUEADA: OSStatus[] = ["concluida", "faturada", "cancelada"];

interface TimerButtonProps {
  servico: OSServico;
  osId: string;
  osStatus: OSStatus; // FIX BUG-OS-001: recebe status da OS pai
  temOutroAtivo: boolean;
  onIniciar: () => void;
}

export function TimerButton({ servico, osId, osStatus, temOutroAtivo, onIniciar }: TimerButtonProps) {
  const qc = useQueryClient();
  const [modalPausa, setModalPausa] = useState(false);
  const [motivo, setMotivo] = useState("");
  const { segundos, rodando, iniciar, pausar, concluir, formatar } = useTimer(
    servico.id,
    servico.tempo_acumulado_segundos,
    servico.timer_iniciado_em,
    servico.status, // FIX BUG-TIMER: passa status para o hook nunca rodar se concluido/pausado
  );

  const osBloqueada = OS_BLOQUEADA.includes(osStatus);

  const desvio = servico.status === "concluido" && servico.tempo_estimado > 0
    ? (segundos / 3600) / servico.tempo_estimado
    : null;

  const handleIniciar = async () => {
    onIniciar();
    await iniciar();
    qc.invalidateQueries({ queryKey: ["ordem", osId] });
  };

  const handlePausar = async () => {
    if (!motivo) return;
    await pausar(motivo);
    setModalPausa(false);
    setMotivo("");
    qc.invalidateQueries({ queryKey: ["ordem", osId] });
  };

  const handleConcluir = async () => {
    await concluir();
    qc.invalidateQueries({ queryKey: ["ordem", osId] });
  };

  // FIX BUG-OS-001: OS bloqueada — mostra apenas o tempo acumulado, sem botões
  if (osBloqueada) {
    return (
      <div className="flex items-center gap-2">
        {servico.status === "concluido" ? (
          <Badge variant="outline" className="text-emerald-400 border-emerald-400">
            <CheckCircle className="mr-1 size-3" /> Concluído
          </Badge>
        ) : (
          <Badge variant="outline" className="text-muted-foreground">
            <Lock className="mr-1 size-3" /> {servico.status}
          </Badge>
        )}
        {desvio !== null && desvio > 1.5 && (
          <Badge variant="destructive" className="text-xs">Desvio Crítico</Badge>
        )}
        {desvio !== null && desvio > 1.2 && desvio <= 1.5 && (
          <Badge className="bg-amber-500 text-xs">Acima do estimado</Badge>
        )}
        {segundos > 0 && (
          <span className="text-xs text-muted-foreground font-mono">{formatar(segundos)}</span>
        )}
      </div>
    );
  }

  // Serviço já concluído (mas OS ainda ativa)
  if (servico.status === "concluido") {
    return (
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="text-emerald-400 border-emerald-400">
          <CheckCircle className="mr-1 size-3" /> Concluído
        </Badge>
        {desvio !== null && desvio > 1.5 && (
          <Badge variant="destructive" className="text-xs">Desvio Crítico</Badge>
        )}
        {desvio !== null && desvio > 1.2 && desvio <= 1.5 && (
          <Badge className="bg-amber-500 text-xs">Acima do estimado</Badge>
        )}
        <span className="text-xs text-muted-foreground font-mono">{formatar(segundos)}</span>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-2">
        {(rodando || servico.status === "em_execucao") && (
          <span className={cn("font-mono text-sm tabular-nums", rodando && "text-emerald-400")}>
            {formatar(segundos)}
          </span>
        )}
        {servico.status === "pendente" && (
          <Button size="sm" variant="outline" onClick={handleIniciar} disabled={temOutroAtivo}>
            <Play className="mr-1 size-3" /> Iniciar
          </Button>
        )}
        {(servico.status === "em_execucao" || rodando) && (
          <>
            <Button size="sm" variant="outline" className="text-amber-400 border-amber-400"
              onClick={() => setModalPausa(true)}>
              <Pause className="mr-1 size-3" /> Pausar
            </Button>
            <Button size="sm" variant="outline" className="text-emerald-400 border-emerald-400"
              onClick={handleConcluir}>
              <CheckCircle className="mr-1 size-3" /> Concluir
            </Button>
          </>
        )}
        {servico.status === "pausado" && (
          <Button size="sm" variant="outline" onClick={handleIniciar} disabled={temOutroAtivo}>
            <Timer className="mr-1 size-3" /> Retomar
          </Button>
        )}
      </div>

      <Dialog open={modalPausa} onOpenChange={setModalPausa}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Motivo da Pausa</DialogTitle></DialogHeader>
          <Select value={motivo} onValueChange={setMotivo}>
            <SelectTrigger><SelectValue placeholder="Selecione o motivo..." /></SelectTrigger>
            <SelectContent>
              {MOTIVOS_PAUSA.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={handlePausar} disabled={!motivo}>Confirmar Pausa</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
