// PLANO-GATE-001 — aviso quando a tela não faz parte do plano da oficina.
import { Link } from "@tanstack/react-router";
import { Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLANOS, nomePlano, type PlanoId } from "@/lib/planos";

export function PlanoBloqueado({ minimo, atual }: { minimo: PlanoId; atual: PlanoId | null }) {
  const p = PLANOS.find((x) => x.id === minimo);
  return (
    <div className="mx-auto mt-10 max-w-lg space-y-4 rounded-xl border border-border bg-card p-6" data-testid="plano-bloqueado">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-warning-strong/15 text-warning-strong"><Lock className="size-5" /></span>
        <div>
          <p className="text-lg font-semibold">Disponível no plano {nomePlano(minimo)}</p>
          <p className="text-sm text-muted-foreground">
            {atual ? <>Sua oficina está no plano <b>{nomePlano(atual)}</b>. </> : null}
            Esta tela faz parte do plano {nomePlano(minimo)} ou superior.
          </p>
        </div>
      </div>
      {p && (
        <ul className="space-y-1.5 text-sm">
          {p.inclui.filter((i) => !i.startsWith("Tudo do plano")).slice(0, 6).map((i) => (
            <li key={i} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success-strong" />{i}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button asChild><Link to="/configuracoes/assinatura" search={{ plano: minimo }}>Ver planos e pedir a troca</Link></Button>
        <Button asChild variant="outline"><Link to="/dashboard">Voltar ao início</Link></Button>
      </div>
    </div>
  );
}
