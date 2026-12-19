// FEAT-OS-ENTRADA-001 — dados da entrada do veículo na OS (KM, previsão, urgência, relato do cliente).
// A entrada rápida abre a OS só com o essencial; aqui esses dados aparecem e podem ser completados depois.
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { NumericInput } from "@/components/layout/NumericInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase";

interface Props {
  os: { id: string; km_entrada?: number | null; data_prevista: string | null; prioridade?: string | null; observacoes: string | null; veiculo_id: string | null };
  podeEditar: boolean;
}

const paraInputLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function DadosEntradaOS({ os, podeEditar }: Props) {
  const qc = useQueryClient();
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [km, setKm] = useState("");
  const [previsao, setPrevisao] = useState("");
  const [urgente, setUrgente] = useState(false);
  const [relato, setRelato] = useState("");
  const reset = () => {
    setKm(os.km_entrada == null ? "" : String(os.km_entrada));
    setPrevisao(paraInputLocal(os.data_prevista));
    setUrgente(os.prioridade === "urgente");
    setRelato(os.observacoes ?? "");
  };
  useEffect(reset, [os.km_entrada, os.data_prevista, os.prioridade, os.observacoes]); // eslint-disable-line react-hooks/exhaustive-deps

  const salvar = async () => {
    const kmNum = km.trim() ? Number(km) : null;
    if (kmNum != null && (!Number.isInteger(kmNum) || kmNum < 0)) { toast.error("KM inválido."); return; }
    setSalvando(true);
    try {
      const { error } = await supabase.from("ordens_servico").update({
        km_entrada: kmNum, data_prevista: previsao ? new Date(previsao).toISOString() : null,
        prioridade: urgente ? "urgente" : "normal", observacoes: relato.trim() || null, updated_at: new Date().toISOString(),
      } as never).eq("id", os.id);
      if (error) throw new Error(error.message);
      if (kmNum != null && os.veiculo_id) {
        // mantém o KM do veículo atualizado (só aumenta)
        await supabase.from("veiculos").update({ quilometragem: kmNum } as never).eq("id", os.veiculo_id).lt("quilometragem", kmNum);
      }
      await qc.invalidateQueries({ queryKey: ["ordem", os.id] });
      toast.success("Dados da entrada salvos.");
      setEditando(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  };

  const vazio = os.km_entrada == null && !os.data_prevista && !os.observacoes && os.prioridade !== "urgente";

  return (
    <Card data-testid="dados-entrada">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">Dados da entrada</p>
          {podeEditar && !editando && (
            <Button size="sm" variant="ghost" onClick={() => { reset(); setEditando(true); }}>
              <Pencil className="mr-1 size-3.5" /> {vazio ? "Preencher" : "Editar"}
            </Button>
          )}
        </div>
        {editando ? (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs" htmlFor="os-km">KM de entrada</Label>
                <NumericInput id="os-km" step={1} min={0} value={km} onChange={(e) => setKm(e.target.value.replace(/\D/g, ""))} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs" htmlFor="os-previsao">Previsão de entrega</Label>
                <Input id="os-previsao" type="datetime-local" value={previsao} onChange={(e) => setPrevisao(e.target.value)} />
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-sm">
                <Checkbox checked={urgente} onCheckedChange={(v) => setUrgente(v === true)} /> Urgente
              </label>
            </div>
            <div className="space-y-1">
              <Label className="text-xs" htmlFor="os-relato">O que o cliente relatou / pediu</Label>
              <Textarea id="os-relato" rows={3} value={relato} onChange={(e) => setRelato(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditando(false)} disabled={salvando}>Cancelar</Button>
              <Button onClick={() => void salvar()} disabled={salvando}>{salvando && <Loader2 className="mr-1 size-4 animate-spin" />} Salvar</Button>
            </div>
          </div>
        ) : vazio ? (
          <p className="text-sm text-muted-foreground">Sem KM, previsão ou relato do cliente.</p>
        ) : (
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-muted-foreground">KM de entrada</dt><dd>{os.km_entrada == null ? "—" : `${os.km_entrada.toLocaleString("pt-BR")} km`}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Previsão de entrega</dt><dd>{os.data_prevista ? new Date(os.data_prevista).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Prioridade</dt><dd>{os.prioridade === "urgente" ? <Badge variant="destructive">Urgente</Badge> : "Normal"}</dd></div>
            {os.observacoes && (
              <div className="sm:col-span-3"><dt className="text-xs text-muted-foreground">O que o cliente relatou / pediu</dt><dd className="whitespace-pre-wrap">{os.observacoes}</dd></div>
            )}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
