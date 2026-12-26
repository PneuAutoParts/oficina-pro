import { useState } from "react";
import { BotaoExportar } from "@/components/financeiro/BotaoExportar";
import { exportarCaixa } from "@/lib/exportFinanceiro";
import { createFileRoute } from "@tanstack/react-router";
import { Wallet, Building2, Smartphone, Plus, ChevronLeft, ChevronRight, ArrowUpCircle, ArrowDownCircle } from "lucide-react";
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
  useMovimentacoesCaixa, useSaldoCaixa, useCriarMovimentacao,
  type MovimentacaoCaixa,
} from "@/hooks/useFinanceiro";

export const Route = createFileRoute("/_app/financeiro/caixa")({
  head: () => ({ meta: [{ title: "Caixa | OficinaCalc Pro" }] }),
  component: CaixaPage,
});

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataHora = (d: string) => new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

const CATEGORIAS_CAIXA = [
  "servicos", "pecas", "outros_recebimentos",
  "fornecedor", "salario", "aluguel", "energia", "agua",
  "internet", "contabilidade", "imposto", "marketing",
  "manutencao", "software", "seguro", "despesa_diversa",
];

function ModalNovaMovimentacao({ onClose }: { onClose: () => void }) {
  const criar = useCriarMovimentacao();
  const [form, setForm] = useState<Omit<MovimentacaoCaixa, "id">>({
    tipo: "entrada",
    categoria: "outros_recebimentos",
    descricao: "",
    valor: 0,
    origem: "caixa",
    data_movimentacao: new Date().toISOString().slice(0, 16),
    observacoes: null,
    conta_receber_id: null,
    conta_pagar_id: null,
    os_id: null,
  });

  const handleSalvar = async () => {
    if (!form.descricao || form.valor <= 0) return;
    await criar.mutateAsync({
      ...form,
      data_movimentacao: new Date(form.data_movimentacao).toISOString(),
    });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Nova Movimentação</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(["entrada", "saida", "transferencia"] as const).map((t) => (
              <Button
                key={t}
                variant={form.tipo === t ? "default" : "outline"}
                size="sm"
                onClick={() => setForm((p) => ({ ...p, tipo: t }))}
                className={form.tipo === t && t === "entrada" ? "bg-emerald-600 hover:bg-emerald-700" :
                  form.tipo === t && t === "saida" ? "bg-red-600 hover:bg-red-700" : ""}
              >
                {t === "entrada" ? "Entrada" : t === "saida" ? "Saída" : "Transferência"}
              </Button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label>Descrição *</Label>
            <Input value={form.descricao} onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
              placeholder="Ex: Venda de peça balcão" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Valor *</Label>
              <Input type="number" min={0.01} step={0.01} value={form.valor}
                onChange={(e) => setForm((p) => ({ ...p, valor: Number(e.target.value) }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Origem</Label>
              <Select value={form.origem} onValueChange={(v) => setForm((p) => ({ ...p, origem: v as MovimentacaoCaixa["origem"] }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="caixa">Caixa</SelectItem>
                  <SelectItem value="banco">Banco</SelectItem>
                  <SelectItem value="pix">PIX</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Categoria</Label>
              <Select value={form.categoria} onValueChange={(v) => setForm((p) => ({ ...p, categoria: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIAS_CAIXA.map((c) => (
                    <SelectItem key={c} value={c}>{c.replace(/_/g, " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Data/Hora</Label>
              <Input type="datetime-local" value={form.data_movimentacao as string}
                onChange={(e) => setForm((p) => ({ ...p, data_movimentacao: e.target.value }))} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Observações</Label>
            <Input value={form.observacoes ?? ""} onChange={(e) => setForm((p) => ({ ...p, observacoes: e.target.value || null }))}
              placeholder="Opcional..." />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button onClick={handleSalvar} disabled={criar.isPending || !form.descricao || form.valor <= 0}>
              {criar.isPending ? "Salvando..." : "Registrar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CaixaPage() {
  const [origem, setOrigem] = useState<MovimentacaoCaixa["origem"] | "todos">("todos");
  const [tipo, setTipo] = useState<"entrada" | "saida" | "todos">("todos");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [page, setPage] = useState(0);
  const [modalNova, setModalNova] = useState(false);

  const { data: saldo } = useSaldoCaixa();
  const { data, isLoading } = useMovimentacoesCaixa({ origem, tipo, dataInicio, dataFim, page });

  if (isLoading) return <LoadingSkeleton />;

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 30);

  const saldoCards = [
    { label: "Saldo Caixa", value: saldo?.caixa ?? 0, icon: Wallet, color: "text-emerald-400" },
    { label: "Saldo Banco", value: saldo?.banco ?? 0, icon: Building2, color: "text-blue-400" },
    { label: "Saldo PIX", value: saldo?.pix ?? 0, icon: Smartphone, color: "text-purple-400" },
    { label: "Saldo Total", value: saldo?.total ?? 0, icon: Wallet, color: "text-emerald-400" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Caixa / Banco"
        description="Extrato de movimentações financeiras"
        breadcrumbs={[{ label: "Financeiro" }, { label: "Caixa" }]}
        action={
          <div className="flex flex-wrap gap-2">
            <BotaoExportar testid="cx-exportar" exportar={() => exportarCaixa({ origem, tipo, dataInicio, dataFim })} />
            <Button onClick={() => setModalNova(true)}>
              <Plus className="mr-2 size-4" /> Nova Movimentação
            </Button>
          </div>
        }
      />

      {/* Saldos */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {saldoCards.map((card) => (
          <Card key={card.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <card.icon className={`size-7 ${card.color} shrink-0`} />
              <div>
                <p className="text-xs text-muted-foreground">{card.label}</p>
                <p className={`text-base font-bold ${card.value < 0 ? "text-red-400" : card.color}`}>
                  {moeda(card.value)}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3">
        <Select value={tipo} onValueChange={(v) => { setTipo(v as typeof tipo); setPage(0); }}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos tipos</SelectItem>
            <SelectItem value="entrada">Entradas</SelectItem>
            <SelectItem value="saida">Saídas</SelectItem>
          </SelectContent>
        </Select>
        <Select value={origem} onValueChange={(v) => { setOrigem(v as typeof origem); setPage(0); }}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas origens</SelectItem>
            <SelectItem value="caixa">Caixa</SelectItem>
            <SelectItem value="banco">Banco</SelectItem>
            <SelectItem value="pix">PIX</SelectItem>
          </SelectContent>
        </Select>
        <Input type="date" value={dataInicio} onChange={(e) => { setDataInicio(e.target.value); setPage(0); }}
          className="w-44" placeholder="De" />
        <Input type="date" value={dataFim} onChange={(e) => { setDataFim(e.target.value); setPage(0); }}
          className="w-44" placeholder="Até" />
        {(dataInicio || dataFim) && (
          <Button variant="ghost" size="sm" onClick={() => { setDataInicio(""); setDataFim(""); }}>
            Limpar datas
          </Button>
        )}
      </div>

      {/* Extrato */}
      <div className="rounded-lg border border-border overflow-hidden">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Movimentos do caixa">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 border-b border-border">
              <tr>
                {["Data/Hora", "Descrição", "Categoria", "Origem", "Tipo", "Valor"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                    Nenhuma movimentação encontrada.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                    {dataHora(r.data_movimentacao)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.descricao}</p>
                    {r.observacoes && <p className="text-xs text-muted-foreground">{r.observacoes}</p>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {r.categoria.replace(/_/g, " ")}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="text-xs capitalize">{r.origem}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {r.tipo === "entrada" ? (
                      <span className="flex items-center gap-1 text-emerald-400 text-xs">
                        <ArrowUpCircle className="size-3" /> Entrada
                      </span>
                    ) : r.tipo === "saida" ? (
                      <span className="flex items-center gap-1 text-red-400 text-xs">
                        <ArrowDownCircle className="size-3" /> Saída
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Transferência</span>
                    )}
                  </td>
                  <td className={`px-4 py-3 font-semibold ${r.tipo === "entrada" ? "text-emerald-400" : r.tipo === "saida" ? "text-red-400" : ""}`}>
                    {r.tipo === "saida" ? "- " : r.tipo === "entrada" ? "+ " : ""}{moeda(r.valor)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">{total} movimentações · pág {page + 1} de {totalPages}</p>
            <div className="flex gap-1">
              <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
                <ChevronLeft className="size-4" />
              </Button>
              <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {modalNova && <ModalNovaMovimentacao onClose={() => setModalNova(false)} />}
    </div>
  );
}
