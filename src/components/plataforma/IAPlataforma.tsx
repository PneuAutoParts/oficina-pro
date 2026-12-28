// AJUDA-002/003 — Plataforma › IA da ajuda: provedores (Anthropic, OpenAI, Google) com chave no cofre, provedor principal
// e de reserva, modelo, preço, plano mínimo, limites e uso. Só o administrador da plataforma (o banco confere em
// plataforma_ia_*; as chaves passam pela função ajuda-ia, que confere com o provedor antes de guardar).
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, KeyRound, Loader2, Sparkles, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { ORDEM, nomePlano, type PlanoId } from "@/lib/planos";
import { chamarAjudaIA } from "@/components/ajuda/PerguntarIA";

type Provedor = "anthropic" | "openai" | "google";
const PROVEDORES: Array<{ id: Provedor; nome: string; onde: string; placeholder: string; exemplo: string; privacidade: string }> = [
  { id: "anthropic", nome: "Anthropic (Claude)", onde: "console.anthropic.com › API Keys", placeholder: "sk-ant-…", exemplo: "claude-opus-5-6",
    privacidade: "Pela API, a Anthropic não usa os dados para treinar modelos. No Opus 5.6, as conversas ficam guardadas por 30 dias." },
  { id: "openai", nome: "OpenAI (ChatGPT)", onde: "platform.openai.com › API keys", placeholder: "sk-…", exemplo: "nome do modelo no painel da OpenAI",
    privacidade: "Pela API, a OpenAI não usa os dados para treinar modelos, a não ser que a conta autorize." },
  { id: "google", nome: "Google (Gemini)", onde: "aistudio.google.com › Get API key", placeholder: "AIza…", exemplo: "nome do modelo no Google AI Studio",
    privacidade: "Use uma chave de projeto com faturamento ativo: no nível gratuito, o Google pode usar o conteúdo para melhorar os produtos." },
];
// Anthropic: modelos e preços conhecidos (12/2026). Nos outros, o administrador escreve o modelo e o preço.
const MODELOS_ANTHROPIC = [
  { id: "claude-opus-5-6", nome: "Claude Opus 5.6 (mais capaz)", custo: "≈ US$ 20 por 1.000 perguntas" },
  { id: "claude-sonnet-5-6", nome: "Claude Sonnet 5.6 (equilíbrio)", custo: "≈ US$ 10 por 1.000 perguntas" },
  { id: "claude-haiku-5-5", nome: "Claude Haiku 5.5 (mais barato)", custo: "≈ US$ 0,50 por 1.000 perguntas" },
];
const nomeProv = (p: string | null | undefined) => PROVEDORES.find((x) => x.id === p)?.nome ?? p ?? "—";
const custoMil = (e: string, s: string) => { const a = Number(e.replace(",", ".")), b = Number(s.replace(",", ".")); return a >= 0 && b >= 0 && (a || b) ? `≈ US$ ${((3000 * a + 400 * b) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} por 1.000 perguntas` : null; };

