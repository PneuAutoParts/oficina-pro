// AJUDA-002 — Plataforma › IA da ajuda: chave da Anthropic (cofre), ligar/desligar, modelo, plano mínimo, limites e uso.
// Só o administrador da plataforma (o banco confere em plataforma_ia_*; a chave passa pela função ajuda-ia).
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { ORDEM, nomePlano, type PlanoId } from "@/lib/planos";
import { chamarAjudaIA } from "@/components/ajuda/PerguntarIA";

// custo aproximado por 1.000 perguntas (≈3 mil tokens de entrada e 400 de saída cada), preços de 12/2026
const MODELOS = [
  { id: "claude-opus-5-6", nome: "Claude Opus 5.6 (mais capaz)", custo: "≈ US$ 20 por 1.000 perguntas" },
  { id: "claude-sonnet-5-6", nome: "Claude Sonnet 5.6 (equilíbrio)", custo: "≈ US$ 10 por 1.000 perguntas" },
  { id: "claude-haiku-5-5", nome: "Claude Haiku 5.5 (mais barato)", custo: "≈ US$ 0,50 por 1.000 perguntas" },
];
interface Cfg { ligada: boolean; modelo: string; plano_minimo: PlanoId; limite_dia_usuario: number; limite_mes_empresa: number; chave_em: string | null;
  uso_mes: { perguntas: number; erros: number; custo_usd: number }; ultimas: Array<{ quando: string; pergunta: string | null; status: string; oficina: string | null }> }
