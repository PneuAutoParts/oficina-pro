// NF-EMI-001 — Financeiro → Notas fiscais. Gera as notas a partir da OS (NFS-e da mão de obra e NF-e das peças),
// mostra o que falta para emitir, o espelho com o logo e a situação. A transmissão chega com o provedor contratado.
import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Ban, CheckCircle2, Eye, FileCode2, FileDown, FilePlus2, Loader2, Printer, RefreshCw, Send, Trash2, XCircle } from "lucide-react";
import { nfAcao } from "@/lib/nfTransmissao";
import { imprimirDanfe, type NotaNfce } from "@/lib/danfeNfce";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { EspelhoNota, imprimirEspelho, type NotaEmissao } from "@/components/fiscal/EspelhoNota";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useFilialAtual } from "@/hooks/useFilialAtual";
import { useFiscalConfig } from "@/hooks/useFiscalConfig";
import { dataBR } from "@/lib/csv";
import { formatCurrency } from "@/lib/format";
import { logoNotaFiscal } from "@/lib/logoOficina";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/financeiro/notas-fiscais")({
  head: () => ({ meta: [{ title: "Notas fiscais | OficinaCalc Pro" }] }),
  component: NotasFiscaisPage,
});

const STATUS: Record<string, { texto: string; cls: string }> = {
  rascunho: { texto: "falta informação", cls: "border-warning-strong/50 text-warning-soft" },
  pronta: { texto: "pronta para transmitir", cls: "border-info-strong/50 text-info-soft" },
  enviando: { texto: "transmitindo", cls: "border-info-strong/50 text-info-soft" },
  autorizada: { texto: "autorizada", cls: "border-success-solid/50 text-success" },
  rejeitada: { texto: "rejeitada", cls: "border-danger-strong/50 text-danger" },
  cancelada: { texto: "cancelada", cls: "text-muted-foreground" },
};
const rpc = supabase.rpc.bind(supabase) as unknown as (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
const valorNota = (n: NotaEmissao) => Number(n.tipo === "nfse" ? n.totais?.valor_liquido : n.totais?.valor_total) || 0;

function NotasFiscaisPage() {
  const qc = useQueryClient();
  const filial = useFilialAtual();
  const { config } = useConfigOficina();
  const fiscal = useFiscalConfig();
  const [ver, setVer] = useState<NotaEmissao | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const espelhoRef = useRef<HTMLDivElement>(null);
  const provedor = (fiscal.data as unknown as { provedor?: string } | null)?.provedor ?? "nenhum";
  // NF-EMI-002: transmite quando há provedor escolhido e chave no cofre (a simulação não precisa de chave)
  const fxp = (fiscal.data ?? {}) as unknown as Record<string, string | null>;
  const podeTransmitir = provedor === "simulado" || (["focus_nfe"].includes(provedor) && !!fxp["provedor_token_em"]);
  const motivoSemTransmitir = provedor === "nenhum" ? "Escolha o provedor em Configurações → Fiscal" : !["simulado", "focus_nfe"].includes(provedor) ? "Este provedor ainda não está ligado no sistema" : "Cadastre a chave do provedor em Configurações → Fiscal";
  const [cancelar, setCancelar] = useState<NotaEmissao | null>(null);
  const [justificativa, setJustificativa] = useState("");
  const transmissao = async (n: NotaEmissao, acao: "transmitir" | "consultar" | "cancelar", extra: Record<string, unknown> = {}) => {
    setOcupado(n.id);
    const r = await nfAcao(acao, { id: n.id, ...extra });
    setOcupado(null);
    if (!r.ok) { toast.error(r.erro); await recarregar(); return false; }
    const st = r.resultado?.status;
    if (st === "autorizada") toast.success(`Nota ${r.resultado?.numero ?? ""} autorizada.`);
    else if (st === "rejeitada") toast.error(`Nota rejeitada: ${r.resultado?.mensagem ?? ""}`);
    else if (st === "cancelada") toast.success("Nota cancelada.");
    else if (st === "enviando") toast.info("Nota em processamento. Clique em Atualizar daqui a pouco.");
    else if (r.resultado?.mensagem) toast.info(r.resultado.mensagem);
    await recarregar();
    return true;
  };

  const notas = useQuery({
    queryKey: ["nf_emissoes", filial], enabled: !!filial,
    queryFn: async () => {
      const { data, error } = await supabase.from("nf_emissoes").select("*, os:ordens_servico(numero)").eq("filial_id", filial!)
        .neq("status", "descartada").order("created_at", { ascending: false }).limit(200);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as NotaEmissao[];
    },
  });
  const semNota = useQuery({
    queryKey: ["os-sem-nota", filial], enabled: !!filial,
    queryFn: async () => {
      const [os, nf] = await Promise.all([
        supabase.from("ordens_servico").select("id,numero,total_geral,data_faturamento,data_conclusao,status, clientes(nome)").eq("filial_id", filial!)
          .in("status", ["faturada", "concluida"]).order("data_faturamento", { ascending: false, nullsFirst: true }).limit(40),
        supabase.from("nf_emissoes").select("os_id").eq("filial_id", filial!).not("status", "in", "(descartada,cancelada)"),
      ]);
      if (os.error) throw new Error(os.error.message);
      const com = new Set((nf.data ?? []).map((x) => (x as { os_id: string }).os_id));
      return ((os.data ?? []) as unknown as Array<{ id: string; numero: string; total_geral: number; data_faturamento: string | null; data_conclusao: string | null; status: string; clientes: { nome: string } | null }>)
        .filter((o) => !com.has(o.id)).slice(0, 12);
    },
  });
  const recarregar = () => Promise.all([qc.invalidateQueries({ queryKey: ["nf_emissoes"] }), qc.invalidateQueries({ queryKey: ["os-sem-nota"] })]);
  const acao = async (id: string, fn: string, args: Record<string, unknown>, ok: string) => {
    setOcupado(id);
    try { const { error } = await rpc(fn, args); if (error) throw new Error(error.message); toast.success(ok); await recarregar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setOcupado(null); }
  };
  const c = (config ?? {}) as Record<string, string | null>;
  const fx = (fiscal.data ?? {}) as unknown as Record<string, string | null>;
  const emitente = { nome: c["nome_oficina"] || "Oficina", cnpj: fx["cnpj"] || c["cnpj"], endereco: c["endereco"], telefone: c["telefone"], im: fx["inscricao_municipal"], ie: fx["inscricao_estadual"], logo: logoNotaFiscal(config as never) };
  const lista = notas.data ?? [];
  const resumo = { prontas: lista.filter((n) => n.status === "pronta").length, faltando: lista.filter((n) => n.status === "rascunho").length, autorizadas: lista.filter((n) => n.status === "autorizada").length };

  return (
    <div className="space-y-4">
      <PageHeader title="Notas fiscais" description="Gere as notas da OS: nota de serviço (NFS-e) para a mão de obra e nota de peças (NF-e). A NFC-e das vendas balcão também aparece aqui. Confira o que falta e veja o espelho antes de transmitir."
        breadcrumbs={[{ label: "Financeiro" }, { label: "Notas fiscais" }]} />

      {provedor === "simulado" && (
        <Card className="border-info-strong/40" data-testid="nf-aviso-simulado"><CardContent className="flex flex-wrap items-center gap-2 p-3 text-sm">
          <AlertTriangle className="size-4 text-info-soft" /> Modo de simulação: as notas "autorizadas" aqui não têm valor fiscal e nada é enviado à prefeitura nem à SEFAZ.
          <Link to="/configuracoes/fiscal" className="text-primary underline">Trocar pelo provedor contratado</Link>
        </CardContent></Card>
      )}
      {provedor === "nenhum" && (
        <Card className="border-warning-strong/40" data-testid="nf-aviso-provedor"><CardContent className="flex flex-wrap items-center gap-2 p-3 text-sm">
          <AlertTriangle className="size-4 text-warning-soft" /> O provedor de notas ainda não foi contratado: as notas ficam prontas e conferidas, e são transmitidas depois.
          <Link to="/configuracoes/fiscal" className="text-primary underline">Dados de emissão e provedor</Link>
        </CardContent></Card>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Prontas para transmitir</p><p className="text-2xl font-semibold text-info-soft">{resumo.prontas}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Faltando informação</p><p className="text-2xl font-semibold text-warning-soft">{resumo.faltando}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Autorizadas</p><p className="text-2xl font-semibold text-success">{resumo.autorizadas}</p></CardContent></Card>
      </div>

      <Card data-testid="nf-sem-nota">
        <CardHeader className="pb-2"><CardTitle className="text-sm">OS concluídas ou faturadas sem nota</CardTitle></CardHeader>
        <CardContent className="text-sm">
          {semNota.isLoading ? <Loader2 className="size-4 animate-spin" /> : !semNota.data?.length ? <p className="text-xs text-muted-foreground">Todas as OS recentes já têm nota gerada.</p> : (
            <div className="divide-y">{semNota.data.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0 truncate"><b>{o.numero}</b> · {o.clientes?.nome ?? "—"} · {formatCurrency(Number(o.total_geral))} <span className="text-xs text-muted-foreground">({o.status === "faturada" ? `faturada ${o.data_faturamento ? dataBR(o.data_faturamento.slice(0, 10)) : ""}` : "concluída"})</span></span>
                <Button size="sm" variant="outline" className="h-7 text-xs" disabled={ocupado === o.id} data-testid="nf-gerar"
                  onClick={() => void acao(o.id, "nf_gerar_da_os", { p_os: o.id }, `Notas da ${o.numero} geradas.`)}>
                  {ocupado === o.id ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <FilePlus2 className="mr-1 size-3.5" />} Gerar notas</Button>
              </div>))}</div>)}
        </CardContent>
      </Card>

      <Card data-testid="nf-lista">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Notas geradas</CardTitle></CardHeader>
        <CardContent className="text-sm">
          {notas.isLoading ? <Loader2 className="size-4 animate-spin" /> : !lista.length ? <p className="text-xs text-muted-foreground">Nenhuma nota gerada ainda. Use “Gerar notas” numa OS acima.</p> : (
            <div className="divide-y">{lista.map((n) => {
              const erros = n.pendencias.filter((p) => p.g === "erro"), st = STATUS[n.status] ?? { texto: n.status, cls: "" };
              return (
                <div key={n.id} className="space-y-1 py-2" data-testid="nf-item">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{n.tipo === "nfse" ? "NFS-e · serviço" : n.tipo === "nfce" ? "NFC-e · balcão" : "NF-e · peças"}</Badge>
                      <b>{n.os?.numero ?? "—"}</b> · {n.tomador?.nome ?? "—"} · {formatCurrency(valorNota(n))}
                      <Badge variant="outline" className={st.cls}>{st.texto}</Badge>
                    </span>
                    <span className="flex gap-1">
                      {n.tipo === "nfce"
                        ? <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => void imprimirDanfe(n as unknown as NotaNfce).then((m) => m && toast.error(m))} data-testid="nf-danfe"><Eye className="mr-1 size-3.5" /> {n.status === "autorizada" ? "DANFE NFC-e" : "Prévia da DANFE"}</Button>
                        : <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setVer(n)} data-testid="nf-ver"><Eye className="mr-1 size-3.5" /> Espelho</Button>}
                      {["rascunho", "pronta", "rejeitada"].includes(n.status) && <>
                        <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={ocupado === n.id} title="Refaz a partir do cadastro atual (cliente, peças, dados fiscais)"
                          onClick={() => void acao(n.id, "nf_revalidar", { p_id: n.id }, "Notas refeitas com os dados atuais.")} data-testid="nf-refazer"><RefreshCw className="mr-1 size-3.5" /> Refazer</Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-danger" aria-label="Descartar nota" disabled={ocupado === n.id}
                          onClick={() => { if (window.confirm("Descartar esta nota? Ela não foi transmitida; dá para gerar de novo pela OS.")) void acao(n.id, "nf_descartar", { p_id: n.id }, "Nota descartada."); }}><Trash2 className="size-3.5" /></Button>
                      </>}
                      {n.status === "pronta" && <Button size="sm" className="h-7 text-xs" disabled={!podeTransmitir || erros.length > 0 || ocupado === n.id} title={!podeTransmitir ? motivoSemTransmitir : erros.length ? "Corrija as pendências antes" : "Enviar para a prefeitura / SEFAZ"}
                        onClick={() => void transmissao(n, "transmitir")} data-testid="nf-transmitir">{ocupado === n.id ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Send className="mr-1 size-3.5" />} Transmitir</Button>}
                      {n.status === "enviando" && <Button size="sm" variant="outline" className="h-7 text-xs" disabled={ocupado === n.id} onClick={() => void transmissao(n, "consultar")} data-testid="nf-consultar"><RefreshCw className="mr-1 size-3.5" /> Atualizar</Button>}
                      {n.status === "autorizada" && <>
                        {n.pdf_url && <Button size="sm" variant="ghost" className="h-7 text-xs" asChild><a href={n.pdf_url} target="_blank" rel="noreferrer"><FileDown className="mr-1 size-3.5" /> PDF</a></Button>}
                        {n.xml_url && <Button size="sm" variant="ghost" className="h-7 text-xs" asChild><a href={n.xml_url} target="_blank" rel="noreferrer"><FileCode2 className="mr-1 size-3.5" /> XML</a></Button>}
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-danger" disabled={ocupado === n.id} onClick={() => { setJustificativa(""); setCancelar(n); }} data-testid="nf-cancelar"><Ban className="mr-1 size-3.5" /> Cancelar</Button>
                      </>}
                    </span>
                  </div>
                  {(n.numero || n.mensagem) && ["enviando", "autorizada", "rejeitada", "cancelada"].includes(n.status) && (
                    <p className={`text-xs ${n.status === "rejeitada" ? "text-danger" : "text-muted-foreground"}`} data-testid="nf-retorno">
                      {n.numero && <b>Nº {n.numero}{n.serie ? ` · série ${n.serie}` : ""} · </b>}{n.chave && <span className="font-mono">chave {n.chave} · </span>}{n.mensagem}
                    </p>)}
                  {n.status !== "autorizada" && n.status !== "cancelada" && n.pendencias.length > 0 && (
                    <ul className="space-y-0.5 pl-1 text-xs">{n.pendencias.map((p, i) => (
                      <li key={i} className={`flex items-start gap-1 ${p.g === "erro" ? "text-danger" : "text-muted-foreground"}`}>
                        {p.g === "erro" ? <XCircle className="mt-0.5 size-3 shrink-0" /> : <AlertTriangle className="mt-0.5 size-3 shrink-0" />}{p.t}</li>))}</ul>)}
                  {!erros.length && n.status === "pronta" && <p className="flex items-center gap-1 text-xs text-success"><CheckCircle2 className="size-3" /> Dados conferidos.</p>}
                </div>);
            })}</div>)}
          <p className="pt-3 text-[11px] text-muted-foreground">Corrigiu o cadastro do cliente, o NCM de uma peça ou os dados fiscais? Clique em <b>Refazer</b> para a nota pegar os dados novos.</p>
        </CardContent>
      </Card>

      <Dialog open={!!cancelar} onOpenChange={(o) => !o && setCancelar(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Cancelar nota {cancelar?.numero ?? ""}?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">O cancelamento é enviado à prefeitura / SEFAZ e não pode ser desfeito. Há prazo legal para cancelar (em geral 24 horas para NF-e; para NFS-e depende da prefeitura).</p>
          <Textarea value={justificativa} onChange={(e) => setJustificativa(e.target.value)} placeholder="Motivo do cancelamento (mínimo 15 letras)" maxLength={255} data-testid="nf-justificativa" />
          <p className="text-[11px] text-muted-foreground">{justificativa.trim().length}/255 · mínimo 15</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelar(null)}>Manter nota</Button>
            <Button variant="destructive" disabled={justificativa.trim().length < 15 || ocupado === cancelar?.id} data-testid="nf-confirmar-cancelar"
              onClick={() => { if (cancelar) void transmissao(cancelar, "cancelar", { justificativa: justificativa.trim() }).then((ok) => ok && setCancelar(null)); }}>
              {ocupado === cancelar?.id && <Loader2 className="mr-1 size-4 animate-spin" />} Cancelar nota</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!ver} onOpenChange={(o) => !o && setVer(null)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Espelho da nota</DialogTitle></DialogHeader>
          {ver && <EspelhoNota ref={espelhoRef} nota={ver} emitente={emitente} />}
          <DialogFooter><Button variant="outline" onClick={() => imprimirEspelho(espelhoRef.current)}><Printer className="mr-1 size-4" /> Imprimir espelho</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
