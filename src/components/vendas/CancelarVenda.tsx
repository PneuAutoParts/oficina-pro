// PDV-002 — cancelar uma venda balcão (venda_balcao_cancelar, migration 111): peças voltam ao estoque (opcional),
// o recebido sai do caixa como estorno, títulos e comissão são cancelados. Só a gestão; motivo obrigatório.
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";
import { supabase } from "@/lib/supabase";

export function CancelarVenda({ venda, onFechar, onCancelada }: {
  venda: { id: string; numero: string; total: number } | null; onFechar: () => void; onCancelada: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [devolver, setDevolver] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const cancelar = async () => {
    if (!venda) return;
    setSalvando(true);
    const { data, error } = await (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(
      "venda_balcao_cancelar", { p_os: venda.id, p_motivo: motivo.trim(), p_devolver_estoque: devolver });
    setSalvando(false);
    if (error) { toast.error(error.message); return; }
    const r = data as { estornado: number; pecas_devolvidas: number; custo_perda?: number };
    toast.success(`Venda ${venda.numero} cancelada.${r.estornado > 0 ? ` Estorno de ${formatCurrency(r.estornado)} lançado no caixa.` : ""}${r.pecas_devolvidas > 0 ? " Peças de volta ao estoque." : ""}${r.custo_perda ? ` Perda de ${formatCurrency(r.custo_perda)} registrada no DRE.` : ""}`);
    setMotivo(""); setDevolver(true); onCancelada();
  };
  return (
    <Dialog open={!!venda} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent data-testid="cancelar-venda">
        <DialogHeader>
          <DialogTitle>Cancelar a venda {venda?.numero}?</DialogTitle>
          <DialogDescription>
            Total {formatCurrency(venda?.total ?? 0)}. O que já foi recebido sai do caixa como estorno, os títulos e a comissão são cancelados.
            Se a NFC-e já foi autorizada, cancele a nota antes em Notas fiscais.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="space-y-1"><Label htmlFor="cv-motivo">Motivo</Label>
            <Textarea id="cv-motivo" rows={2} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: cliente devolveu, peça errada" /></div>
          <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={devolver} onChange={(e) => setDevolver(e.target.checked)} data-testid="cv-devolver" />
            Devolver as peças ao estoque</label>
          {!devolver && <p className="text-xs text-warning">As peças não voltam ao estoque (ex.: peça com defeito que vai para garantia): o custo delas fica como perda no DRE.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Manter a venda</Button>
          <Button variant="destructive" disabled={motivo.trim().length < 5 || salvando} onClick={() => void cancelar()} data-testid="cv-confirmar">
            {salvando && <Loader2 className="mr-1 size-4 animate-spin" />} Cancelar venda
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
