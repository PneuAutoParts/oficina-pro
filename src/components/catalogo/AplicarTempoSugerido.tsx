// TEMPO-001 — aplicar o tempo sugerido (pelo preço cobrado ou aprendido nas OS) nos serviços escolhidos,
// com histórico e desfazer (catalogo_tempos_historico). OS e orçamentos gravados não mudam.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Loader2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import type { ConfigPreco } from "@/lib/precoServico";
import { ORIGEM_TEMPO, tempoSugerido, type MapaEstat } from "@/lib/tempoServico";

export interface ServicoParaTempo { id: string; nome: string; codigo: string | null; tempo_padrao: number; complexidade: string | null; tempo_origem?: string | null }

const rpc = (fn: string, args: Record<string, unknown>) =>
  (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, args);
const horas = (h: number) => `${h.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} h`;

export function AplicarTempoSugerido({ servicos, estat, valorHora, cfg }: { servicos: ServicoParaTempo[]; estat: MapaEstat | undefined; valorHora: number; cfg: ConfigPreco | null }) {
  const qc = useQueryClient();
  const { perfil } = useAuth();
  const filialId = (perfil as { filial_id?: string | null } | null)?.filial_id ?? null; // desfazer só na filial atual
  const [aberto, setAberto] = useState(false);
  const [quais, setQuais] = useState<"sem_tempo" | "melhorar" | "todos">("sem_tempo");
  const [desmarcados, setDesmarcados] = useState<Set<string>>(new Set());

  const linhas = useMemo(() => servicos.map((s) => ({ s, sug: tempoSugerido(s, estat, valorHora, cfg) }))
    .filter(({ s, sug }) => {
      if (!sug) return false;
      const tem = Number(s.tempo_padrao) > 0;
      if (tem && Math.abs(Number(s.tempo_padrao) - sug.horas) < 0.01) return false;
      if (quais === "sem_tempo") return !tem;
      if (quais === "melhorar") return !tem || (s.tempo_origem !== "informado" && sug.origem === "real"); // sem origem (antigo) ou estimado → aprendido
      return true;
    })
    .sort((a, b) => (b.sug?.base ?? 0) - (a.sug?.base ?? 0)), [servicos, estat, valorHora, cfg, quais]);
  const escolhidas = linhas.filter((l) => !desmarcados.has(l.s.id));
  const totalSugeriveis = useMemo(() => servicos.filter((s) => !(Number(s.tempo_padrao) > 0) && tempoSugerido(s, estat, valorHora, cfg)).length, [servicos, estat, valorHora, cfg]);

  const ultimo = useQuery({
    queryKey: ["catalogo_tempos_ultimo_lote", filialId],
    enabled: !!filialId,
    queryFn: async () => {
      const { data } = await supabase.from("catalogo_tempos_historico")
        .select("lote,criado_em").is("desfeito_em", null).gt("criado_em", new Date(Date.now() - 24 * 3600_000).toISOString())
        .eq("filial_id", filialId ?? "00000000-0000-0000-0000-000000000000").order("criado_em", { ascending: false }).limit(1);
      return ((data ?? []) as unknown as Array<{ lote: string; criado_em: string }>)[0] ?? null;
    },
  });
  const atualizar = () => { for (const k of ["catalogo_servicos", "catalogo_precos_resumo", "catalogo_tempos_ultimo_lote"]) void qc.invalidateQueries({ queryKey: [k] }); };

  const desfazer = useMutation({
    mutationFn: async (lote: string) => {
      const { data, error } = await rpc("desfazer_tempos_sugeridos", { p_lote: lote });
      if (error) throw new Error(error.message);
      return data as { revertidos: number };
    },
    onSuccess: (r) => { toast.success(`${r.revertidos} tempo(s) voltaram ao valor anterior.`); atualizar(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const aplicar = useMutation({
    mutationFn: async () => {
      const { data, error } = await rpc("aplicar_tempos_sugeridos", { p_itens: escolhidas.map((l) => ({ id: l.s.id, tempo: l.sug!.horas, origem: l.sug!.origem, anterior: Number(l.s.tempo_padrao) || 0 })) });
      if (error) throw new Error(error.message);
      return data as { lote: string; alterados: number; pulados?: number };
    },
    onSuccess: (r) => {
      setAberto(false); atualizar();
      if (r.pulados) toast.warning(`${r.pulados} serviço(s) foram pulados porque o valor mudou enquanto a lista estava aberta.`);
      toast.success(`Tempo sugerido aplicado em ${r.alterados} serviço(s).`, { duration: 15000, action: { label: "Desfazer", onClick: () => desfazer.mutate(r.lote) } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => { setDesmarcados(new Set()); setAberto(true); }} data-testid="aplicar-tempo">
        <Clock className="mr-2 size-4" /> Aplicar o tempo sugerido{totalSugeriveis ? ` (${totalSugeriveis})` : ""}
      </Button>
      {ultimo.data && (
        <Button size="sm" variant="ghost" disabled={desfazer.isPending} onClick={() => { if (window.confirm("Voltar os tempos da última aplicação para o valor anterior?")) desfazer.mutate(ultimo.data!.lote); }} data-testid="desfazer-tempo">
          <Undo2 className="mr-2 size-4" /> Desfazer tempos ({new Date(ultimo.data.criado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })})
        </Button>
      )}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Aplicar o tempo sugerido</DialogTitle>
            <DialogDescription>
              O tempo vem do que a oficina já fez: <b>aprendido nas OS</b> (cronômetro ou tempo informado ao concluir, com 5 ou mais execuções) ou
              <b> estimado pelo preço</b> mais cobrado ÷ valor da hora (com 3 ou mais execuções). Base carro, arredondado em 15 min. Dá para desfazer.
            </DialogDescription>
          </DialogHeader>
          <label className="flex items-center gap-2 text-sm">Mostrar
            <Select value={quais} onValueChange={(v) => setQuais(v as typeof quais)}>
              <SelectTrigger className="h-8 w-80" data-testid="tempo-quais"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="sem_tempo">só os serviços sem tempo</SelectItem>
                <SelectItem value="melhorar">sem tempo + estimados que já têm tempo real</SelectItem>
                <SelectItem value="todos">todos com sugestão diferente (inclui os informados)</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <div className="max-h-[50vh] overflow-y-auto rounded-md border" data-testid="tempo-lista">
            {linhas.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">Nenhum serviço com tempo sugerido nessa seleção. Serviços feitos menos de 3 vezes ainda não têm base para sugerir.</p> : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted text-xs text-muted-foreground"><tr>
                  <th className="p-2 text-left"><Checkbox checked={desmarcados.size === 0} onCheckedChange={(c) => setDesmarcados(c ? new Set() : new Set(linhas.map((l) => l.s.id)))} aria-label="Marcar todos" /></th>
                  <th className="p-2 text-left">Serviço</th><th className="p-2 text-right">Tempo hoje</th><th className="p-2 text-right">Sugerido</th><th className="p-2 text-left">De onde vem</th></tr></thead>
                <tbody>{linhas.map((l) => (
                  <tr key={l.s.id} className="border-t">
                    <td className="p-2"><Checkbox checked={!desmarcados.has(l.s.id)} onCheckedChange={(c) => setDesmarcados((prev) => { const n = new Set(prev); if (c) n.delete(l.s.id); else n.add(l.s.id); return n; })} aria-label={`Aplicar em ${l.s.nome}`} /></td>
                    <td className="p-2">{l.s.nome}{l.s.codigo ? <span className="ml-1 font-mono text-xs text-muted-foreground">{l.s.codigo}</span> : null}</td>
                    <td className="p-2 text-right text-muted-foreground">{Number(l.s.tempo_padrao) > 0 ? <>{horas(Number(l.s.tempo_padrao))}{l.s.tempo_origem ? <span className="block text-[10px]">{ORIGEM_TEMPO[l.s.tempo_origem]}</span> : null}</> : "—"}</td>
                    <td className="p-2 text-right font-medium">{horas(l.sug!.horas)}</td>
                    <td className={`p-2 text-xs ${l.sug!.origem === "real" ? "text-emerald-400" : "text-amber-400"}`}>{l.sug!.detalhe}</td>
                  </tr>))}
                </tbody>
              </table>)}
          </div>
          <DialogFooter className="items-center gap-2 sm:justify-between">
            <p className="text-xs text-muted-foreground">{escolhidas.length} serviço(s). Confira os principais: o estimado pelo preço é um ponto de partida.</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
              <Button disabled={escolhidas.length === 0 || aplicar.isPending} onClick={() => aplicar.mutate()} data-testid="tempo-confirmar">
                {aplicar.isPending && <Loader2 className="mr-2 size-4 animate-spin" />} Aplicar em {escolhidas.length} serviço(s)
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
