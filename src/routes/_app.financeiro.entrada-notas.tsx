// FEAT-NF-001 — Entrada de Notas de Autopeças
import { FileCode2 } from "lucide-react";
import { ImportarXmlNFe } from "@/components/financeiro/ImportarXmlNFe";
import { BotaoExportar } from "@/components/financeiro/BotaoExportar";
import { exportarEntradaNotas } from "@/lib/exportFinanceiro";
// Cada nota lançada gera uma Conta a Pagar vinculada (categoria "fornecedor").
// A baixa continua sendo feita em Financeiro > Contas a Pagar.
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Boxes, FileInput, Loader2, Plus, Search, Trash2, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { NumericInput } from "@/components/layout/NumericInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/lib/supabase";
import { searchMulti } from "@/lib/search";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PecaSeletor } from "@/components/pecas/PecaSeletor";

export const Route = createFileRoute("/_app/financeiro/entrada-notas")({
  head: () => ({
    meta: [
      { title: "Entrada de notas | OficinaCalc Pro" },
      { name: "description", content: "Lançamento de notas de autopeças com conta a pagar vinculada." },
    ],
  }),
  component: EntradaNotasPage,
});

interface ItemNota {
  descricao: string;
  quantidade: number;
  valor_unitario: number;
  /** FEAT-EST-003: item vinculado a uma peça do estoque → entrada no kardex ao lançar */
  peca_id?: string | null;
  codigo?: string | null;
}

interface EntradaNota {
  id: string;
  fornecedor: string;
  numero_nf: string;
  data_emissao: string | null;
  data_vencimento: string | null;
  valor_total: number;
  status: "lancada" | "cancelada";
  conta_pagar_id: string | null;
  itens: ItemNota[];
  observacoes: string | null;
  ativo: boolean;
  created_at: string;
  contas_pagar: { id: string; status: string; valor_pago: number | null } | null;
}

interface FormNota {
  fornecedor: string;
  numero_nf: string;
  data_emissao: string;
  data_vencimento: string;
  valor_manual: number | null;
  observacoes: string;
  itens: ItemNota[];
}

const PAGE_SIZE = 20;
const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const FORM_VAZIO = (): FormNota => ({
  fornecedor: "",
  numero_nf: "",
  data_emissao: hojeISO(),
  data_vencimento: hojeISO(),
  valor_manual: null,
  observacoes: "",
  itens: [],
});

