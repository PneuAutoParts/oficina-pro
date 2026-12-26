// F8 (ANL-FIN-001) — conciliação bancária: importa o extrato (OFX/CSV), sugere o lançamento do sistema correspondente
// (mesma conta, mesmo valor, até 3 dias), concilia (um a um ou automático), cria o que faltava ou ignora com motivo.
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Plus, Undo2, Upload, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dataBR } from "@/lib/csv";
import { lerExtrato, type Extrato } from "@/lib/extrato";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/financeiro/conciliacao")({
  head: () => ({ meta: [{ title: "Conciliação bancária | OficinaCalc Pro" }] }),
  component: ConciliacaoPage,
});

const moeda = (v: number | null | undefined) => Number(v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const CONTAS = [{ id: "banco", nome: "Banco / cartões" }, { id: "pix", nome: "PIX" }] as const;
const CATEGORIAS = ["outros", "servicos", "fornecedor", "imposto", "salario", "aluguel", "energia", "internet", "manutencao", "software"];
interface Lanc { id: string; data: string; descricao: string; valor: number; status: "pendente" | "conciliado" | "ignorado"; movimentacao_id: string | null; motivo: string | null }
interface Sug { lancamento_id: string; movimentacao_id: string; data_mov: string; descricao_mov: string; dias: number; qtd_candidatos: number }

function ConciliacaoPage() {
  const qc = useQueryClient();
  const [conta, setConta] = useState<"banco" | "pix">("banco");
  const [previa, setPrevia] = useState<(Extrato & { arquivo: string }) | null>(null);
  const [extratoId, setExtratoId] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<"pendente" | "todos">("pendente");
  const [ocupado, setOcupado] = useState<string | null>(null);

  const extratos = useQuery({
    queryKey: ["extratos", conta],
    queryFn: async () => {
      const { data, error } = await supabase.from("extratos_bancarios").select("id,banco,arquivo,periodo_de,periodo_ate,saldo_final,created_at").eq("conta", conta).order("created_at", { ascending: false }).limit(20);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const atual = extratoId ?? extratos.data?.[0]?.id ?? null;
  const lancs = useQuery({
    queryKey: ["extrato-lanc", atual], enabled: !!atual,
    queryFn: async () => {
      const { data, error } = await supabase.from("extrato_lancamentos").select("id,data,descricao,valor,status,movimentacao_id,motivo").eq("extrato_id", atual!).order("data").order("id");
      if (error) throw new Error(error.message);
      return (data ?? []).map((l) => ({ ...l, valor: Number(l.valor) })) as unknown as Lanc[];
    },
  });
  const sugs = useQuery({
    queryKey: ["extrato-sug", atual], enabled: !!atual,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("conciliacao_sugestoes", { p_extrato: atual! });
      if (error) throw new Error(error.message);
      return new Map(((data ?? []) as unknown as Sug[]).map((s) => [s.lancamento_id, s]));
    },
  });
  const linhas = lancs.data ?? [];
  const resumo = useMemo(() => ({
    pend: linhas.filter((l) => l.status === "pendente").length, conc: linhas.filter((l) => l.status === "conciliado").length, ign: linhas.filter((l) => l.status === "ignorado").length,
    entradas: linhas.filter((l) => l.valor > 0).reduce((s, l) => s + l.valor, 0), saidas: linhas.filter((l) => l.valor < 0).reduce((s, l) => s - l.valor, 0),
  }), [linhas]);
  const recarregar = () => Promise.all(["extrato-lanc", "extrato-sug", "extratos", "movimentacoes-caixa", "saldo-caixa"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
  const acao = async (chave: string, fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) => {
    setOcupado(chave);
    try { const { error } = await fn(); if (error) throw new Error(error.message); toast.success(ok); await recarregar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setOcupado(null); }
  };

  const ler = async (f: File) => {
    try {
      const ext = lerExtrato(f.name, await f.text());
      if (!ext.linhas.length) { toast.error(`Nenhum lançamento encontrado no arquivo${ext.ignoradas ? ` (${ext.ignoradas} linha(s) com data ou valor que não deu para ler)` : ""}. Use o OFX do banco ou um CSV com Data, Descrição e Valor.`); return; }
      if (ext.ignoradas) toast.warning(`${ext.ignoradas} linha(s) do arquivo foram puladas porque a data ou o valor não pôde ser lido. Confira no extrato do banco.`, { duration: 9000 });
      setPrevia({ ...ext, arquivo: f.name });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Arquivo inválido"); }
  };
  const importar = async () => {
    if (!previa) return;
    setOcupado("importar");
    try {
      const { data, error } = await supabase.rpc("conciliacao_importar", {
        p_conta: conta, p_banco: previa.banco, p_arquivo: previa.arquivo, p_linhas: previa.linhas as never, ...(previa.saldoFinal != null ? { p_saldo_final: previa.saldoFinal } : {}),
      });
      if (error) throw new Error(error.message);
      const r = data as { extrato: string; novos: number; repetidos: number };
      toast.success(`${r.novos} lançamento(s) importado(s)${r.repetidos ? `; ${r.repetidos} já existiam (não duplicados)` : ""}.`);
      setPrevia(null); setExtratoId(r.extrato); await recarregar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao importar"); } finally { setOcupado(null); }
  };

  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader title="Conciliação bancária" description="Importe o extrato do banco e confira com os lançamentos do sistema."
        breadcrumbs={[{ label: "Financeiro" }, { label: "Conciliação" }]} />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-3 text-sm">
          <div className="flex rounded-md border p-0.5" data-testid="conc-conta">
            {CONTAS.map((c) => <Button key={c.id} size="sm" variant={conta === c.id ? "default" : "ghost"} className="h-8" onClick={() => { setConta(c.id); setExtratoId(null); setPrevia(null); }}>{c.nome}</Button>)}
          </div>
          <label className="inline-flex cursor-pointer items-center rounded-md border px-3 py-1.5 hover:bg-muted">
            <Upload className="mr-1 size-4" /> Importar extrato (OFX ou CSV)
            <input type="file" accept=".ofx,.csv,.txt" className="hidden" data-testid="conc-arquivo" onChange={(e) => { const f = e.target.files?.[0]; if (f) void ler(f); e.target.value = ""; }} />
          </label>
          {(extratos.data?.length ?? 0) > 0 && (
            <select className="h-9 rounded-md border bg-background px-2" value={atual ?? ""} onChange={(e) => setExtratoId(e.target.value)} data-testid="conc-extrato">
              {extratos.data!.map((x) => <option key={x.id} value={x.id}>{x.arquivo ?? "extrato"} · {dataBR(x.periodo_de)} a {dataBR(x.periodo_ate)}</option>)}
            </select>
          )}
          <span className="text-xs text-muted-foreground">No internet banking: Extrato → Exportar → OFX (Money/Quicken).</span>
        </CardContent>
      </Card>

      {previa && (
        <Card data-testid="conc-previa">
          <CardHeader className="pb-2"><CardTitle className="text-base">Prévia: {previa.arquivo}{previa.banco && ` · ${previa.banco}`}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{previa.linhas.length} lançamento(s) de {dataBR(previa.linhas.reduce((m, l) => (l.data < m ? l.data : m), previa.linhas[0]!.data))} a {dataBR(previa.linhas.reduce((m, l) => (l.data > m ? l.data : m), previa.linhas[0]!.data))}
              · entradas {moeda(previa.linhas.filter((l) => l.valor > 0).reduce((s, l) => s + l.valor, 0))} · saídas {moeda(previa.linhas.filter((l) => l.valor < 0).reduce((s, l) => s - l.valor, 0))}
              {previa.saldoFinal != null && ` · saldo no extrato ${moeda(previa.saldoFinal)}`}</p>
            <div className="max-h-48 overflow-auto rounded border text-xs">
              {previa.linhas.slice(0, 50).map((l, i) => <div key={i} className="flex justify-between gap-2 border-b px-2 py-1"><span>{dataBR(l.data)} · {l.descricao}</span><span className={l.valor < 0 ? "text-danger" : "text-success"}>{moeda(l.valor)}</span></div>)}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPrevia(null)}>Cancelar</Button>
              <Button onClick={() => void importar()} disabled={ocupado === "importar"} data-testid="conc-importar">{ocupado === "importar" && <Loader2 className="mr-1 size-4 animate-spin" />} Importar para {CONTAS.find((c) => c.id === conta)?.nome}</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {atual && (
        <Card data-testid="conc-lista">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <CardTitle className="text-base">Lançamentos do extrato</CardTitle>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="outline" className="text-warning-soft" data-testid="conc-pendentes">{resumo.pend} pendente(s)</Badge>
              <Badge variant="outline" className="text-success-soft">{resumo.conc} conciliado(s)</Badge>
              {resumo.ign > 0 && <Badge variant="outline">{resumo.ign} ignorado(s)</Badge>}
              <Button size="sm" variant={filtro === "pendente" ? "default" : "outline"} className="h-7" onClick={() => setFiltro(filtro === "pendente" ? "todos" : "pendente")}>{filtro === "pendente" ? "Mostrar todos" : "Só pendentes"}</Button>
              <Button size="sm" className="h-7" disabled={!!ocupado || !resumo.pend} data-testid="conc-auto"
                onClick={() => void acao("auto", async () => { const r = await supabase.rpc("conciliacao_automatica", { p_extrato: atual }); if (!r.error) toast.info(`${r.data ?? 0} conciliado(s) automaticamente.`); return r; }, "Conciliação automática concluída.")}>
                <Wand2 className="mr-1 size-3.5" /> Conciliar automático
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <p className="px-3 pb-2 text-xs text-muted-foreground">Entradas {moeda(resumo.entradas)} · saídas {moeda(resumo.saidas)}. Sugestão = lançamento do sistema na mesma conta, com o mesmo valor, até 3 dias de diferença.</p>
            <div className="divide-y">
              {linhas.filter((l) => filtro === "todos" || l.status === "pendente").map((l) => {
                const s = sugs.data?.get(l.id);
                return (
                  <div key={l.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm" data-testid="conc-linha">
                    <span className="w-20 text-xs text-muted-foreground">{dataBR(l.data)}</span>
                    <span className="min-w-0 flex-1 truncate">{l.descricao}</span>
                    <span className={`w-28 text-right font-medium ${l.valor < 0 ? "text-danger" : "text-success"}`}>{moeda(l.valor)}</span>
                    <div className="flex w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto">
                      {l.status === "conciliado" && <><Badge className="bg-success-solid"><CheckCircle2 className="mr-1 size-3" /> Conciliado</Badge>
                        <Button size="icon" variant="ghost" className="size-7" aria-label="Desfazer" onClick={() => void acao(l.id, () => supabase.rpc("conciliacao_desfazer", { p_lancamento: l.id }), "Desfeito.")}><Undo2 className="size-3.5" /></Button></>}
                      {l.status === "ignorado" && <><Badge variant="outline">Ignorado: {l.motivo}</Badge>
                        <Button size="icon" variant="ghost" className="size-7" aria-label="Desfazer" onClick={() => void acao(l.id, () => supabase.rpc("conciliacao_desfazer", { p_lancamento: l.id }), "Desfeito.")}><Undo2 className="size-3.5" /></Button></>}
                      {l.status === "pendente" && (
                        <>
                          {s ? (
                            <Button size="sm" variant="outline" className="h-7 border-success-solid/50 text-xs" disabled={!!ocupado} data-testid="conc-conciliar" title={`${s.qtd_candidatos} candidato(s)`}
                              onClick={() => void acao(l.id, () => supabase.rpc("conciliacao_conciliar", { p_lancamento: l.id, p_movimentacao: s.movimentacao_id }), "Conciliado.")}>
                              <CheckCircle2 className="mr-1 size-3.5" /> {s.descricao_mov.slice(0, 40)} ({dataBR(s.data_mov)}){s.qtd_candidatos > 1 ? ` +${s.qtd_candidatos - 1}` : ""}
                            </Button>
                          ) : <span className="text-xs text-warning-soft">sem par no sistema</span>}
                          <select className="h-7 rounded-md border bg-background px-1 text-xs" defaultValue="" aria-label="Criar lançamento" data-testid="conc-criar"
                            onChange={(e) => { const cat = e.target.value; e.target.value = ""; if (cat) void acao(l.id, () => supabase.rpc("conciliacao_criar_lancamento", { p_lancamento: l.id, p_categoria: cat }), "Lançamento criado e conciliado."); }}>
                            <option value="" disabled>+ criar lançamento…</option>
                            {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                          <Button size="icon" variant="ghost" className="size-7" aria-label="Ignorar" disabled={!!ocupado}
                            onClick={() => { const m = window.prompt("Motivo para ignorar (ex.: transferência entre contas próprias):"); if (m && m.trim()) void acao(l.id, () => supabase.rpc("conciliacao_ignorar", { p_lancamento: l.id, p_motivo: m.trim() }), "Ignorado."); }}>
                            <X className="size-3.5" />
                          </Button>
                        </>
                      )}
                      {ocupado === l.id && <Loader2 className="size-3.5 animate-spin" />}
                    </div>
                  </div>
                );
              })}
              {lancs.isSuccess && !linhas.some((l) => filtro === "todos" || l.status === "pendente") && <p className="px-3 py-6 text-center text-sm text-muted-foreground">Tudo conciliado neste extrato.</p>}
            </div>
          </CardContent>
        </Card>
      )}
      {!atual && !previa && extratos.isSuccess && (
        <Card><CardContent className="p-6 text-center text-sm text-muted-foreground"><Plus className="mx-auto mb-2 size-5" />Nenhum extrato importado para esta conta. Os lançamentos do sistema ficam em <Link to="/financeiro/caixa" className="text-primary underline">Caixa</Link>.</CardContent></Card>
      )}
    </div>
  );
}