interface Cfg {
  ligada: boolean; provedor: Provedor; modelo: string; preco_entrada: number | null; preco_saida: number | null;
  reserva_provedor: Provedor | null; reserva_modelo: string | null; reserva_preco_entrada: number | null; reserva_preco_saida: number | null;
  chaves: Partial<Record<Provedor, string>>; plano_minimo: PlanoId; limite_dia_usuario: number; limite_mes_empresa: number;
  uso_mes: { perguntas: number; erros: number; custo_usd: number; por_provedor?: Record<string, number> };
  ultimas: Array<{ quando: string; pergunta: string | null; status: string; oficina: string | null; provedor: string | null; modelo: string | null }>;
}
interface Form { ligada: boolean; provedor: Provedor; modelo: string; pe: string; ps: string; reserva: Provedor | ""; rmodelo: string; rpe: string; rps: string; plano: PlanoId; dia: number; mes: number }
const rpc = (fn: string, a?: Record<string, unknown>) => (supabase.rpc as unknown as (f: string, x?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, a);
const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

function CampoModelo({ id, provedor, modelo, pe, ps, onModelo, onPe, onPs }: { id: string; provedor: Provedor; modelo: string; pe: string; ps: string; onModelo: (v: string) => void; onPe: (v: string) => void; onPs: (v: string) => void }) {
  if (provedor === "anthropic") {
    const m = MODELOS_ANTHROPIC.find((x) => x.id === modelo);
    return (
      <div className="space-y-1">
        <Label htmlFor={id}>Modelo</Label>
        <select id={id} className={sel} value={m ? modelo : ""} onChange={(e) => onModelo(e.target.value)}>
          {!m && <option value="">Escolha o modelo</option>}
          {MODELOS_ANTHROPIC.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
        <p className="text-[11px] text-muted-foreground">{m?.custo}</p>
      </div>
    );
  }
  const c = custoMil(pe, ps);
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>Modelo (como aparece no painel do provedor)</Label>
      <Input id={id} value={modelo} onChange={(e) => onModelo(e.target.value.trim())} placeholder={PROVEDORES.find((x) => x.id === provedor)?.exemplo} autoComplete="off" />
      <div className="grid grid-cols-2 gap-2">
        <div><Label htmlFor={`${id}-pe`} className="text-[11px]">US$ por milhão (entrada)</Label><Input id={`${id}-pe`} inputMode="decimal" value={pe} onChange={(e) => onPe(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0,00" /></div>
        <div><Label htmlFor={`${id}-ps`} className="text-[11px]">US$ por milhão (saída)</Label><Input id={`${id}-ps`} inputMode="decimal" value={ps} onChange={(e) => onPs(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0,00" /></div>
      </div>
      <p className="text-[11px] text-muted-foreground">{c ?? "Informe o preço da página de preços do provedor para estimar o custo (opcional)."}</p>
    </div>
  );
}

export function IAPlataforma() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["plataforma-ia"], queryFn: async () => { const { data, error } = await rpc("plataforma_ia_config"); if (error) throw new Error(error.message); return data as Cfg; } });
  const [f, setF] = useState<Form | null>(null);
  const [chave, setChave] = useState<Record<Provedor, string>>({ anthropic: "", openai: "", google: "" });
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [teste, setTeste] = useState<Record<string, { ok: boolean; texto: string }>>({});
  useEffect(() => {
    const d = q.data; if (!d || f) return;
    const s = (v: number | null) => (v == null ? "" : String(v).replace(".", ","));
    setF({ ligada: d.ligada, provedor: d.provedor ?? "anthropic", modelo: d.modelo, pe: s(d.preco_entrada), ps: s(d.preco_saida), reserva: d.reserva_provedor ?? "", rmodelo: d.reserva_modelo ?? "",
      rpe: s(d.reserva_preco_entrada), rps: s(d.reserva_preco_saida), plano: d.plano_minimo, dia: d.limite_dia_usuario, mes: d.limite_mes_empresa });
  }, [q.data, f]);
  const atualizar = () => { setF(null); void qc.invalidateQueries({ queryKey: ["plataforma-ia"] }); void qc.invalidateQueries({ queryKey: ["ajuda-ia-status"] }); };
  const temChave = (p: Provedor | "") => !!(p && q.data?.chaves?.[p]);

  const salvarChave = async (p: Provedor, remover = false) => {
    setOcupado(`chave-${p}`);
    const r = await chamarAjudaIA(remover ? { acao: "remover_chave", provedor: p } : { acao: "salvar_chave", provedor: p, chave: chave[p].trim() });
    setOcupado(null);
    if (r.erro) { toast.error(r.erro); return; }
    toast.success(remover ? `Chave da ${nomeProv(p)} removida.` : `Chave conferida com a ${nomeProv(p)} e guardada no cofre.`);
    setChave((c) => ({ ...c, [p]: "" })); atualizar();
  };
  const testar = async (p: Provedor, modelo: string, onde: string) => {
    setOcupado(`teste-${onde}`);
    const r = await chamarAjudaIA({ acao: "testar", provedor: p, modelo }) as { ok?: boolean; erro?: string; resposta?: string; ms?: number };
    setOcupado(null);
    setTeste((t) => ({ ...t, [onde]: r.ok ? { ok: true, texto: `Respondeu em ${((r.ms ?? 0) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s.` } : { ok: false, texto: r.erro ?? "Não respondeu." } }));
  };
  const salvar = async () => {
    if (!f) return;
    setOcupado("salvar");
    const { error } = await rpc("plataforma_ia_salvar", { p_ligada: f.ligada, p_modelo: f.modelo, p_plano: f.plano, p_limite_dia: f.dia, p_limite_mes: f.mes,
      p_provedor: f.provedor, p_preco_entrada: f.provedor === "anthropic" ? null : num(f.pe), p_preco_saida: f.provedor === "anthropic" ? null : num(f.ps),
      p_reserva_provedor: f.reserva, p_reserva_modelo: f.reserva ? f.rmodelo : null,
      p_reserva_preco_entrada: f.reserva && f.reserva !== "anthropic" ? num(f.rpe) : null, p_reserva_preco_saida: f.reserva && f.reserva !== "anthropic" ? num(f.rps) : null });
    setOcupado(null);
    if (error) { toast.error(error.message); return; }
    toast.success(f.ligada ? "IA da ajuda ligada." : "Configuração salva (IA desligada)."); atualizar();
  };

  return (
    <Card data-testid="pl-ia">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base"><Sparkles className="size-4" aria-hidden /> IA da ajuda (botão "Perguntar à IA")</CardTitle>
        <p className="text-xs text-muted-foreground">A IA responde só com base nos artigos da ajuda do sistema; nenhum dado das oficinas é enviado. Guarde a chave de um ou mais provedores, escolha qual responde e, se quiser, uma reserva para quando ele falhar.</p>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {q.isLoading || !f ? <Loader2 className="size-4 animate-spin" /> : (
          <>
            {/* chaves */}
            <div className="space-y-2">
              <p className="font-medium">Chaves dos provedores</p>
              <div className="grid gap-3 lg:grid-cols-3">
                {PROVEDORES.map((p) => (
                  <div key={p.id} className="space-y-1.5 rounded-lg border p-3" data-testid={`pl-ia-prov-${p.id}`}>
                    <p className="flex items-center gap-1.5 font-medium">{temChave(p.id) ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : <KeyRound className="size-4 text-muted-foreground" aria-hidden />} {p.nome}</p>
                    <p className="text-[11px] text-muted-foreground">{temChave(p.id) ? `Chave guardada em ${new Date(String(q.data?.chaves?.[p.id])).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}. Ela nunca é mostrada.` : `Crie em ${p.onde}.`}</p>
                    <Label htmlFor={`ia-chave-${p.id}`} className="sr-only">Chave da {p.nome}</Label>
                    <Input id={`ia-chave-${p.id}`} type="password" autoComplete="off" placeholder={p.placeholder} value={chave[p.id]} onChange={(e) => setChave((c) => ({ ...c, [p.id]: e.target.value }))} />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" disabled={chave[p.id].trim().length < 20 || ocupado !== null} onClick={() => void salvarChave(p.id)} data-testid={`pl-ia-chave-${p.id}`}>
                        {ocupado === `chave-${p.id}` && <Loader2 className="mr-1 size-3.5 animate-spin" />} Conferir e guardar</Button>
                      {temChave(p.id) && <Button size="sm" variant="ghost" disabled={ocupado !== null} onClick={() => void salvarChave(p.id, true)}>Remover</Button>}
                    </div>
                    <p className="text-[11px] text-muted-foreground">{p.privacidade}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* principal e reserva */}
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="space-y-2 rounded-lg border p-3">
                <p className="font-medium">Quem responde</p>
                <div className="space-y-1"><Label htmlFor="ia-provedor">Provedor principal</Label>
                  <select id="ia-provedor" className={sel} value={f.provedor} onChange={(e) => { const p = e.target.value as Provedor; setF({ ...f, provedor: p, modelo: p === "anthropic" ? "claude-opus-5-6" : "", pe: "", ps: "", reserva: f.reserva === p ? "" : f.reserva }); }}>
                    {PROVEDORES.map((p) => <option key={p.id} value={p.id}>{p.nome}{temChave(p.id) ? "" : " (sem chave)"}</option>)}
                  </select></div>
                <CampoModelo id="ia-modelo" provedor={f.provedor} modelo={f.modelo} pe={f.pe} ps={f.ps} onModelo={(v) => setF({ ...f, modelo: v })} onPe={(v) => setF({ ...f, pe: v })} onPs={(v) => setF({ ...f, ps: v })} />
                <TestarBotao ativo={temChave(f.provedor) && f.modelo.length > 1} ocupado={ocupado === "teste-p"} resultado={teste["p"]} onTestar={() => void testar(f.provedor, f.modelo, "p")} />
              </div>
              <div className="space-y-2 rounded-lg border p-3">
                <p className="font-medium">Reserva (opcional)</p>
                <div className="space-y-1"><Label htmlFor="ia-reserva">Se o principal falhar, responde</Label>
                  <select id="ia-reserva" className={sel} value={f.reserva} onChange={(e) => { const p = e.target.value as Provedor | ""; setF({ ...f, reserva: p, rmodelo: p === "anthropic" ? "claude-sonnet-5-6" : "", rpe: "", rps: "" }); }} data-testid="pl-ia-reserva">
                    <option value="">Sem reserva</option>
                    {PROVEDORES.filter((p) => p.id !== f.provedor).map((p) => <option key={p.id} value={p.id} disabled={!temChave(p.id)}>{p.nome}{temChave(p.id) ? "" : " (guarde a chave antes)"}</option>)}
                  </select></div>
                {f.reserva && <>
                  <CampoModelo id="ia-rmodelo" provedor={f.reserva} modelo={f.rmodelo} pe={f.rpe} ps={f.rps} onModelo={(v) => setF({ ...f, rmodelo: v })} onPe={(v) => setF({ ...f, rpe: v })} onPs={(v) => setF({ ...f, rps: v })} />
                  <TestarBotao ativo={temChave(f.reserva) && f.rmodelo.length > 1} ocupado={ocupado === "teste-r"} resultado={teste["r"]} onTestar={() => void testar(f.reserva as Provedor, f.rmodelo, "r")} />
                </>}
                {!f.reserva && <p className="text-[11px] text-muted-foreground">Com uma reserva, se o provedor principal cair, ficar sem crédito ou recusar a chave, a pergunta é respondida pelo outro, sem a oficina perceber.</p>}
              </div>
            </div>

            {/* plano e limites */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1"><Label htmlFor="ia-plano">Liberada a partir do plano</Label>
                <select id="ia-plano" className={sel} value={f.plano} onChange={(e) => setF({ ...f, plano: e.target.value as PlanoId })}>{ORDEM.map((p) => <option key={p} value={p}>{nomePlano(p)}</option>)}</select></div>
              <div className="space-y-1"><Label htmlFor="ia-dia">Perguntas por pessoa por dia</Label><Input id="ia-dia" type="number" min={1} max={500} value={f.dia} onChange={(e) => setF({ ...f, dia: Number(e.target.value) })} /></div>
              <div className="space-y-1"><Label htmlFor="ia-mes">Perguntas por oficina por mês</Label><Input id="ia-mes" type="number" min={1} max={100000} value={f.mes} onChange={(e) => setF({ ...f, mes: Number(e.target.value) })} /></div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={f.ligada} disabled={!temChave(f.provedor)} onChange={(e) => setF({ ...f, ligada: e.target.checked })} data-testid="pl-ia-ligada" /> IA ligada</label>
              <Button onClick={() => void salvar()} disabled={ocupado !== null || f.modelo.length < 2 || (!!f.reserva && f.rmodelo.length < 2)} data-testid="pl-ia-salvar">{ocupado === "salvar" ? <Loader2 className="size-4 animate-spin" /> : "Salvar"}</Button>
              {!temChave(f.provedor) && <span className="text-xs text-muted-foreground">Guarde a chave do provedor principal para poder ligar.</span>}
            </div>

            <div className="rounded-lg border border-border p-3 text-xs" data-testid="pl-ia-uso">
              <p className="font-medium">Uso neste mês</p>
              <p className="text-muted-foreground">{q.data?.uso_mes.perguntas ?? 0} perguntas respondidas · custo estimado US$ {Number(q.data?.uso_mes.custo_usd ?? 0).toFixed(2)}{(q.data?.uso_mes.erros ?? 0) > 0 ? ` · ${q.data?.uso_mes.erros} com erro` : ""}
                {Object.entries(q.data?.uso_mes.por_provedor ?? {}).map(([p, n]) => ` · ${nomeProv(p)}: ${n}`).join("")}</p>
              {(q.data?.ultimas.length ?? 0) > 0 && (
                <details className="pt-1">
                  <summary className="cursor-pointer text-muted-foreground">Últimas perguntas (ajudam a melhorar a ajuda)</summary>
                  <ul className="space-y-1 pt-1">{q.data!.ultimas.map((u, i) => <li key={i}>{new Date(u.quando).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {u.oficina ?? "—"} · {u.provedor ? nomeProv(u.provedor) : ""} · {u.status}: {u.pergunta ?? "—"}</li>)}</ul>
                </details>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function TestarBotao({ ativo, ocupado, resultado, onTestar }: { ativo: boolean; ocupado: boolean; resultado?: { ok: boolean; texto: string } | undefined; onTestar: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" disabled={!ativo || ocupado} onClick={onTestar} data-testid="pl-ia-testar">{ocupado && <Loader2 className="mr-1 size-3.5 animate-spin" />} Testar</Button>
      {resultado && <span className={`flex items-center gap-1 text-xs ${resultado.ok ? "text-success" : "text-danger"}`}>{resultado.ok ? <CheckCircle2 className="size-3.5" aria-hidden /> : <XCircle className="size-3.5" aria-hidden />}{resultado.texto}</span>}
      {!resultado && <span className="text-[11px] text-muted-foreground">Faz uma pergunta curta para conferir a chave e o nome do modelo (custo de centavos).</span>}
    </div>
  );
}
