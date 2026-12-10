// FEAT-EST-003 — "Ajustar estoque" + "Histórico" (kardex) de uma peça.
// Ajuste só para gestão (o banco também recusa outros papéis). Estoque vazio (null) = "não informado":
// o primeiro ajuste vira 'carga_inicial' no kardex.
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { NumericInput } from "@/components/layout/NumericInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { MOTIVOS_AJUSTE, TIPO_MOVIMENTO_LABEL, useAjustarEstoque, useKardexPeca } from "@/hooks/useEstoque";
import { podeGerirEstoque } from "@/lib/permissoes";

export interface PecaEstoqueResumo {
  id: string;
  codigo: string | null;
  nome: string;
  quantidade_estoque: number | null;
  valor_custo?: number | null;
  data_ultima_venda?: string | null;
  data_ultima_compra?: string | null;
}

const fmtData = (d: string | null | undefined) => {
  if (!d) return "—";
  const s = d.length > 10 ? new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : d.split("-").reverse().join("/");
  return s;
};

const sinal = (n: number) => (n > 0 ? `+${n}` : String(n));

export function EstoquePecaDialog({
  peca,
  aba = "ajustar",
  onOpenChange,
}: {
  peca: PecaEstoqueResumo | null;
  aba?: "ajustar" | "historico";
  onOpenChange: (open: boolean) => void;
}) {
  const { role } = useAuth();
  const podeAjustar = podeGerirEstoque(role);
  const [tab, setTab] = useState<string>(aba);
  const [nova, setNova] = useState<string>("");
  const [motivo, setMotivo] = useState<string>("");
  const [detalhe, setDetalhe] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const kardex = useKardexPeca(peca?.id);
  const ajustar = useAjustarEstoque();

  useEffect(() => {
    setTab(podeAjustar ? aba : "historico");
    setNova("");
    setMotivo("");
    setDetalhe("");
  }, [peca?.id, aba, podeAjustar]);

  // saldo mais recente: o último movimento do kardex (atualiza logo após ajustar)
  const saldoAtual = kardex.data?.[0]?.quantidade_depois ?? peca?.quantidade_estoque ?? null;
  const naoInformado = saldoAtual == null;
  const novaNum = nova === "" ? null : Number(nova);
  const motivoFinal = [motivo, detalhe.trim()].filter(Boolean).join(" — ");
  const valido =
    novaNum != null && Number.isInteger(novaNum) && novaNum >= 0 && !!motivo &&
    (motivo !== "Outro" || detalhe.trim().length > 0) && (naoInformado || novaNum !== saldoAtual);

  return (
    <>
      <Dialog open={!!peca} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="pr-6 text-base leading-snug">{peca?.nome}</DialogTitle>
            <DialogDescription>
              Cód. {peca?.codigo ?? "—"} · Saldo:{" "}
              <strong className="text-foreground">{naoInformado ? "não informado" : saldoAtual}</strong>
              {" · "}Últ. venda {fmtData(peca?.data_ultima_venda)} · Últ. compra {fmtData(peca?.data_ultima_compra)}
            </DialogDescription>
          </DialogHeader>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="ajustar" disabled={!podeAjustar}>Ajustar estoque</TabsTrigger>
              <TabsTrigger value="historico">Histórico</TabsTrigger>
            </TabsList>

            <TabsContent value="ajustar" className="space-y-4 pt-2">
              {!podeAjustar ? (
                <p className="text-sm text-muted-foreground">Somente gestor ou administrador pode ajustar o estoque.</p>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label>Quantidade correta em estoque</Label>
                    <NumericInput
                      inputMode="numeric" min={0} step={1} value={nova} autoFocus
                      placeholder={naoInformado ? "Estoque não informado" : String(saldoAtual)}
                      onChange={(e) => setNova(e.target.value.replace(/^0+(?=\d)/, ""))}
                      className="h-12 text-lg"
                    />
                    {naoInformado && (
                      <p className="text-xs text-muted-foreground">Esta peça ainda não tem saldo informado; o ajuste grava o saldo inicial.</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Motivo *</Label>
                    <Select value={motivo} onValueChange={setMotivo}>
                      <SelectTrigger className="h-11"><SelectValue placeholder="Selecione o motivo" /></SelectTrigger>
                      <SelectContent>
                        {MOTIVOS_AJUSTE.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Textarea rows={2} value={detalhe} onChange={(e) => setDetalhe(e.target.value)}
                      placeholder={motivo === "Outro" ? "Descreva o motivo (obrigatório)" : "Detalhe (opcional)"} />
                  </div>
                  {novaNum != null && (
                    <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
                      {naoInformado ? "não informado" : saldoAtual} → <strong>{novaNum}</strong>
                      {!naoInformado && saldoAtual != null && <span className="text-muted-foreground"> ({sinal(novaNum - saldoAtual)})</span>}
                    </p>
                  )}
                  <Button className="h-11 w-full" disabled={!valido || ajustar.isPending} onClick={() => setConfirmar(true)}>
                    {ajustar.isPending && <Loader2 className="mr-2 size-4 animate-spin" />} Ajustar estoque
                  </Button>
                </>
              )}
            </TabsContent>

            <TabsContent value="historico" className="pt-2">
              {kardex.isLoading ? (
                <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
              ) : kardex.error ? (
                <p className="text-sm text-destructive">{(kardex.error as Error).message}</p>
              ) : !kardex.data?.length ? (
                <p className="py-6 text-center text-sm text-muted-foreground">Sem movimentações registradas.</p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {kardex.data.map((m) => (
                    <li key={m.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="text-[11px]">{TIPO_MOVIMENTO_LABEL[m.tipo] ?? m.tipo}</Badge>
                          <span className="text-xs text-muted-foreground">{fmtData(m.created_at)}</span>
                        </div>
                        {m.motivo && <p className="mt-1 text-xs text-muted-foreground">{m.motivo}</p>}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={m.quantidade_delta < 0 ? "font-semibold text-red-400" : "font-semibold text-emerald-400"}>
                          {sinal(Number(m.quantidade_delta))}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {m.quantidade_antes ?? "—"} → {Number(m.quantidade_depois)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmar}
        onOpenChange={setConfirmar}
        title="Confirmar ajuste de estoque"
        description={
          <span>
            {peca?.nome}: <strong>{naoInformado ? "não informado" : saldoAtual}</strong> → <strong>{novaNum}</strong>
            <br />Motivo: {motivoFinal}
          </span>
        }
        confirmLabel="Confirmar ajuste"
        onConfirm={() => {
          if (!peca || novaNum == null) return;
          ajustar.mutate(
            { pecaId: peca.id, novaQuantidade: novaNum, motivo: motivoFinal },
            { onSuccess: () => { setConfirmar(false); setNova(""); setMotivo(""); setDetalhe(""); setTab("historico"); } },
          );
        }}
      />
    </>
  );
}
