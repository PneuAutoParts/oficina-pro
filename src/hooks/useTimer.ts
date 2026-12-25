import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

const LS_KEY = (id: string) => `timer_os_servico_${id}`;

interface TimerState { iniciado_em: number; acumulado: number }

function lerLocal(id: string): TimerState | null {
  if (typeof window === "undefined") return null;
  const ls = window.localStorage.getItem(LS_KEY(id));
  if (!ls) return null;
  try { return JSON.parse(ls) as TimerState; } catch { return null; }
}

function limparLocal(id: string) {
  if (typeof window !== "undefined") window.localStorage.removeItem(LS_KEY(id));
}

export function useTimer(
  servicoId: string,
  acumuladoInicial: number,
  timerIniciadoEm: string | null,
  servicoStatus: string, // FIX: recebe status para não rodar se concluido/pausado
) {
  // FIX: só considera timer ativo se status for "em_execucao"
  const deveRodar = servicoStatus === "em_execucao";

  const [segundos, setSegundos] = useState(() => {
    // FIX: se não deve rodar, usa apenas o acumulado salvo — sem somar tempo extra
    if (!deveRodar) {
      limparLocal(servicoId); // garante que localStorage não fica obsoleto
      return acumuladoInicial;
    }
    const s = lerLocal(servicoId);
    if (s) return s.acumulado + Math.floor((Date.now() - s.iniciado_em) / 1000);
    if (timerIniciadoEm) {
      return acumuladoInicial + Math.floor((Date.now() - new Date(timerIniciadoEm).getTime()) / 1000);
    }
    return acumuladoInicial;
  });

  const [rodando, setRodando] = useState(() => {
    if (!deveRodar) return false; // FIX: nunca inicia se não deve rodar
    return !!lerLocal(servicoId) || !!timerIniciadoEm;
  });

  const intervaloRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (rodando && deveRodar) {
      intervaloRef.current = setInterval(() => setSegundos((s) => s + 1), 1000);
    } else {
      if (intervaloRef.current) {
        clearInterval(intervaloRef.current);
        intervaloRef.current = null;
      }
    }
    return () => { if (intervaloRef.current) clearInterval(intervaloRef.current); };
  }, [rodando, deveRodar]);

  // FIX: se status mudar externamente para algo que não seja em_execucao, para o timer
  useEffect(() => {
    if (!deveRodar && rodando) {
      setRodando(false);
      limparLocal(servicoId);
    }
  }, [deveRodar, rodando, servicoId]);

  const iniciar = useCallback(async () => {
    const agora = new Date().toISOString();
    const { error } = await supabase
      .from("os_servicos")
      .update({ status: "em_execucao", timer_iniciado_em: agora } as never)
      .eq("id", servicoId);
    if (error) { toast.error("Erro ao iniciar timer"); return; }
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LS_KEY(servicoId), JSON.stringify({ iniciado_em: Date.now(), acumulado: segundos }));
    }
    setRodando(true);
  }, [servicoId, segundos]);

  const pausar = useCallback(async (motivo: string) => {
    const tempoReal = segundos / 3600;
    const { error } = await supabase
      .from("os_servicos")
      .update({
        status: "pausado",
        timer_pausado_em: new Date().toISOString(),
        timer_iniciado_em: null, // FIX: zera para não reativar o timer no reload
        tempo_acumulado_segundos: segundos,
        tempo_real: tempoReal,
        ...(segundos > 0 ? { tempo_real_origem: "cronometro" } : {}), // TEMPO-002
        motivo_pausa: motivo,
      } as never)
      .eq("id", servicoId);
    if (error) { toast.error("Erro ao pausar timer"); return; }
    limparLocal(servicoId);
    setRodando(false);
  }, [servicoId, segundos]);

  const concluir = useCallback(async () => {
    const tempoReal = segundos / 3600;
    const { error } = await supabase
      .from("os_servicos")
      .update({
        status: "concluido",
        timer_pausado_em: new Date().toISOString(),
        timer_iniciado_em: null, // FIX: zera para garantir que não reativa no reload
        tempo_acumulado_segundos: segundos,
        tempo_real: tempoReal,
        ...(segundos > 0 ? { tempo_real_origem: "cronometro" } : {}), // TEMPO-002
      } as never)
      .eq("id", servicoId);
    if (error) { toast.error("Erro ao concluir serviço"); return; }
    limparLocal(servicoId);
    setRodando(false);
    toast.success("Serviço concluído!");
  }, [servicoId, segundos]);

  const formatar = (s: number) => {
    const h = Math.floor(s / 3600).toString().padStart(2, "0");
    const m = Math.floor((s % 3600) / 60).toString().padStart(2, "0");
    const ss = (s % 60).toString().padStart(2, "0");
    return `${h}:${m}:${ss}`;
  };

  return { segundos, rodando, iniciar, pausar, concluir, formatar };
}
