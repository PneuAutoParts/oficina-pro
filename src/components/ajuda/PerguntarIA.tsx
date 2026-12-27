// AJUDA-002 — "Perguntar à IA" dentro da ajuda. Só aparece quando a IA está ligada para a oficina (plano + chave).
// Envia a pergunta e o texto dos artigos que a busca achou (o servidor confere cada texto pela impressão digital);
// a resposta vem com o atalho "Ir para a tela" dos artigos usados. Nenhum dado da oficina vai para a IA.
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { artigoPorId, linkDaTela, type ArtigoAjuda } from "@/lib/ajuda";
import { textoParaIA } from "@/lib/ajuda/texto-ia";

interface StatusIA { ligada: boolean; restantes_hoje?: number }
export function useAjudaIA() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["ajuda-ia-status", user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as unknown as (f: string) => Promise<{ data: unknown; error: unknown }>)("ajuda_ia_status");
      return (error ? { ligada: false } : data) as StatusIA;
    },
  });
}

/** chama a função ajuda-ia e devolve a mensagem de erro dela quando não der certo */
export async function chamarAjudaIA(body: Record<string, unknown>): Promise<{ ok?: boolean; erro?: string; resposta?: string | null; artigos?: string[]; sem_base?: boolean; restantes_hoje?: number }> {
  const { data, error } = await supabase.functions.invoke("ajuda-ia", { body });
  if (!error) return data as never;
  try { const j = await (error as { context?: Response }).context?.json(); if (j?.erro) return { erro: String(j.erro) }; } catch { /* sem corpo */ }
  return { erro: "Não foi possível falar com a IA agora. Use a busca da ajuda." };
}

export function PerguntarIA({ pergunta, candidatos, rotaAtual, visiveis, onFechar }: {
  pergunta: string; candidatos: ArtigoAjuda[]; rotaAtual: string | null; visiveis: ArtigoAjuda[]; onFechar: () => void;
}) {
  const qc = useQueryClient();
  const status = useAjudaIA();
  const [carregando, setCarregando] = useState(false);
  const [res, setRes] = useState<{ pergunta: string; texto: string | null; erro?: string; artigos: ArtigoAjuda[] } | null>(null);
  if (!status.data?.ligada || pergunta.trim().length < 3) return null;
  const restantes = status.data.restantes_hoje ?? 0;
  const jaRespondida = res?.pergunta === pergunta.trim();

  const perguntar = async () => {
    setCarregando(true);
    const artigos = candidatos.slice(0, 5).map((a) => ({ id: a.id, texto: textoParaIA(a) }));
    const r = await chamarAjudaIA({ acao: "perguntar", pergunta: pergunta.trim(), rota: rotaAtual, artigos });
    setCarregando(false);
    const usados = (r.artigos ?? []).map(artigoPorId).filter((a): a is ArtigoAjuda => !!a && visiveis.includes(a));
    setRes({ pergunta: pergunta.trim(), texto: r.sem_base ? null : r.resposta ?? null, ...(r.erro ? { erro: r.erro } : {}), artigos: usados });
    void qc.invalidateQueries({ queryKey: ["ajuda-ia-status"] });
  };

  return (
    <div className="rounded-lg border border-primary/40 bg-primary/5 p-3" data-testid="ajuda-ia">
      {!jaRespondida ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Quer uma resposta explicada para a sua dúvida?</p>
          <Button size="sm" onClick={() => void perguntar()} disabled={carregando || restantes <= 0} data-testid="ajuda-ia-perguntar">
            {carregando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Sparkles className="mr-1 size-4" aria-hidden />} Perguntar à IA
          </Button>
          {restantes <= 0 && <p className="w-full text-[11px] text-muted-foreground">Você já usou as perguntas à IA de hoje. A busca continua funcionando.</p>}
        </div>
      ) : (
        <div className="space-y-2" data-testid="ajuda-ia-resposta">
          <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground"><Sparkles className="size-3.5" aria-hidden /> Resposta da IA</p>
          {res.erro ? <p className="text-sm text-danger">{res.erro}</p>
            : res.texto ? <div className="space-y-1 text-sm">{res.texto.split("\n").filter((l) => l.trim()).map((l, i) => <p key={i}>{l}</p>)}</div>
            : <p className="text-sm text-muted-foreground">Não achei esse assunto na ajuda. Tente com outras palavras.</p>}
          {res.artigos.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {res.artigos.map((a) => {
                const ir = linkDaTela(a);
                return ir && rotaAtual !== ir.rota ? (
                  <Button key={a.id} asChild size="sm" variant="outline" onClick={onFechar}>
                    <Link to={ir.rota as never}><ArrowRight className="mr-1 size-4" aria-hidden /> {ir.rotulo === "Ir para a tela" ? a.titulo : ir.rotulo}</Link>
                  </Button>
                ) : null;
              })}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">A IA responde só com base na ajuda do sistema e pode errar: confira na tela.</p>
        </div>
      )}
    </div>
  );
}