const rpc = (fn: string, a?: Record<string, unknown>) => (supabase.rpc as unknown as (f: string, x?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, a);

export function IAPlataforma() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["plataforma-ia"], queryFn: async () => { const { data, error } = await rpc("plataforma_ia_config"); if (error) throw new Error(error.message); return data as Cfg; } });
  const [f, setF] = useState<Omit<Cfg, "chave_em" | "uso_mes" | "ultimas"> | null>(null);
  const [chave, setChave] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  useEffect(() => { if (q.data && !f) setF({ ligada: q.data.ligada, modelo: q.data.modelo, plano_minimo: q.data.plano_minimo, limite_dia_usuario: q.data.limite_dia_usuario, limite_mes_empresa: q.data.limite_mes_empresa }); }, [q.data, f]);
  const atualizar = () => { void qc.invalidateQueries({ queryKey: ["plataforma-ia"] }); void qc.invalidateQueries({ queryKey: ["ajuda-ia-status"] }); };

  const salvarChave = async (remover = false) => {
    setOcupado(remover ? "remover" : "chave");
    const r = await chamarAjudaIA(remover ? { acao: "remover_chave" } : { acao: "salvar_chave", chave: chave.trim() });
    setOcupado(null);
    if (r.erro) { toast.error(r.erro); return; }
    toast.success(remover ? "Chave removida e IA desligada." : "Chave conferida com a Anthropic e guardada no cofre.");
    setChave(""); setF(null); atualizar();
  };
  const salvar = async () => {
    if (!f) return;
    setOcupado("salvar");
    const { error } = await rpc("plataforma_ia_salvar", { p_ligada: f.ligada, p_modelo: f.modelo, p_plano: f.plano_minimo, p_limite_dia: f.limite_dia_usuario, p_limite_mes: f.limite_mes_empresa });
    setOcupado(null);
    if (error) { toast.error(error.message); return; }
    toast.success(f.ligada ? "IA da ajuda ligada." : "Configuração salva (IA desligada)."); atualizar();
  };

  const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";
  return (
    <Card data-testid="pl-ia">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base"><Sparkles className="size-4" aria-hidden /> IA da ajuda (botão "Perguntar à IA")</CardTitle>
        <p className="text-xs text-muted-foreground">A IA responde só com base nos artigos da ajuda do sistema; nenhum dado das oficinas é enviado. Começa desligada: cole a chave da Anthropic, escolha o modelo e ligue.</p>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {q.isLoading || !f ? <Loader2 className="size-4 animate-spin" /> : (
          <>
            <div className="space-y-1">
              <Label htmlFor="ia-chave">Chave da API da Anthropic</Label>
              <p className="text-xs text-muted-foreground">{q.data?.chave_em ? `Chave guardada no cofre em ${new Date(q.data.chave_em).toLocaleString("pt-BR")}. Ela nunca é mostrada.` : "Nenhuma chave guardada. Crie em console.anthropic.com › API Keys."}</p>
              <div className="flex flex-wrap gap-2">
                <Input id="ia-chave" type="password" autoComplete="off" className="max-w-sm" placeholder="sk-ant-…" value={chave} onChange={(e) => setChave(e.target.value)} />
                <Button variant="outline" disabled={chave.trim().length < 20 || ocupado !== null} onClick={() => void salvarChave()} data-testid="pl-ia-chave">
                  {ocupado === "chave" ? <Loader2 className="mr-1 size-4 animate-spin" /> : <KeyRound className="mr-1 size-4" aria-hidden />} Conferir e guardar
                </Button>
                {q.data?.chave_em && <Button variant="ghost" disabled={ocupado !== null} onClick={() => void salvarChave(true)}>Remover chave</Button>}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="ia-modelo">Modelo</Label>
                <select id="ia-modelo" className={sel} value={f.modelo} onChange={(e) => setF({ ...f, modelo: e.target.value })}>
                  {MODELOS.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
                <p className="text-[11px] text-muted-foreground">{MODELOS.find((m) => m.id === f.modelo)?.custo}{f.modelo === "claude-opus-5-6" ? " · a Anthropic guarda as conversas por 30 dias" : ""}</p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="ia-plano">Liberada a partir do plano</Label>
                <select id="ia-plano" className={sel} value={f.plano_minimo} onChange={(e) => setF({ ...f, plano_minimo: e.target.value as PlanoId })}>
                  {ORDEM.map((p) => <option key={p} value={p}>{nomePlano(p)}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="ia-dia">Perguntas por pessoa por dia</Label>
                <Input id="ia-dia" type="number" min={1} max={500} value={f.limite_dia_usuario} onChange={(e) => setF({ ...f, limite_dia_usuario: Number(e.target.value) })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ia-mes">Perguntas por oficina por mês</Label>
                <Input id="ia-mes" type="number" min={1} max={100000} value={f.limite_mes_empresa} onChange={(e) => setF({ ...f, limite_mes_empresa: Number(e.target.value) })} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={f.ligada} disabled={!q.data?.chave_em} onChange={(e) => setF({ ...f, ligada: e.target.checked })} data-testid="pl-ia-ligada" /> IA ligada</label>
              <Button onClick={() => void salvar()} disabled={ocupado !== null} data-testid="pl-ia-salvar">{ocupado === "salvar" ? <Loader2 className="size-4 animate-spin" /> : "Salvar"}</Button>
              {!q.data?.chave_em && <span className="text-xs text-muted-foreground">Guarde a chave para poder ligar.</span>}
            </div>
            <div className="rounded-lg border border-border p-3 text-xs" data-testid="pl-ia-uso">
              <p className="font-medium">Uso neste mês</p>
              <p className="text-muted-foreground">{q.data?.uso_mes.perguntas ?? 0} perguntas respondidas · custo estimado US$ {Number(q.data?.uso_mes.custo_usd ?? 0).toFixed(2)}{(q.data?.uso_mes.erros ?? 0) > 0 ? ` · ${q.data?.uso_mes.erros} com erro` : ""}</p>
              {(q.data?.ultimas.length ?? 0) > 0 && (
                <details className="pt-1">
                  <summary className="cursor-pointer text-muted-foreground">Últimas perguntas (ajudam a melhorar a ajuda)</summary>
                  <ul className="space-y-1 pt-1">{q.data!.ultimas.map((u, i) => <li key={i}>{new Date(u.quando).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {u.oficina ?? "—"} · {u.status}: {u.pergunta ?? "—"}</li>)}</ul>
                </details>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
