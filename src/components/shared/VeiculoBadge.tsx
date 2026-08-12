import { cn } from "@/lib/utils";
import type { TipoVeiculo } from "@/types/database";

export function VeiculoBadge({ tipo, className }: { tipo: TipoVeiculo; className?: string }) {
  const isDiesel = tipo === "diesel_leve";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        isDiesel
          ? "border-diesel/30 bg-diesel/15 text-diesel"
          : "border-leve/30 bg-leve/15 text-leve",
        className,
      )}
    >
      <span aria-hidden>{isDiesel ? "🚐" : "🚗"}</span>
      {isDiesel ? "Diesel Leve" : "Linha Leve"}
    </span>
  );
}
