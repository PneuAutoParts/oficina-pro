import { useNavigate } from "@tanstack/react-router";
import { TipoVeiculoIcone } from "@/components/shared/VeiculoBadge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Truck, Car, Clock, User } from "lucide-react";
import type { OSRow, OSStatus } from "@/hooks/useOrdens";

export const STATUS_LABEL: Record<OSStatus, string> = {
  aberta: "Aberta", em_execucao: "Em Execução", aguardando_peca: "Aguardando Peça", aguardando_aprovacao: "Aguardando Aprovação",
  concluida: "Concluída", faturada: "Faturada", cancelada: "Cancelada",
};
export const STATUS_COLOR: Record<OSStatus, string> = {
  aberta: "bg-slate-500", em_execucao: "bg-blue-500", aguardando_peca: "bg-warning-strong", aguardando_aprovacao: "bg-orange-500",
  concluida: "bg-success-strong", faturada: "bg-purple-500", cancelada: "bg-danger-strong",
};

interface OSCardProps { os: OSRow }

export function OSCard({ os }: OSCardProps) {
  const navigate = useNavigate();
  return (
    <Card
      className="cursor-pointer hover:ring-1 hover:ring-primary transition-all"
      onClick={() => navigate({ to: "/os/$id", params: { id: os.id } })}
    >
      <CardContent className="p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <span className="font-medium text-sm">{os.numero}</span>
          <Badge className={`${STATUS_COLOR[os.status]} text-white text-xs shrink-0`}>
            {STATUS_LABEL[os.status]}
          </Badge>
        </div>
        {os.clientes && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <User className="size-3" />{os.clientes.nome}
          </div>
        )}
        {os.veiculos && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <TipoVeiculoIcone tipo={os.veiculos.tipo_veiculo} />
            {os.veiculos.placa} · {os.veiculos.marca} {os.veiculos.modelo}
          </div>
        )}
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1 text-muted-foreground">
            <Clock className="size-3" />{os.tempo_total_estimado}h est.
          </span>
          <span className="font-semibold">
            {os.total_geral.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
