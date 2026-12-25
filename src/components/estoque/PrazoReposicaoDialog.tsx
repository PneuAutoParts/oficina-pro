// FEAT-PECA-002 — prazo de reposição por MARCA (com padrão global da oficina).
// Parâmetro guardado para a v2 da sugestão de compra (consumo × prazo); a v1 ainda não usa.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Timer } from "lucide-react";
import { toast } from "sonner";
import { NumericInput } from "@/components/layout/NumericInput";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useGruposEMarcas } from "@/hooks/useTaxonomiaPecas";
import { useFilialAtual } from "@/hooks/useFilialAtual";
import { supabase } from "@/lib/supabase";

export function PrazoReposicaoDialog() {
  const qc = useQueryClient();
  const { config, update } = useConfigOficina();
  const { marcas } = useGruposEMarcas();
  const [padrao, setPadrao] = useState("");
  const [marca, setMarca] = useState("");
  const [dias, setDias] = useState("");
  useEffect(() => { setPadrao(config?.prazo_reposicao_dias_padrao != null ? String(config.prazo_reposicao_dias_padrao) : ""); }, [config?.prazo_reposicao_dias_padrao]);

  const filial = useFilialAtual(); // MT-001: prazo por marca é de cada empresa
  const lista = useQuery({
    queryKey: ["marca-prazo", filial], enabled: !!filial,
    queryFn: async () => {
      const { data, error } = await supabase.from("marca_prazo_reposicao").select("marca,prazo_dias").eq("filial_id", filial!).order("marca");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const salvarMarca = useMutation({
    mutationFn: async () => {
      const d = Number(dias);
      if (!marca.trim() || !(d >= 1 && d <= 365)) throw new Error("Informe a marca e um prazo entre 1 e 365 dias.");
      const { error } = await supabase.from("marca_prazo_reposicao")
        .upsert({ filial_id: filial, marca: marca.trim(), prazo_dias: d, updated_at: new Date().toISOString() } as never, { onConflict: "filial_id,marca" });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => { toast.success("Prazo da marca salvo."); setMarca(""); setDias(""); await qc.invalidateQueries({ queryKey: ["marca-prazo"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : String(e)),
  });
  const salvarPadrao = useMutation({
    mutationFn: async () => {
      const d = padrao === "" ? null : Number(padrao);
      if (d != null && !(d >= 1 && d <= 365)) throw new Error("Prazo padrão entre 1 e 365 dias.");
      await update({ prazo_reposicao_dias_padrao: d });
    },
    onSuccess: () => toast.success("Prazo padrão salvo."),
    onError: (e) => toast.error(e instanceof Error ? e.message : String(e)),
  });

  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline" size="sm"><Timer className="mr-1 size-4" /> Prazo de reposição</Button></DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader><DialogTitle>Prazo de reposição por marca</DialogTitle></DialogHeader>
        <p className="text-xs text-muted-foreground">Usado na futura sugestão por consumo (v2). Marca sem prazo próprio usa o padrão.</p>
        <div className="flex items-end gap-2">
          <div className="flex-1 space-y-1"><Label>Padrão da oficina (dias)</Label>
            <NumericInput min={1} max={365} value={padrao} placeholder="não definido" onChange={(e) => setPadrao(e.target.value)} /></div>
          <Button size="sm" onClick={() => salvarPadrao.mutate()} disabled={salvarPadrao.isPending}>Salvar</Button>
        </div>
        <div className="flex items-end gap-2">
          <div className="flex-1 space-y-1"><Label>Marca</Label>
            <Input list="prazo-marcas" value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Ex: FRONTIER" />
            <datalist id="prazo-marcas">{marcas.map((m) => <option key={m} value={m} />)}</datalist></div>
          <div className="w-24 space-y-1"><Label>Dias</Label>
            <NumericInput min={1} max={365} value={dias} onChange={(e) => setDias(e.target.value)} /></div>
          <Button size="sm" onClick={() => salvarMarca.mutate()} disabled={salvarMarca.isPending}>
            {salvarMarca.isPending ? <Loader2 className="size-4 animate-spin" /> : "Salvar"}
          </Button>
        </div>
        <ul className="divide-y divide-border rounded-lg border border-border text-sm">
          {(lista.data ?? []).map((l) => (
            <li key={l.marca} className="flex justify-between p-2">
              <button type="button" className="text-left hover:underline" onClick={() => { setMarca(l.marca); setDias(String(l.prazo_dias)); }}>{l.marca}</button>
              <span>{l.prazo_dias} dias</span>
            </li>
          ))}
          {!lista.data?.length && <li className="p-2 text-center text-xs text-muted-foreground">Nenhuma marca com prazo próprio.</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
