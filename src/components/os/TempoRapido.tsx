// TEMPO-002 — "Quanto tempo levou?": um toque grava o tempo real de um serviço concluído sem tempo.
// Opcional e sem digitar nada. Nunca bloqueia: a OS já está concluída quando a pergunta aparece.
// Pensado para celular (botões de 44 px, janela de baixo para cima).
import { useState } from "react";
import { Check, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export const OPCOES_TEMPO: Array<[number, string]> = [[0.5, "30 min"], [1, "1 h"], [1.5, "1h30"], [2, "2 h"], [3, "3 h"], [4, "4 h ou +"]];

export const semTempo = (s: { status?: string | null; tempo_real?: number | null }) => s.status === "concluido" && !(Number(s.tempo_real ?? 0) >= 0.05);

async function gravar(servicoId: string, horas: number): Promise<boolean> {
  const { data, error } = await (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: boolean | null; error: { message: string } | null }>)(
    "informar_tempo_servico", { p_servico: servicoId, p_horas: horas });
  if (error) { toast.error("Não deu para salvar o tempo. Pode seguir, isso não trava nada."); return false; }
  return data !== false;
}

/** linha de botões para um serviço (usada na OS e na janela do pátio) */
export function TempoRapido({ servicoId, nome, compacto, onSalvo }: { servicoId: string; nome?: string; compacto?: boolean; onSalvo?: (horas: number) => void }) {
  const [salvo, setSalvo] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  if (salvo != null) {
    return <p className="flex items-center gap-1 text-xs text-success-strong" data-testid="tempo-salvo"><Check className="size-3.5" /> {OPCOES_TEMPO.find(([h]) => h === salvo)?.[1] ?? `${salvo} h`} anotado</p>;
  }
  return (
    <div className="space-y-1.5" data-testid="tempo-rapido">
      <p className={cn("flex items-center gap-1 text-muted-foreground", compacto ? "text-xs sm:text-[11px]" : "text-sm")}>
        <Clock className="size-3.5 shrink-0" /> <span>{nome ? <><span className="font-medium text-foreground">{nome}</span>: quanto tempo levou?</> : "Quanto tempo levou? (opcional)"}</span>
      </p>
      <div className={cn("grid gap-1.5", compacto ? "grid-cols-3 sm:grid-cols-6" : "grid-cols-3")}>
        {OPCOES_TEMPO.map(([h, rot]) => (
          <Button key={h} type="button" variant="outline" disabled={enviando}
            className={cn("px-1", compacto ? "h-11 text-sm sm:h-8 sm:text-xs" : "h-11 text-sm")} data-testid={`tempo-${h}`}
            onClick={async () => { setEnviando(true); const ok = await gravar(servicoId, h); setEnviando(false); if (ok) { setSalvo(h); onSalvo?.(h); } }}>
            {rot}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** janela de baixo para cima, aberta pelo pátio logo depois de concluir a OS */
export function PerguntaTempoOS({ aberto, onFechar, numero, servicos }: { aberto: boolean; onFechar: () => void; numero: string; servicos: Array<{ id: string; nome_servico: string }> }) {
  const [feitos, setFeitos] = useState<Set<string>>(new Set());
  const faltam = servicos.filter((s) => !feitos.has(s.id)).length;
  return (
    <Drawer open={aberto} onOpenChange={(o) => { if (!o) onFechar(); }}>
      <DrawerContent className="mx-auto max-h-[85vh] max-w-lg" data-testid="pergunta-tempo">
        <DrawerHeader className="text-left">
          <DrawerTitle>{numero} concluída ✓</DrawerTitle>
          <DrawerDescription>Quanto tempo levou cada serviço? É opcional, um toque. Isso ensina o sistema a sugerir tempo e preço.</DrawerDescription>
        </DrawerHeader>
        <div className="space-y-4 overflow-y-auto px-4">
          {servicos.map((s) => (
            <TempoRapido key={s.id} servicoId={s.id} nome={s.nome_servico}
              onSalvo={() => setFeitos((p) => { const n = new Set(p); n.add(s.id); if (n.size === servicos.length) setTimeout(onFechar, 700); return n; })} />
          ))}
        </div>
        <DrawerFooter>
          <Button variant={faltam === 0 ? "default" : "ghost"} className="h-11" onClick={onFechar} data-testid="pergunta-tempo-pular">
            {faltam === 0 ? "Pronto" : "Pular"}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
