import { useState } from "react";
import { Upload } from "lucide-react";
import { BotaoExportar } from "@/components/financeiro/BotaoExportar";
import { ImportarContas } from "@/components/financeiro/ImportarContas";
import { exportarContasPagar } from "@/lib/exportFinanceiro";
import { createFileRoute } from "@tanstack/react-router";
import { TrendingDown, AlertTriangle, Plus, CheckCircle, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { proximoNumero } from "@/hooks/useOrcamentos";
import {
  useContasPagar, useSaldoPagar, useCriarContaPagar, useBaixarPagar,
  CATEGORIAS_PAGAR,
  type ContaPagar, type StatusPagar, type CategoriaPagar,
} from "@/hooks/useFinanceiro";

export const Route = createFileRoute("/_app/financeiro/contas-pagar")({
  head: () => ({ meta: [{ title: "Contas a Pagar | OficinaCalc Pro" }] }),
  component: ContasPagarPage,
});

const STATUS_LABEL: Record<StatusPagar, string> = {
  pendente: "Pendente", pago: "Pago", parcial: "Parcial",
  atrasado: "Atrasado", cancelado: "Cancelado",
};
const STATUS_COLOR: Record<StatusPagar, string> = {
  pendente: "bg-slate-500", pago: "bg-success-strong", parcial: "bg-warning-strong",
  atrasado: "bg-danger-strong", cancelado: "bg-zinc-500",
};
const PERIODICIDADES = [
  { value: "mensal", label: "Mensal" },
  { value: "bimestral", label: "Bimestral" },
  { value: "trimestral", label: "Trimestral" },
  { value: "semestral", label: "Semestral" },
  { value: "anual", label: "Anual" },
];

// Lógica de vencimento inline — evita problema de minificação de import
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

function ModalNovaConta({ onClose }: { onClose: () => void }) {
  const criar = useCriarContaPagar();
  const [form, setForm] = useState({
    numero_documento: `CP-${Date.now()}`,
    descricao: "",
    categoria: "outros" as CategoriaPagar,
    favorecido: "",
    valor_original: 0,
    data_vencimento: new Date().toISOString().slice(0, 10),
    recorrente: false,
    periodicidade: null as string | null,
    observacoes: "",
  });

  const handleSalvar = async () => {
    if (!form.descricao || !form.favorecido || form.valor_original <= 0) return;
    await criar.mutateAsync({ ...form, numero_documento: await proximoNumero("contas_pagar") });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Nova Conta a Pagar</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label>Descrição *</Label>
              <Input value={form.descricao}
                onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
                placeholder="Ex: Aluguel de março" />
            </div>
            <div className="space-y-1.5">
              <Label>Categoria *</Label>
              <Select value={form.categoria}
                onValueChange={(v) => setForm((p) => ({ ...p, categoria: v as CategoriaPagar }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIAS_PAGAR.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Favorecido *</Label>
              <Input value={form.favorecido}
                onChange={(e) => setForm((p) => ({ ...p, favorecido: e.target.value }))}
                placeholder="Quem vai receber" />
            </div>
            <div className="space-y-1.5">
              <Label>Valor *</Label>
              <Input type="number" min={0} step={0.01} value={form.valor_original}
                onChange={(e) => setForm((p) => ({ ...p, valor_original: Number(e.target.value) }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Vencimento *</Label>
              <Input type="date" value={form.data_vencimento}
                onChange={(e) => setForm((p) => ({ ...p, data_vencimento: e.target.value }))} />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="text-sm font-medium">Conta recorrente</p>
              <p className="text-xs text-muted-foreground">
                Gera próxima parcela automaticamente ao pagar
              </p>
            </div>
            <Switch
              checked={form.recorrente}
              onCheckedChange={(v) => setForm((p) => ({
                ...p, recorrente: v, periodicidade: v ? "mensal" : null,
              }))}
            />
          </div>

          {form.recorrente && (
            <div className="space-y-1.5">
              <Label>Periodicidade</Label>
              <Select
                value={form.periodicidade ?? "mensal"}
                onValueChange={(v) => setForm((p) => ({ ...p, periodicidade: v }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PERIODICIDADES.map((p) => (
                    <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button
              onClick={handleSalvar}
              disabled={criar.isPending || !form.descricao || !form.favorecido || form.valor_original <= 0}
            >
              {criar.isPending ? "Salvando..." : "Criar Conta"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ModalBaixa({ conta, onClose }: { conta: ContaPagar; onClose: () => void }) {
  const baixar = useBaixarPagar();
  const [valorPago, setValorPago] = useState(conta.valor_saldo ?? conta.valor_original);
  const [forma, setForma] = useState("pix");
  const [dataPag, setDataPag] = useState(new Date().toISOString().slice(0, 10));

  const handleConfirmar = async () => {
    if (valorPago <= 0) return;
    await baixar.mutateAsync({
      id: conta.id,
      valorPago,
      formaPagamento: forma,
      dataPagamento: dataPag,
      recorrente: conta.recorrente,
      periodicidade: conta.periodicidade,
      descricao: conta.descricao,
      categoria: conta.categoria,
      favorecido: conta.favorecido,
      valorOriginal: conta.valor_original,
    });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Registrar Pagamento</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg bg-muted/40 p-3 text-sm space-y-1">
            <p className="font-medium">{conta.descricao}</p>
            <p className="text-muted-foreground">
              {conta.favorecido} · {CATEGORIAS_PAGAR.find((c) => c.value === conta.categoria)?.label}
            </p>
            <p className="text-muted-foreground">
              Saldo: <strong className="text-foreground">{moeda(conta.valor_saldo)}</strong>
            </p>
            {conta.recorrente && (
              <p className="text-blue-400 text-xs flex items-center gap-1">
                <RefreshCw className="size-3" />
                Recorrente — próxima parcela gerada automaticamente
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Valor pago *</Label>
            <Input type="number" min={0.01} step={0.01} value={valorPago}
              onChange={(e) => setValorPago(Number(e.target.value))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Forma</Label>
              <Select value={forma} onValueChange={setForma}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[
                    { value: "dinheiro", label: "Dinheiro" },
                    { value: "pix", label: "PIX" },
                    { value: "transferencia", label: "Transferência" },
                    { value: "cheque", label: "Cheque" },
                  ].map((f) => (
                    <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Data do pagamento</Label>
              <Input type="date" value={dataPag}
                onChange={(e) => setDataPag(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button onClick={handleConfirmar} disabled={baixar.isPending || valorPago <= 0}>
              {baixar.isPending ? "Salvando..." : "Confirmar Pagamento"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ContasPagarPage() {
  const [status, setStatus] = useState<StatusPagar | "todos">("todos");
  const [categoria, setCategoria] = useState<CategoriaPagar | "todos">("todos");
  const [busca, setBusca] = useState("");
  const [page, setPage] = useState(0);
  const [modalNova, setModalNova] = useState(false);
  const [baixando, setBaixando] = useState<ContaPagar | null>(null);
  const [importar, setImportar] = useState(false);

  const { data: saldo } = useSaldoPagar();
  const { data, isLoading } = useContasPagar({ status, categoria, busca, page });

  if (isLoading) return <LoadingSkeleton />;

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contas a Pagar"
        description="Despesas e compromissos financeiros"
        breadcrumbs={[{ label: "Financeiro" }, { label: "Contas a Pagar" }]}
        action={
          <div className="flex flex-wrap gap-2">
            <BotaoExportar testid="cp-exportar" exportar={() => exportarContasPagar({ status, categoria, busca })} />
            <Button variant="outline" onClick={() => setImportar(true)} data-testid="cp-importar"><Upload className="mr-1 size-4" /> Importar</Button>
            <Button onClick={() => setModalNova(true)}>
              <Plus className="mr-2 size-4" /> Nova Conta
            </Button>
          </div>
        }
      />
      {importar && <ImportarContas tipo="pagar" onClose={() => setImportar(false)} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <TrendingDown className="size-8 text-danger shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Total a Pagar</p>
              <p className="text-lg font-bold text-danger">{moeda(saldo?.total)}</p>
              <p className="text-xs text-muted-foreground">{saldo?.quantidade ?? 0} títulos</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="size-8 text-danger shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Em Atraso</p>
              <p className="text-lg font-bold text-danger">{moeda(saldo?.atrasado)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          placeholder="Buscar descrição ou favorecido..."
          value={busca}
          onChange={(e) => { setBusca(e.target.value); setPage(0); }}
          className="sm:max-w-xs"
        />
        <Select value={status}
          onValueChange={(v) => { setStatus(v as StatusPagar | "todos"); setPage(0); }}>
          <SelectTrigger className="sm:w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos status</SelectItem>
            {(Object.keys(STATUS_LABEL) as StatusPagar[]).map((s) => (
              <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={categoria}
          onValueChange={(v) => { setCategoria(v as CategoriaPagar | "todos"); setPage(0); }}>
          <SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas categorias</SelectItem>
            {CATEGORIAS_PAGAR.map((c) => (
              <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 border-b border-border">
              <tr>
                {["Descrição", "Categoria", "Favorecido", "Vencimento", "Saldo", "Status", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                    Nenhuma conta encontrada.
                  </td>
                </tr>
              )}
              {rows.map((r) => {
                const venc = calcVencimento(r.data_vencimento, r.status);
                const vencColor =
                  venc === "atrasado" ? "text-danger" :
                  venc === "hoje" ? "text-warning" : "";

                return (
                  <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <p className="font-medium">{r.descricao}</p>
                        {r.recorrente && (
                          <RefreshCw className="size-3 text-blue-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">{r.numero_documento}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-sm">
                      {CATEGORIAS_PAGAR.find((c) => c.value === r.categoria)?.label ?? r.categoria}
                    </td>
                    <td className="px-4 py-3">{r.favorecido}</td>
                    <td className="px-4 py-3">
                      <p className={vencColor}>{fmtData(r.data_vencimento)}</p>
                      {venc === "atrasado" && <p className="text-xs text-danger">Atrasado</p>}
                      {venc === "hoje" && <p className="text-xs text-warning">Vence hoje</p>}
                    </td>
                    <td className="px-4 py-3 font-semibold">{moeda(r.valor_saldo)}</td>
                    <td className="px-4 py-3">
                      <Badge className={`${STATUS_COLOR[r.status]} text-white text-xs`}>
                        {STATUS_LABEL[r.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {r.status !== "pago" && r.status !== "cancelado" && (
                        <Button size="sm" variant="outline" onClick={() => setBaixando(r)}>
                          <CheckCircle className="mr-1 size-3" /> Pagar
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
              {total} contas · pág {page + 1} de {totalPages}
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

      {modalNova && <ModalNovaConta onClose={() => setModalNova(false)} />}
      {baixando && <ModalBaixa conta={baixando} onClose={() => setBaixando(null)} />}
    </div>
  );
}
