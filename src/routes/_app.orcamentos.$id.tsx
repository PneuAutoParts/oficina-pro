import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, Loader2, MessageCircle, Printer } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { VeiculoBadge } from "@/components/shared/VeiculoBadge";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { converterEmOS, linkWhatsapp, useOrcamento } from "@/hooks/useOrcamentos";
import { supabase } from "@/lib/supabase";
import { formatCurrency, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_app/orcamentos/$id")({
  head: () => ({
    meta: [
      { title: "Orçamento | OficinaCalc Pro" },
      { name: "description", content: "Visualização detalhada do orçamento." },
      { property: "og:title", content: "Orçamento | OficinaCalc Pro" },
      { property: "og:description", content: "Visualização detalhada do orçamento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OrcamentoDetalhe,
});

function OrcamentoDetalhe() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useOrcamento(id);
  const [acao, setAcao] = useState<string | null>(null);

  if (isLoading) return <LoadingSkeleton cards={3} />;
  if (error || !data) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : "Orçamento não encontrado."}
      </p>
    );
  }

  const { orcamento, itens } = data;

  const mudarStatus = async (status: string) => {
    setAcao(status);
    try {
      const { error: errUpd } = await supabase
        .from("orcamentos")
        .update({ status } as never)
        .eq("id", id);
      if (errUpd) throw new Error(errUpd.message);
      await queryClient.invalidateQueries({ queryKey: ["orcamento", id] });
      await queryClient.invalidateQueries({ queryKey: ["orcamentos"] });
      toast.success("Status atualizado.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar status.");
    } finally {
      setAcao(null);
    }
  };

  const converter = async () => {
    setAcao("converter");
    try {
      const osId = await converterEmOS(id);
      await queryClient.invalidateQueries({ queryKey: ["orcamento", id] });
      await queryClient.invalidateQueries({ queryKey: ["orcamentos"] });
      toast.success("Ordem de serviço criada.");
      await navigate({ to: "/os/$id", params: { id: osId } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao converter em OS.");
    } finally {
      setAcao(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Orçamento ${orcamento.numero}`}
        description={`Criado em ${formatDate(orcamento.created_at)}`}
        breadcrumbs={[{ label: "Orçamentos", to: "/orcamentos" }, { label: orcamento.numero }]}
        action={<StatusBadge status={orcamento.status} />}
      />

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <a href={linkWhatsapp(orcamento, itens)} target="_blank" rel="noreferrer">
            <MessageCircle className="mr-1 size-4" /> Enviar no WhatsApp
          </a>
        </Button>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="mr-1 size-4" /> Imprimir
        </Button>
        {orcamento.status !== "aprovado" && (
          <Button size="sm" disabled={acao !== null} onClick={() => void converter()}>
            {acao === "converter" ? (
              <Loader2 className="mr-1 size-4 animate-spin" />
            ) : (
              <ArrowRightLeft className="mr-1 size-4" />
            )}
            Converter em OS
          </Button>
        )}
        {orcamento.status === "rascunho" && (
          <Button variant="outline" size="sm" disabled={acao !== null} onClick={() => void mudarStatus("enviado")}>
            Marcar como enviado
          </Button>
        )}
        {orcamento.status !== "recusado" && orcamento.status !== "aprovado" && (
          <Button
            variant="outline"
            size="sm"
            disabled={acao !== null}
            onClick={() => void mudarStatus("recusado")}
          >
            Recusar
          </Button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cliente</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-medium">{orcamento.clientes?.nome ?? "—"}</p>
            <p className="text-muted-foreground">{orcamento.clientes?.telefone ?? "Sem telefone"}</p>
            {orcamento.cliente_id && (
              <Link
                to="/clientes/$id"
                params={{ id: orcamento.cliente_id }}
                className="text-primary hover:underline"
              >
                Ver ficha do cliente
              </Link>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Veículo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="font-medium">{orcamento.veiculos?.placa ?? "—"}</p>
            <p className="text-muted-foreground">
              {[orcamento.veiculos?.marca, orcamento.veiculos?.modelo].filter(Boolean).join(" ") || "—"}
            </p>
            {orcamento.veiculos && (
              <VeiculoBadge tipo={orcamento.veiculos.is_diesel_leve ? "diesel_leve" : "linha_leve"} />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Itens</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0 sm:p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Descrição</TableHead>
                <TableHead>Tempo</TableHead>
                <TableHead>Qtd</TableHead>
                <TableHead>Unitário</TableHead>
                <TableHead>Subtotal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {itens.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                    Nenhum item neste orçamento.
                  </TableCell>
                </TableRow>
              ) : (
                itens.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.nome_servico}</TableCell>
                    <TableCell>{item.tempo_estimado ? `${item.tempo_estimado}h` : "—"}</TableCell>
                    <TableCell>{item.quantidade}</TableCell>
                    <TableCell>{formatCurrency(item.valor_unitario ?? 0)}</TableCell>
                    <TableCell>{formatCurrency(item.subtotal ?? 0)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resumo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Mão de obra</span>
            <span>{formatCurrency(orcamento.total_mao_obra ?? 0)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Peças</span>
            <span>{formatCurrency(orcamento.total_pecas ?? 0)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Desconto</span>
            <span>-{formatCurrency(orcamento.desconto ?? 0)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
            <span>Total</span>
            <span>{formatCurrency(orcamento.total_geral ?? 0)}</span>
          </div>
          {orcamento.data_validade && (
            <p className="pt-2 text-xs text-muted-foreground">
              Válido até {formatDate(orcamento.data_validade)}
            </p>
          )}
          {orcamento.observacoes && (
            <p className="pt-2 text-sm text-muted-foreground">{orcamento.observacoes}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
