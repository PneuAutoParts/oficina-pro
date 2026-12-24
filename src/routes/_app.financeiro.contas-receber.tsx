import { useState } from "react";
import { Upload } from "lucide-react";
import { BotaoExportar } from "@/components/financeiro/BotaoExportar";
import { ImportarContas } from "@/components/financeiro/ImportarContas";
import { exportarContasReceber } from "@/lib/exportFinanceiro";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { TrendingUp, AlertTriangle, Clock, CheckCircle, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { NovoTituloReceber } from "@/components/financeiro/NovoTituloReceber";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import {
  useContasReceber, useSaldoReceber, useBaixarReceber,
  FORMAS_PAGAMENTO,
  type ContaReceber, type StatusReceber, type FormaPagamento,
} from "@/hooks/useFinanceiro";

export const Route = createFileRoute("/_app/financeiro/contas-receber")({
  head: () => ({ meta: [{ title: "Contas a Receber | OficinaCalc Pro" }] }),
  component: ContasReceberPage,
});

const STATUS_LABEL: Record<StatusReceber, string> = {
  pendente: "Pendente", pago: "Pago", parcial: "Parcial",
  atrasado: "Atrasado", cancelado: "Cancelado",
};
const STATUS_COLOR: Record<StatusReceber, string> = {
  pendente: "bg-slate-500", pago: "bg-emerald-500", parcial: "bg-amber-500",
  atrasado: "bg-red-500", cancelado: "bg-zinc-500",
};

// Lógica de vencimento inline — sem depender de import que pode ser minificado
function calcVencimento(dataVencimento: string | null | undefined, status: string) {
  if (!dataVencimento) return "ok";
  if (status === "pago" || status === "cancelado") return "ok";
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const venc = new Date(dataVencimento);
  venc.setHours(0, 0, 0, 0);
  const diff = Math.floor((venc.getTime() - hoje.getTime()) / 86400000);
  if (diff < 0) return "atrasado";
  if (diff === 0) return "hoje";
  if (diff <= 3) return "proximo";
  return "ok";
}

const moeda = (v: number | null | undefined) =>
  (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtData = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("pt-BR") : "—";

function ModalBaixa({ conta, onClose }: { conta: ContaReceber; onClose: () => void }) {
  const baixar = useBaixarReceber();
  const [valorPago, setValorPago] = useState(conta.valor_saldo ?? conta.valor_original);
  const [forma, setForma] = useState<FormaPagamento>("pix");
  const [dataPag, setDataPag] = useState(new Date().toISOString().slice(0, 10));
  const [obs, setObs] = useState("");

  const handleConfirmar = async () => {
    if (valorPago <= 0) return;
    await baixar.mutateAsync({
      id: conta.id,
      valorPago,
      formaPagamento: forma,
      dataPagamento: dataPag,
      ...(obs ? { observacoes: obs } : {}),
      valorOriginal: conta.valor_original,
    });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Registrar Recebimento</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg bg-muted/40 p-3 text-sm space-y-1">
            <p className="font-medium">{conta.descricao}</p>
            <p className="text-muted-foreground">
              {conta.clientes?.nome ?? "—"} · {conta.numero_documento}
            </p>
            <p className="text-muted-foreground">
              Saldo: <strong className="text-foreground">{moeda(conta.valor_saldo)}</strong>
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>Valor recebido *</Label>
            <Input type="number" min={0.01} step={0.01} value={valorPago}
              onChange={(e) => setValorPago(Number(e.target.value))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Forma de pagamento *</Label>
              <Select value={forma} onValueChange={(v) => setForma(v as FormaPagamento)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FORMAS_PAGAMENTO.map((f) => (
                    <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Data do recebimento *</Label>
              <Input type="date" value={dataPag}
                onChange={(e) => setDataPag(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Observações</Label>
            <Input value={obs} onChange={(e) => setObs(e.target.value)}
              placeholder="Opcional..." />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button
              onClick={handleConfirmar}
              disabled={baixar.isPending || valorPago <= 0}
            >
              {baixar.isPending ? "Salvando..." : "Confirmar Recebimento"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ContasReceberPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<StatusReceber | "todos">("todos");
  const [busca, setBusca] = useState("");
  const [page, setPage] = useState(0);
  const [baixando, setBaixando] = useState<ContaReceber | null>(null);
  const [novoTitulo, setNovoTitulo] = useState(false);
  const [importar, setImportar] = useState(false);

  const { data: saldo } = useSaldoReceber();
  const { data, isLoading } = useContasReceber({ status, busca, page });

  if (isLoading) return <LoadingSkeleton />;

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const pageSize = 20;
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contas a Receber"
        description="Títulos e recebíveis da oficina"
        breadcrumbs={[{ label: "Financeiro" }, { label: "Contas a Receber" }]}
        action={<div className="flex flex-wrap gap-2">
          <BotaoExportar testid="cr-exportar" exportar={() => exportarContasReceber({ status, busca })} />
          <Button variant="outline" onClick={() => setImportar(true)} data-testid="cr-importar"><Upload className="mr-1 size-4" /> Importar</Button>
          <Button onClick={() => setNovoTitulo(true)} data-testid="cr-novo"><Plus className="mr-1 size-4" /> Novo título</Button>
        </div>}
      />
      {importar && <ImportarContas tipo="receber" onClose={() => setImportar(false)} />}
      {novoTitulo && <NovoTituloReceber onClose={() => setNovoTitulo(false)} />}

      {/* Cards de saldo */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <TrendingUp className="size-8 text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Total a Receber</p>
              <p className="text-lg font-bold text-emerald-400">{moeda(saldo?.total)}</p>
              <p className="text-xs text-muted-foreground">{saldo?.quantidade ?? 0} títulos</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Clock className="size-8 text-amber-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Vence Hoje</p>
              <p className="text-lg font-bold text-amber-400">{moeda(saldo?.hoje)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="size-8 text-red-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Em Atraso</p>
              <p className="text-lg font-bold text-red-400">{moeda(saldo?.atrasado)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          placeholder="Buscar por documento ou descrição..."
          value={busca}
          onChange={(e) => { setBusca(e.target.value); setPage(0); }}
          className="sm:max-w-xs"
        />
        <Select
          value={status}
          onValueChange={(v) => { setStatus(v as StatusReceber | "todos"); setPage(0); }}
        >
          <SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {(Object.keys(STATUS_LABEL) as StatusReceber[]).map((s) => (
              <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Lista */}
      <div className="rounded-lg border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 border-b border-border">
              <tr>
                {["Documento", "Cliente / OS", "Vencimento", "Valor Original", "Saldo", "Status", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                    Nenhum título encontrado.
                  </td>
                </tr>
              )}
              {rows.map((r) => {
                const venc = calcVencimento(r.data_vencimento, r.status);
                const vencColor =
                  venc === "atrasado" ? "text-red-400" :
                  venc === "hoje" ? "text-amber-400" :
                  venc === "proximo" ? "text-blue-400" :
                  "text-muted-foreground";
                const vencLabel =
                  venc === "atrasado" ? "Atrasado" :
                  venc === "hoje" ? "Vence hoje" :
                  venc === "proximo" ? "Vence em breve" : "";

                return (
                  <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium">{r.numero_documento}</p>
                      <p className="text-xs text-muted-foreground">{r.descricao}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p>{r.clientes?.nome ?? "—"}</p>
                      {r.ordens_servico && r.os_id && (
                        <button
                          className="text-xs text-primary hover:underline"
                          onClick={() => navigate({ to: "/os/$id", params: { id: r.os_id! } })}
                        >
                          {r.ordens_servico.numero}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className={vencColor}>{fmtData(r.data_vencimento)}</p>
                      {vencLabel && (
                        <p className={`text-xs ${vencColor}`}>{vencLabel}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium">{moeda(r.valor_original)}</td>
                    <td className="px-4 py-3 font-semibold">{moeda(r.valor_saldo)}</td>
                    <td className="px-4 py-3">
                      <Badge className={`${STATUS_COLOR[r.status]} text-white text-xs`}>
                        {STATUS_LABEL[r.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {r.status !== "pago" && r.status !== "cancelado" && (
                        <Button size="sm" variant="outline" onClick={() => setBaixando(r)}>
                          <CheckCircle className="mr-1 size-3" /> Baixar
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">
              {total} títulos · página {page + 1} de {totalPages}
            </p>
            <div className="flex gap-1">
              <Button size="icon" variant="outline"
                onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
                <ChevronLeft className="size-4" />
              </Button>
              <Button size="icon" variant="outline"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {baixando && <ModalBaixa conta={baixando} onClose={() => setBaixando(null)} />}
    </div>
  );
}
