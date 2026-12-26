// F6 (ANL-FIN-001) — fechamento de caixa diário: saldo de cada conta (caixa, banco, PIX) no dia, valor contado na
// gaveta e diferença; dia fechado bloqueia lançamentos (a gestão reabre com motivo). Funções caixa_* (migration 070).
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, LockOpen, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/financeiro/fechamento")({
  head: () => ({ meta: [{ title: "Fechamento de caixa | OficinaCalc Pro" }] }),
  component: FechamentoPage,
});

const moeda = (v: number | null | undefined) => Number(v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const NOME_CONTA: Record<string, string> = { caixa: "Caixa (dinheiro)", banco: "Banco / cartões", pix: "PIX" };
interface Conta { conta: string; anterior: number; entradas: number; saidas: number; saldo: number }
interface Resumo {
  data: string; contas: Conta[]; categorias: Record<string, number>; lancamentos: number;
  fechamento: null | { status: string; saldo_fisico_informado: number; diferenca_caixa: number; saldo_final: number; data_fechado: string | null; observacoes: string | null; motivo_reabertura: string | null; data_reaberto: string | null };
}

function FechamentoPage() {
  const qc = useQueryClient();
  const { role } = useAuth();
  const gestao = !!role && ["super_admin", "gerencial", "gestor"].includes(role);
  const [data, setData] = useState(() => new Date().toLocaleDateString("sv-SE"));
  const [contado, setContado] = useState("");
  const [obs, setObs] = useState("");
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);

  const resumo = useQuery({
    queryKey: ["caixa-resumo", data],
    queryFn: async () => {
      const { data: r, error } = await supabase.rpc("caixa_resumo", { p_data: data });
      if (error) throw new Error(error.message);
      return r as unknown as Resumo;
    },
  });
  const historico = useQuery({
    queryKey: ["caixa-fechamentos"],
    queryFn: async () => {
      const { data: r, error } = await supabase.from("fechamento_caixa").select("id,data_fechamento,status,saldo_final,saldo_fisico_informado,diferenca_caixa,data_fechado")
        .eq("tipo", "diario").order("data_fechamento", { ascending: false }).limit(30);
      if (error) throw new Error(error.message);
      return r ?? [];
    },
  });

  const r = resumo.data;
  const gaveta = r?.contas.find((c) => c.conta === "caixa");
  const fechado = r?.fechamento?.status === "fechado";
  const dif = contado !== "" && gaveta ? Math.round((Number(contado) - gaveta.saldo) * 100) / 100 : null;
  const recarregar = async () => { await Promise.all([qc.invalidateQueries({ queryKey: ["caixa-resumo"] }), qc.invalidateQueries({ queryKey: ["caixa-fechamentos"] })]); };

  const fechar = async () => {
    if (contado === "" || Number(contado) < 0) { toast.error("Informe quanto há em dinheiro na gaveta."); return; }
    if (dif && Math.abs(dif) > 0.009 && !window.confirm(`Diferença de ${moeda(dif)} entre o contado e o sistema. Fechar assim mesmo?`)) return;
    setSalvando(true);
    try {
      const { error } = await supabase.rpc("caixa_fechar", { p_data: data, p_contado: Number(contado), ...(obs.trim() ? { p_obs: obs.trim() } : {}) });
      if (error) throw new Error(error.message);
      toast.success("Caixa fechado. Lançamentos com esta data ficam bloqueados.");
      setContado(""); setObs(""); await recarregar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao fechar"); } finally { setSalvando(false); }
  };
  const reabrir = async () => {
    if (!motivo.trim()) { toast.error("Informe o motivo da reabertura."); return; }
    setSalvando(true);
    try {
      const { error } = await supabase.rpc("caixa_reabrir", { p_data: data, p_motivo: motivo.trim() });
      if (error) throw new Error(error.message);
      toast.success("Dia reaberto."); setMotivo(""); await recarregar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao reabrir"); } finally { setSalvando(false); }
  };

  return (
    <div className="max-w-4xl space-y-4">
      <PageHeader title="Fechamento de caixa" description="Confira o dia, conte a gaveta e feche. Dia fechado não aceita lançamentos."
        breadcrumbs={[{ label: "Financeiro" }, { label: "Fechamento de caixa" }]}
        action={<Input type="date" aria-label="Data do fechamento" className="w-44" value={data} max={new Date().toLocaleDateString("sv-SE")} onChange={(e) => e.target.value && setData(e.target.value)} data-testid="fc-data" />} />

      {resumo.isLoading ? <Loader2 className="size-5 animate-spin" /> : resumo.error ? <p className="text-sm text-destructive">{(resumo.error as Error).message}</p> : r && (
        <>
          <div className="grid gap-3 sm:grid-cols-3" data-testid="fc-contas">
            {r.contas.map((c) => (
              <Card key={c.conta}><CardContent className="space-y-1 p-3 text-sm">
                <p className="font-medium">{NOME_CONTA[c.conta] ?? c.conta}</p>
                <div className="flex justify-between text-xs text-muted-foreground"><span>Saldo anterior</span><span>{moeda(c.anterior)}</span></div>
                <div className="flex justify-between text-xs text-success"><span>Entradas</span><span>+ {moeda(c.entradas)}</span></div>
                <div className="flex justify-between text-xs text-danger"><span>Saídas</span><span>− {moeda(c.saidas)}</span></div>
                <div className="flex justify-between border-t pt-1 font-semibold"><span>Saldo do sistema</span><span data-testid={`fc-saldo-${c.conta}`}>{moeda(c.saldo)}</span></div>
              </CardContent></Card>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{r.lancamentos} lançamento(s) no dia.{Object.keys(r.categorias).length > 0 && " Por categoria: " + Object.entries(r.categorias).map(([k, v]) => `${k.startsWith("entrada") ? "+" : "−"} ${k.split(":")[1]} ${moeda(v)}`).join(" · ")}</p>

          {fechado ? (
            <Card className="border-success-strong/40" data-testid="fc-fechado">
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Lock className="size-4 text-success" /> Dia fechado</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>Gaveta: sistema {moeda(r.fechamento!.saldo_final)} · contado {moeda(r.fechamento!.saldo_fisico_informado)} ·{" "}
                  <b className={Math.abs(r.fechamento!.diferenca_caixa) > 0.009 ? "text-danger" : "text-success"}>diferença {moeda(r.fechamento!.diferenca_caixa)}</b></p>
                {r.fechamento!.data_fechado && <p className="text-xs text-muted-foreground">Fechado em {new Date(r.fechamento!.data_fechado).toLocaleString("pt-BR")}{r.fechamento!.observacoes ? ` · ${r.fechamento!.observacoes}` : ""}</p>}
                {gestao && (
                  <div className="flex flex-wrap items-end gap-2 border-t pt-3">
                    <div className="min-w-64 flex-1 space-y-1"><Label className="text-xs">Motivo da reabertura</Label><Input value={motivo} onChange={(e) => setMotivo(e.target.value)} data-testid="fc-motivo" /></div>
                    <Button variant="outline" onClick={() => void reabrir()} disabled={salvando} data-testid="fc-reabrir"><LockOpen className="mr-1 size-4" /> Reabrir o dia</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card data-testid="fc-fechar">
              <CardHeader className="pb-2"><CardTitle className="text-base">Fechar o dia {new Date(`${data}T12:00:00`).toLocaleDateString("pt-BR")}{r.fechamento?.status === "reaberto" && <Badge variant="outline" className="ml-2">reaberto: {r.fechamento.motivo_reabertura}</Badge>}</CardTitle></CardHeader>
              <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
                <div className="space-y-1"><Label>Dinheiro contado na gaveta *</Label><Input type="number" aria-label="Dinheiro contado na gaveta" min={0} step="0.01" value={contado} onChange={(e) => setContado(e.target.value)} data-testid="fc-contado" /></div>
                <div className="space-y-1"><Label>Sistema (gaveta)</Label><p className="h-9 py-2 font-semibold">{moeda(gaveta?.saldo)}</p></div>
                <div className="space-y-1"><Label>Diferença</Label><p className={`h-9 py-2 font-semibold ${dif == null ? "" : Math.abs(dif) > 0.009 ? "text-danger" : "text-success"}`} data-testid="fc-dif">{dif == null ? "—" : `${moeda(dif)}${dif > 0.009 ? " (sobra)" : dif < -0.009 ? " (falta)" : " (bateu)"}`}</p></div>
                <div className="space-y-1 sm:col-span-3"><Label>Observação</Label><Textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: troco de R$ 100 deixado na gaveta" /></div>
                <div className="sm:col-span-3 flex justify-end"><Button onClick={() => void fechar()} disabled={salvando} data-testid="fc-confirmar">{salvando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Lock className="mr-1 size-4" />} Fechar o caixa</Button></div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Últimos fechamentos</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm" data-testid="fc-historico">
            <thead className="border-b bg-muted/30 text-xs text-muted-foreground"><tr><th className="px-3 py-2 text-left">Dia</th><th className="px-3 py-2 text-left">Situação</th><th className="px-3 py-2 text-right">Sistema</th><th className="px-3 py-2 text-right">Contado</th><th className="px-3 py-2 text-right">Diferença</th></tr></thead>
            <tbody className="divide-y">
              {(historico.data ?? []).map((h) => (
                <tr key={h.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setData(h.data_fechamento)}>
                  <td className="px-3 py-2">{new Date(`${h.data_fechamento}T12:00:00`).toLocaleDateString("pt-BR")}</td>
                  <td className="px-3 py-2">{h.status === "fechado" ? "Fechado" : h.status === "reaberto" ? "Reaberto" : h.status}</td>
                  <td className="px-3 py-2 text-right">{moeda(h.saldo_final)}</td>
                  <td className="px-3 py-2 text-right">{moeda(h.saldo_fisico_informado)}</td>
                  <td className={`px-3 py-2 text-right ${Math.abs(Number(h.diferenca_caixa ?? 0)) > 0.009 ? "text-danger" : ""}`}>{moeda(h.diferenca_caixa)}</td>
                </tr>
              ))}
              {!historico.data?.length && <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">Nenhum fechamento ainda.</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
