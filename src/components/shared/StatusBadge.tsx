import { cn } from "@/lib/utils";
import type { StatusOS, StatusOrcamento, StatusConta } from "@/types/database";

type Status = StatusOS | StatusOrcamento | StatusConta | string;

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  aberta: { label: "Aberta", className: "bg-secondary text-secondary-foreground" },
  em_execucao: { label: "Em execução", className: "bg-primary/15 text-primary border-primary/30" },
  aguardando_peca: {
    label: "Aguardando peça",
    className: "bg-diesel/15 text-diesel border-diesel/30",
  },
  aguardando_aprovacao: { label: "Aguardando aprovação", className: "bg-orange-500/15 text-orange-500 border-orange-500/30" },
  concluida: { label: "Concluída", className: "bg-leve/15 text-leve border-leve/30" },
  faturada: { label: "Faturada", className: "bg-chart-4/15 text-chart-4 border-chart-4/30" },
  cancelada: {
    label: "Cancelada",
    className: "bg-destructive/15 text-destructive border-destructive/30",
  },
  rascunho: { label: "Rascunho", className: "bg-secondary text-secondary-foreground" },
  enviado: { label: "Enviado", className: "bg-primary/15 text-primary border-primary/30" },
  aprovado: { label: "Aprovado", className: "bg-leve/15 text-leve border-leve/30" },
  convertido: { label: "Convertido", className: "bg-leve/15 text-leve border-leve/30" },
  reprovado: {
    label: "Reprovado",
    className: "bg-destructive/15 text-destructive border-destructive/30",
  },
  expirado: { label: "Expirado", className: "bg-diesel/15 text-diesel border-diesel/30" },
  pendente: { label: "Pendente", className: "bg-diesel/15 text-diesel border-diesel/30" },
  pago: { label: "Pago", className: "bg-leve/15 text-leve border-leve/30" },
  atrasado: {
    label: "Atrasado",
    className: "bg-destructive/15 text-destructive border-destructive/30",
  },
  cancelado: {
    label: "Cancelado",
    className: "bg-destructive/15 text-destructive border-destructive/30",
  },
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const config = STATUS_MAP[status] ?? {
    label: status,
    className: "bg-secondary text-secondary-foreground",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-transparent px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        config.className,
        className,
      )}
    >
      {config.label}
    </span>
  );
}
