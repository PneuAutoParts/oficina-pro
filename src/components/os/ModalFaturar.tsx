// F5 — faturar a OS: forma de pagamento, parcelas e "recebido agora" (os_faturar, migration 069).
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { configPadrao, ParcelasEditor, type ConfigParcelas, type Parcela } from "@/components/financeiro/ParcelasEditor";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase";

export function ModalFaturar({ os, onClose, onFaturada }: {
  os: { id: string; numero: string; total_geral: number; clientes?: { nome: string } | null };
  onClose: () => void; onFaturada: () => void;
}) {
  const total = Number(os.total_geral ?? 0);
  const [config, setConfig] = useState<ConfigParcelas>(configPadrao());
  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  const [obs, setObs] = useState("");
  const [salvando, setSalvando] = useState(false);
  const soma = Math.round(parcelas.reduce((s, p) => s + p.valor, 0) * 100) / 100;
  const ok = total <= 0 || (parcelas.length > 0 && Math.abs(soma - total) < 0.01 && parcelas.every((p) => p.valor > 0 && p.vencimento));

  const faturar = async () => {
    setSalvando(true);
    try {
      const { data, error } = await supabase.rpc("os_faturar", {
        p_os: os.id,
        p_parcelas: (total > 0 ? parcelas : []).map((p) => ({ vencimento: p.vencimento, valor: p.valor, forma: p.forma, recebido: p.recebido })) as never,
        ...(obs.trim() ? { p_obs: obs.trim() } : {}),
      });
      if (error) throw new Error(error.message);
      const r = data as { titulos: number; recebidos: number } | null;
      toast.success(`OS faturada: ${r?.titulos ?? 0} título(s) em Contas a Receber${r?.recebidos ? `, ${r.recebidos} já recebido(s)` : ""}.`);
      onFaturada();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao faturar");
    } finally { setSalvando(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !salvando && onClose()}>
      <DialogContent className="max-w-2xl" data-testid="modal-faturar">
        <DialogHeader>
          <DialogTitle>Faturar {os.numero}</DialogTitle>
          <DialogDescription>{os.clientes?.nome ?? ""} · total {total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</DialogDescription>
        </DialogHeader>
        {total > 0 ? (
          <ParcelasEditor total={total} config={config} onConfig={setConfig} parcelas={parcelas} onParcelas={setParcelas} />
        ) : <p className="text-sm text-muted-foreground">OS sem valor: será faturada sem título a receber.</p>}
        <Textarea rows={2} placeholder="Observação (opcional)" value={obs} onChange={(e) => setObs(e.target.value)} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={salvando}>Cancelar</Button>
          <Button onClick={() => void faturar()} disabled={!ok || salvando} data-testid="faturar-confirmar">{salvando && <Loader2 className="mr-1 size-4 animate-spin" />} Faturar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
