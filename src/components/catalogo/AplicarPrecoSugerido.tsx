// PRECO-002 — aplicar o preço sugerido pelo custo nos serviços escolhidos, com histórico e desfazer.
// O valor sugerido vem da regra única (lib/precoServico, para carro). O banco guarda o preço anterior
// (catalogo_precos_historico) e só volta o preço que ninguém mudou depois. OS e orçamentos gravados não mudam.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Undo2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { formatCurrency } from "@/lib/format";
import { diferencaPercentual, precoServico, type ConfigPreco } from "@/lib/precoServico";

export interface ServicoParaPreco { id: string; nome: string; codigo: string | null; tempo_padrao: number; complexidade: string | null; valor_venda: number | null; fatores_tipo: unknown }

const rpc = (fn: string, args: Record<string, unknown>) =>
  (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, args);

/** arredonda para cima no múltiplo escolhido (0 = centavos) */
const arredondar = (v: number, passo: number) => (passo > 0 ? Math.ceil(v / passo) * passo : Math.round(v * 100) / 100);

export function AplicarPrecoSugerido({ servicos, valorHora, cfg }: { servicos: ServicoParaPreco[]; valorHora: number; cfg: ConfigPreco | null }) {
  const qc = useQueryClient();
  const { perfil } = useAuth();
  const filialId = (perfil as { filial_id?: string | null } | null)?.filial_id ?? null; // desfazer só na filial atual
  const [aberto, setAberto] = useState(false);
  const [limite, setLimite] = useState("10");
  const [passo, setPasso] = useState("1");
  const [desmarcados, setDesmarcados] = useState<Set<string>>(new Set());

  const linhas = useMemo(() => servicos.map((s) => {
    const p = precoServico(s, "carro", valorHora, cfg);
    const d = p.fixo != null ? diferencaPercentual(p.fixo, p.sugerido) : null;
    return { s, atual: p.fixo, sugerido: p.sugerido, novo: arredondar(p.sugerido, Number(passo)), d };
  }).filter((l) => l.atual != null && l.d != null && l.d <= -Number(limite) && l.sugerido > 0)
    .sort((a, b) => (a.d ?? 0) - (b.d ?? 0)), [servicos, valorHora, cfg, limite, passo]);
  const escolhidas = linhas.filter((l) => !desmarcados.has(l.s.id));
  const ganho = escolhidas.reduce((t, l) => t + (l.novo - (l.atual ?? 0)), 0);

  const ultimo = useQuery({
    queryKey: ["catalogo_precos_ultimo_lote", filialId],
    enabled: !!filialId,
    queryFn: async () => {
      const { data } = await supabase.from("catalogo_precos_historico")
        .select("lote,criado_em").is("desfeito_em", null).gt("criado_em", new Date(Date.now() - 24 * 3600_000).toISOString())
        .eq("filial_id", filialId ?? "00000000-0000-0000-0000-000000000000").order("criado_em", { ascending: false }).limit(1);
      return ((data ?? []) as unknown as Array<{ lote: string; criado_em: string }>)[0] ?? null;
    },
  });

  const atualizar = () => { void qc.invalidateQueries({ queryKey: ["catalogo_servicos"] }); void qc.invalidateQueries({ queryKey: ["catalogo_precos_resumo"] }); void qc.invalidateQueries({ queryKey: ["catalogo_precos_ultimo_lote"] }); };

  const desfazer = useMutation({
    mutationFn: async (lote: string) => {
      const { data, error } = await rpc("desfazer_precos_sugeridos", { p_lote: lote });
      if (error) throw new Error(error.message);
      return data as { revertidos: number };
    },
    onSuccess: (r) => { toast.success(`${r.revertidos} preço(s) voltaram ao valor anterior.`); atualizar(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const aplicar = useMutation({
    mutationFn: async () => {
      const { data, error } = await rpc("aplicar_precos_sugeridos", { p_itens: escolhidas.map((l) => ({ id: l.s.id, valor: l.novo, anterior: l.atual ?? 0 })) });
      if (error) throw new Error(error.message);
      return data as { lote: string; alterados: number; pulados?: number };
    },
    onSuccess: (r) => {
      setAberto(false); atualizar();
      if (r.pulados) toast.warning(`${r.pulados} serviço(s) foram pulados porque o valor mudou enquanto a lista estava aberta.`);
      toast.success(`Preço sugerido aplicado em ${r.alterados} serviço(s).`, { duration: 15000, action: { label: "Desfazer", onClick: () => desfazer.mutate(r.lote) } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <Button size="sm" onClick={() => { setDesmarcados(new Set()); setAberto(true); }} data-testid="aplicar-sugerido">
        <Wand2 className="mr-2 size-4" /> Aplicar o preço sugerido
      </Button>
      {ultimo.data && (
        <Button size="sm" variant="ghost" disabled={desfazer.isPending} onClick={() => { if (window.confirm("Voltar os preços da última aplicação para o valor anterior?")) desfazer.mutate(ultimo.data!.lote); }} data-testid="desfazer-sugerido">
          <Undo2 className="mr-2 size-4" /> Desfazer a última aplicação ({new Date(ultimo.data.criado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })})
        </Button>
      )}

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Aplicar o preço sugerido pelo custo</DialogTitle>
            <DialogDescription>Serviços com preço fixo abaixo do sugerido (para carro). O preço antigo fica guardado e dá para desfazer. OS e orçamentos já feitos não mudam.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex items-center gap-2">Mostrar os que estão
              <Select value={limite} onValueChange={setLimite}>
                <SelectTrigger className="h-8 w-36" data-testid="sugerido-limite"><SelectValue /></SelectTrigger>
                <SelectContent>{["1", "10", "20", "30"].map((v) => <SelectItem key={v} value={v}>{v === "1" ? "qualquer valor" : `${v}% ou mais`} abaixo</SelectItem>)}</SelectContent>
              </Select>
            </label>
            <label className="flex items-center gap-2">Arredondar para cima
              <Select value={passo} onValueChange={setPasso}>
                <SelectTrigger className="h-8 w-32" data-testid="sugerido-arredondar"><SelectValue /></SelectTrigger>
                <SelectContent>{([["0", "não arredondar"], ["1", "R$ 1"], ["5", "R$ 5"], ["10", "R$ 10"]] as const).map(([v, t]) => <SelectItem key={v} value={v}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </label>
          </div>
          <div className="max-h-[50vh] overflow-y-auto rounded-md border" data-testid="sugerido-lista">
            {linhas.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">Nenhum serviço com preço fixo abaixo desse limite. Serviços sem tempo padrão não entram aqui: informe o tempo no serviço para o sistema calcular o sugerido.</p> : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted text-xs text-muted-foreground"><tr>
                  <th className="p-2 text-left"><Checkbox checked={desmarcados.size === 0} onCheckedChange={(c) => setDesmarcados(c ? new Set() : new Set(linhas.map((l) => l.s.id)))} aria-label="Marcar todos" /></th>
                  <th className="p-2 text-left">Serviço</th><th className="p-2 text-right">Cobra hoje</th><th className="p-2 text-right">Sugerido</th><th className="p-2 text-right">Novo preço</th></tr></thead>
                <tbody>{linhas.map((l) => (
                  <tr key={l.s.id} className="border-t">
                    <td className="p-2"><Checkbox checked={!desmarcados.has(l.s.id)} onCheckedChange={(c) => setDesmarcados((prev) => { const n = new Set(prev); if (c) n.delete(l.s.id); else n.add(l.s.id); return n; })} aria-label={`Aplicar em ${l.s.nome}`} /></td>
                    <td className="p-2">{l.s.nome}{l.s.codigo ? <span className="ml-1 font-mono text-xs text-muted-foreground">{l.s.codigo}</span> : null}</td>
                    <td className="p-2 text-right">{formatCurrency(l.atual ?? 0)} <span className="text-xs text-red-400">({Math.abs(l.d ?? 0)}% abaixo)</span></td>
                    <td className="p-2 text-right text-muted-foreground">{formatCurrency(l.sugerido)}</td>
                    <td className="p-2 text-right font-medium">{formatCurrency(l.novo)}</td>
                  </tr>))}
                </tbody>
              </table>)}
          </div>
          <DialogFooter className="items-center gap-2 sm:justify-between">
            <p className="text-xs text-muted-foreground">{escolhidas.length} serviço(s) · {ganho >= 0 ? "+" : ""}{formatCurrency(ganho)} somando uma vez cada serviço</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
              <Button disabled={escolhidas.length === 0 || aplicar.isPending} onClick={() => aplicar.mutate()} data-testid="sugerido-confirmar">
                {aplicar.isPending && <Loader2 className="mr-2 size-4 animate-spin" />} Aplicar em {escolhidas.length} serviço(s)
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
