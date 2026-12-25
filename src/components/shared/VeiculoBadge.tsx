// VEI-TIPO-001 — selo e ícone do tipo de veículo (Carro, Picape e utilitário, Van e furgão, Caminhão e ônibus, Moto).
import { HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { tipoInfo } from "@/lib/tipoVeiculo";

export function VeiculoBadge({ tipo, className }: { tipo: string | null | undefined; className?: string }) {
  const t = tipoInfo(tipo);
  const Icone = t?.icone ?? HelpCircle;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", className)} data-testid="tipo-veiculo">
      <Icone className={cn("size-3.5", t?.cor ?? "text-muted-foreground")} aria-hidden />
      {t?.nome ?? "Tipo não informado"}
    </span>
  );
}

/** só o ícone (cartões e listas) */
export function TipoVeiculoIcone({ tipo, className }: { tipo: string | null | undefined; className?: string }) {
  const t = tipoInfo(tipo);
  const Icone = t?.icone ?? HelpCircle;
  return <Icone className={cn("size-3 shrink-0", t?.cor ?? "text-muted-foreground", className)} aria-label={t?.nome ?? "tipo não informado"} />;
}
