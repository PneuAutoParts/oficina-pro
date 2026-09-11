import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

const LS_KEY = (id: string) => `timer_os_servico_${id}`;

interface TimerState { iniciado_em: number; acumulado: number }

function lerLocal(id: string): TimerState | null {
  if (typeof window === "undefined") return null;
  const ls = window.localStorage.getItem(LS_KEY(id));
  if (!ls) return null;
  try {
    return JSON.parse(ls) as TimerState;
  } catch {
    return null;
  }
}

export function useTimer(servicoId: string, acumuladoInicial: number, timerIniciadoEm: string | null) {
  const [segundos, setSegundos] = useState(() => {
    const s = lerLocal(servicoId);
    if (s) return s.acumulado + Math.floor((Date.now() - s.iniciado_em) / 1000);
    if (timerIniciadoEm) return acumuladoInicial + Math.floor((Date.now() - new Date(timerIniciadoEm).getTime()) / 1000);
    return acumuladoInicial;
  });
  const [rodando, setRodando] = useState(() => !!lerLocal(servicoId) || !!timerIniciadoEm);
  const intervaloRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (rodando) {
      intervaloRef.current = setInterval(() => setSegundos((s) => s + 1), 1000);
    } else if (intervaloRef.current) {
      clearInterval(intervaloRef.current);
    }
    return () => { if (intervaloRef.current) clearInterval(intervaloRef.current); };
  }, [rodando]);

  const iniciar = useCallback(async () => {
    const agora = new Date().toISOString();
    const { error } = await supabase.from("os_servicos").update({ status: "em_execucao", timer_iniciado_em: agora } as never).eq("id", servicoId);
    if (error) { toast.error("Erro ao iniciar timer"); return; }
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LS_KEY(servicoId), JSON.stringify({ iniciado_em: Date.now(), acumulado: segundos }));
    }
    setRodando(true);
  }, [servicoId, segundos]);

  const pausar = useCallback(async (motivo: string) => {
    const agora = new Date().toISOString();
    const tempoReal = segundos / 3600;
    const { error } = await supabase.from("os_servicos").update({ status: "pausado", timer_pausado_em: agora, tempo_acumulado_segundos: segundos, tempo_real: tempoReal, motivo_pausa: motivo } as never).eq("id", servicoId);
    if (error) { toast.error("Erro ao pausar timer"); return; }
    if (typeof window !== "undefined") window.localStorage.removeItem(LS_KEY(servicoId));
    setRodando(false);
  }, [servicoId, segundos]);

  const concluir = useCallback(async () => {
    const tempoReal = segundos / 3600;
    const { error } = await supabase.from("os_servicos").update({ status: "concluido", tempo_acumulado_segundos: segundos, tempo_real: tempoReal, timer_pausado_em: new Date().toISOString() } as never).eq("id", servicoId);
    if (error) { toast.error("Erro ao concluir serviço"); return; }
    if (typeof window !== "undefined") window.localStorage.removeItem(LS_KEY(servicoId));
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