// Helpers inline (não exportar entre rotas — bug de minificação do Rollup)
const moeda = (v: number | null | undefined) =>
  Number(v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
// Datas "AAAA-MM-DD" exibidas sem conversão de fuso (new Date() voltaria um dia no Brasil)
const fmtData = (d: string | null | undefined) => {
  if (!d) return "—";
  const [a, m, dia] = d.slice(0, 10).split("-");
  return `${dia}/${m}/${a}`;
};
const totalItens = (itens: ItemNota[]) =>
  Number(itens.reduce((acc, i) => acc + Number(i.quantidade || 0) * Number(i.valor_unitario || 0), 0).toFixed(2));

const CONTA_LABEL: Record<string, string> = {
  pendente: "A pagar", pago: "Paga", parcial: "Parcial", atrasado: "Atrasada", cancelado: "Cancelada",
};
const CONTA_COLOR: Record<string, string> = {
  pendente: "bg-slate-500", pago: "bg-success-strong", parcial: "bg-warning-strong",
  atrasado: "bg-danger-strong", cancelado: "bg-zinc-500",
};

function EntradaNotasPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(0);
  const [mostrarCanceladas, setMostrarCanceladas] = useState(false);
  const [form, setForm] = useState<FormNota | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [cancelar, setCancelar] = useState<EntradaNota | null>(null);
  const [detalhe, setDetalhe] = useState<EntradaNota | null>(null);
  const [importarXml, setImportarXml] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => { setTerm(search); setPage(0); }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const query = useQuery({
    queryKey: ["entrada-notas", term, page, mostrarCanceladas],
    queryFn: async () => {
      let request = supabase
        .from("entrada_notas" as never)
        .select("*, contas_pagar!entrada_notas_conta_pagar_id_fkey(id,status,valor_pago)", { count: "exact" })
        .order("data_emissao", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
      if (!mostrarCanceladas) request = request.eq("ativo", true);
      if (term.trim()) request = request.or(searchMulti(["fornecedor", "numero_nf"], term));
      const { data, error, count } = await request.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as unknown as EntradaNota[], count: count ?? 0 };
    },
  });

  const valorFinal = form ? (form.itens.length > 0 ? totalItens(form.itens) : Number(form.valor_manual ?? 0)) : 0;

  const salvar = async () => {
    if (!form) return;
    const fornecedor = form.fornecedor.trim();
    const numero = form.numero_nf.trim();
    if (!fornecedor) { toast.error("Informe o fornecedor."); return; }
    if (!numero) { toast.error("Informe o número da nota."); return; }
    if (!form.data_vencimento) { toast.error("Informe o vencimento da conta a pagar."); return; }
    if (form.itens.some((i) => !i.descricao.trim() || Number(i.quantidade) <= 0)) {
      toast.error("Preencha descrição e quantidade de todos os itens."); return;
    }
    if (valorFinal <= 0) { toast.error("O valor total da nota deve ser maior que zero."); return; }
    if (form.itens.some((i) => i.peca_id && !Number.isInteger(Number(i.quantidade)))) {
      toast.error("Itens vinculados ao estoque precisam de quantidade inteira."); return;
    }

    setSalvando(true);
    try {
      // 1. grava a nota
      const { data: nota, error: errNota } = await supabase
        .from("entrada_notas" as never)
        .insert({
          fornecedor,
          numero_nf: numero,
          data_emissao: form.data_emissao || null,
          data_vencimento: form.data_vencimento,
          valor_total: valorFinal,
          itens: form.itens.map((i) => ({
            descricao: i.descricao.trim(),
            quantidade: Number(i.quantidade),
            valor_unitario: Number(i.valor_unitario),
            ...(i.peca_id ? { peca_id: i.peca_id, codigo: i.codigo ?? null } : {}),
          })),
          observacoes: form.observacoes.trim() || null,
          status: "lancada",
        } as never)
        .select("id")
        .single();
      if (errNota) {
        if (errNota.code === "23505") throw new Error(`A NF ${numero} de ${fornecedor} já foi lançada.`);
        throw new Error(errNota.message);
      }
      const notaId = (nota as { id: string }).id;

      // 2. gera a conta a pagar vinculada
      const { data: conta, error: errConta } = await supabase
        .from("contas_pagar")
        .insert({
          numero_documento: `NF ${numero}`,
          descricao: `NF ${numero} — ${fornecedor}`,
          categoria: "fornecedor",
          favorecido: fornecedor,
          valor_original: valorFinal,
          valor_pago: 0,
          valor_desconto: 0,
          valor_juros: 0,
          valor_multa: 0,
          data_emissao: form.data_emissao || null,
          data_vencimento: form.data_vencimento,
          status: "pendente",
          observacoes: `Gerada pela Entrada de Notas (FEAT-NF-001).${form.observacoes.trim() ? ` ${form.observacoes.trim()}` : ""}`,
        } as never)
        .select("id")
        .single();
      if (errConta) {
        // compensação sem DELETE: a nota fica inativa/cancelada e pode ser lançada de novo
        await supabase.from("entrada_notas" as never)
          .update({ ativo: false, status: "cancelada", updated_at: new Date().toISOString() } as never)
          .eq("id", notaId);
        throw new Error(`Nota não lançada: erro ao gerar conta a pagar (${errConta.message}).`);
      }
      const contaId = (conta as { id: string }).id;

      // 3. vincula a conta à nota
      const { error: errLink } = await supabase
        .from("entrada_notas" as never)
        .update({ conta_pagar_id: contaId, updated_at: new Date().toISOString() } as never)
        .eq("id", notaId);
      if (errLink) toast.warning(`Conta a pagar criada, mas o vínculo com a nota falhou: ${errLink.message}`);

      // 4. FEAT-EST-003: entrada no estoque (kardex) dos itens vinculados a peças
      const vinculados = form.itens.filter((i) => i.peca_id).length;
      if (vinculados > 0) {
        const { error: errEst } = await supabase.rpc("entrada_nota_estoque", { p_nota_id: notaId });
        if (errEst) toast.warning(`Nota lançada, mas a entrada no estoque falhou: ${errEst.message}`);
        else toast.success(`${vinculados} ${vinculados === 1 ? "item entrou" : "itens entraram"} no estoque.`);
      }

      toast.success(`NF ${numero} lançada. Conta a pagar de ${moeda(valorFinal)} gerada.`);
      setForm(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["entrada-notas"] }),
        queryClient.invalidateQueries({ queryKey: ["contas-pagar"] }),
        queryClient.invalidateQueries({ queryKey: ["saldo-pagar"] }),
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao lançar nota.");
    } finally {
      setSalvando(false);
    }
  };

  // Cancelamento (soft delete): nota inativa + conta a pagar cancelada se ainda não teve pagamento
  const cancelarNota = useMutation({
    mutationFn: async (nota: EntradaNota) => {
      const pago = Number(nota.contas_pagar?.valor_pago ?? 0);
      if (nota.contas_pagar && (pago > 0 || nota.contas_pagar.status === "pago" || nota.contas_pagar.status === "parcial")) {
        throw new Error("A conta a pagar desta nota já tem pagamento. Estorne em Contas a Pagar antes de cancelar.");
      }
      // F9: nota importada do XML pode ter várias parcelas (contas_pagar.entrada_nota_id) — nenhuma pode ter pagamento
      const { data: parcelas, error: errParc } = await supabase.from("contas_pagar").select("id,status,valor_pago").eq("entrada_nota_id", nota.id);
      if (errParc) throw new Error(errParc.message);
      if ((parcelas ?? []).some((c) => Number(c.valor_pago ?? 0) > 0 || c.status === "pago" || c.status === "parcial")) {
        throw new Error("Uma das parcelas desta nota já tem pagamento. Estorne em Contas a Pagar antes de cancelar.");
      }
      // FEAT-EST-003: estorna a entrada no estoque antes (se as peças já saíram, o banco recusa e nada é cancelado)
      if ((nota.itens ?? []).some((i) => i.peca_id)) {
        const { error: errEst } = await supabase.rpc("entrada_nota_estoque", { p_nota_id: nota.id, p_estornar: true });
        if (errEst) throw new Error(`Não foi possível estornar o estoque desta nota: ${errEst.message}`);
      }
      const { error } = await supabase
        .from("entrada_notas" as never)
        .update({ ativo: false, status: "cancelada", updated_at: new Date().toISOString() } as never)
        .eq("id", nota.id);
      if (error) throw new Error(error.message);
      const idsContas = [...new Set([nota.conta_pagar_id, ...(parcelas ?? []).map((c) => c.id)].filter(Boolean))] as string[];
      if (idsContas.length) {
        const { error: errConta } = await supabase
          .from("contas_pagar")
          .update({ status: "cancelado" } as never)
          .in("id", idsContas);
        if (errConta) throw new Error(`Nota cancelada, mas a conta a pagar não: ${errConta.message}`);
      }
    },
    onSuccess: async () => {
      toast.success("Nota cancelada e conta(s) a pagar cancelada(s).");
      setCancelar(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["entrada-notas"] }),
        queryClient.invalidateQueries({ queryKey: ["contas-pagar"] }),
        queryClient.invalidateQueries({ queryKey: ["saldo-pagar"] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const setItem = (index: number, patch: Partial<ItemNota>) =>
    setForm((f) => f && { ...f, itens: f.itens.map((item, i) => (i === index ? { ...item, ...patch } : item)) });

  const totalPages = Math.max(1, Math.ceil((query.data?.count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-5">
      {importarXml && <ImportarXmlNFe onClose={() => setImportarXml(false)} />}
      <PageHeader
        title="Entrada de notas"
        description="Notas e cupons de autopeças: importe o XML da NF-e ou lance à mão. Cada nota gera as contas a pagar."
        breadcrumbs={[{ label: "Financeiro" }, { label: "Entrada de notas" }]}
        action={
          <div className="flex flex-wrap gap-2">
            <BotaoExportar testid="nf-exportar" exportar={() => exportarEntradaNotas({ mostrarCanceladas })} />
            <Button variant="outline" onClick={() => setImportarXml(true)} data-testid="nf-importar-xml"><FileCode2 className="mr-1 size-4" /> Importar XML</Button>
            <Button onClick={() => setForm(FORM_VAZIO())}>
              <Plus className="mr-2 size-4" /> Lançar nota
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar fornecedor ou nº da NF" className="pl-9" />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <Switch checked={mostrarCanceladas} onCheckedChange={(v) => { setMostrarCanceladas(v); setPage(0); }} />
          Mostrar canceladas
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Emissão</TableHead>
              <TableHead>Fornecedor</TableHead>
              <TableHead>NF</TableHead>
              <TableHead>Itens</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead>Vencimento</TableHead>
              <TableHead>Conta a pagar</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isLoading && (
              <TableRow><TableCell colSpan={8} className="py-10 text-center"><Loader2 className="mx-auto size-5 animate-spin" /></TableCell></TableRow>
            )}
            {query.error && (
              <TableRow><TableCell colSpan={8} className="py-10 text-center text-destructive">{(query.error as Error).message}</TableCell></TableRow>
            )}
            {!query.isLoading && !query.error && (query.data?.rows.length ?? 0) === 0 && (
              <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">Nenhuma nota lançada.</TableCell></TableRow>
            )}
            {query.data?.rows.map((nota) => {
              const contaStatus = nota.contas_pagar?.status ?? null;
              return (
                <TableRow key={nota.id} className={nota.ativo ? "" : "opacity-60"}>
                  <TableCell>{fmtData(nota.data_emissao)}</TableCell>
                  <TableCell className="font-medium">{nota.fornecedor}</TableCell>
                  <TableCell className="font-mono text-xs">{nota.numero_nf}</TableCell>
                  <TableCell>
                    {nota.itens?.length ? (
                      <button type="button" className="text-primary hover:underline" onClick={() => setDetalhe(nota)}>
                        {nota.itens.length} {nota.itens.length === 1 ? "item" : "itens"}
                      </button>
                    ) : "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium">{moeda(nota.valor_total)}</TableCell>
                  <TableCell>{fmtData(nota.data_vencimento)}</TableCell>
                  <TableCell>
                    {nota.status === "cancelada" ? (
                      <Badge className="bg-zinc-500 text-white">Nota cancelada</Badge>
                    ) : contaStatus ? (
                      <Link to="/financeiro/contas-pagar">
                        <Badge className={`${CONTA_COLOR[contaStatus] ?? "bg-slate-500"} text-white`}>{CONTA_LABEL[contaStatus] ?? contaStatus}</Badge>
                      </Link>
                    ) : (
                      <Badge variant="outline">Sem conta vinculada</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {nota.ativo && (
                      <Button variant="ghost" size="icon" onClick={() => setCancelar(nota)} aria-label="Cancelar nota">
                        <XCircle className="size-4 text-destructive" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{query.data?.count ?? 0} notas</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
          <span>{page + 1} / {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
        </div>
      </div>

      {/* Lançamento */}
      <Dialog open={Boolean(form)} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><FileInput className="size-5" /> Lançar nota de autopeças</DialogTitle>
          </DialogHeader>
          {form && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label>Fornecedor *</Label>
                <Input value={form.fornecedor} onChange={(e) => setForm((f) => f && { ...f, fornecedor: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Número da NF / cupom *</Label>
                <Input value={form.numero_nf} onChange={(e) => setForm((f) => f && { ...f, numero_nf: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Data de emissão</Label>
                <Input type="date" value={form.data_emissao} onChange={(e) => setForm((f) => f && { ...f, data_emissao: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Vencimento (conta a pagar) *</Label>
                <Input type="date" value={form.data_vencimento} onChange={(e) => setForm((f) => f && { ...f, data_vencimento: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Valor total {form.itens.length > 0 ? "(soma dos itens)" : "*"}</Label>
                {form.itens.length > 0 ? (
                  <Input value={moeda(valorFinal)} readOnly />
                ) : (
                  <NumericInput step="0.01" min="0" value={form.valor_manual ?? ""}
                    onChange={(e) => setForm((f) => f && { ...f, valor_manual: e.target.value === "" ? null : Number(e.target.value) })} />
                )}
              </div>

              <div className="space-y-2 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label>Itens da nota (opcional)</Label>
                  <Button type="button" size="sm" variant="outline"
                    onClick={() => setForm((f) => f && { ...f, itens: [...f.itens, { descricao: "", quantidade: 1, valor_unitario: 0 }] })}>
                    <Plus className="mr-1 size-4" /> Item
                  </Button>
                </div>
                {form.itens.length === 0 && (
                  <p className="text-xs text-muted-foreground">Sem itens: informe só o valor total. Com itens, o total é a soma deles.</p>
                )}
                {form.itens.map((item, index) => (
                  <div key={index} className="grid grid-cols-[1fr_5rem_7rem_2.25rem] items-start gap-2">
                    <div className="space-y-1">
                      {index === 0 && <Label className="text-xs">Descrição</Label>}
                      <Input value={item.descricao} onChange={(e) => setItem(index, { descricao: e.target.value })} />
                      {item.peca_id ? (
                        <span className="inline-flex items-center gap-1 rounded bg-success-strong/15 px-1.5 py-0.5 text-[11px] text-success">
                          <Boxes className="size-3" /> Estoque: {item.codigo ?? "peça"}
                          <button type="button" aria-label="Desvincular peça" onClick={() => setItem(index, { peca_id: null, codigo: null })}>
                            <X className="size-3" />
                          </button>
                        </span>
                      ) : (
                        <Popover>
                          <PopoverTrigger asChild>
                            <button type="button" className="text-[11px] text-primary underline-offset-2 hover:underline">
                              + vincular peça do estoque (dá entrada no saldo)
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-[min(92vw,26rem)] p-0" align="start">
                            <PecaSeletor onSelecionar={(p) => setItem(index, {
                              peca_id: p.id, codigo: p.codigo,
                              descricao: item.descricao.trim() ? item.descricao : p.nome,
                              valor_unitario: item.valor_unitario || Number(p.valor_custo ?? 0),
                            })} />
                          </PopoverContent>
                        </Popover>
                      )}
                    </div>
                    <div className="space-y-1">
                      {index === 0 && <Label className="text-xs">Qtd</Label>}
                      <NumericInput min="0" step="1" value={item.quantidade} onChange={(e) => setItem(index, { quantidade: Number(e.target.value) || 0 })} />
                    </div>
                    <div className="space-y-1">
                      {index === 0 && <Label className="text-xs">Valor unit.</Label>}
                      <NumericInput min="0" step="0.01" value={item.valor_unitario} onChange={(e) => setItem(index, { valor_unitario: Number(e.target.value) || 0 })} />
                    </div>
                    <Button type="button" variant="ghost" size="icon" aria-label="Remover item"
                      onClick={() => setForm((f) => f && { ...f, itens: f.itens.filter((_, i) => i !== index) })}>
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label>Observações</Label>
                <Textarea value={form.observacoes} onChange={(e) => setForm((f) => f && { ...f, observacoes: e.target.value })} />
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm sm:col-span-2">
                Ao lançar, será criada uma conta a pagar de <strong>{moeda(valorFinal)}</strong> para <strong>{form.fornecedor || "o fornecedor"}</strong> com vencimento em <strong>{fmtData(form.data_vencimento)}</strong>.
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
            <Button onClick={() => void salvar()} disabled={salvando}>
              {salvando && <Loader2 className="mr-2 size-4 animate-spin" />} Lançar nota
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Itens de uma nota */}
      <Dialog open={Boolean(detalhe)} onOpenChange={(open) => !open && setDetalhe(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>NF {detalhe?.numero_nf} — {detalhe?.fornecedor}</DialogTitle></DialogHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Descrição</TableHead><TableHead className="text-right">Qtd</TableHead>
                <TableHead className="text-right">Unit.</TableHead><TableHead className="text-right">Subtotal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(detalhe?.itens ?? []).map((item, i) => (
                <TableRow key={i}>
                  <TableCell>
                    {item.descricao}
                    {item.peca_id && <span className="ml-1 text-[11px] text-success">· estoque {item.codigo ?? ""}</span>}
                  </TableCell>
                  <TableCell className="text-right">{item.quantidade}</TableCell>
                  <TableCell className="text-right">{moeda(item.valor_unitario)}</TableCell>
                  <TableCell className="text-right">{moeda(item.quantidade * item.valor_unitario)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {detalhe?.observacoes && <p className="text-sm text-muted-foreground">{detalhe.observacoes}</p>}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(cancelar)}
        onOpenChange={(open) => !open && setCancelar(null)}
        title="Cancelar nota"
        description={`A NF ${cancelar?.numero_nf ?? ""} de ${cancelar?.fornecedor ?? ""} será cancelada e a conta a pagar vinculada também (se ainda não tiver pagamento).`}
        confirmLabel="Cancelar nota"
        destructive
        onConfirm={() => cancelar && cancelarNota.mutate(cancelar)}
      />
    </div>
  );
}
