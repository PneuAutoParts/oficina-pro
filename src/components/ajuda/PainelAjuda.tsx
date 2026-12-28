// AJUDA-001 — botão "?" no topo: abre a ajuda da tela atual e a busca "Como faço…?" em toda a base.
// Busca no próprio navegador (sem banco e sem IA). Mostra só artigos de telas que o perfil abre; telas de outro
// plano aparecem com o aviso. Busca sem resultado e "isso ajudou?" ficam registrados para melhorar a base.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ChevronRight, HelpCircle, Lock, Search, ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/context/AuthContext";
import { usePlano } from "@/hooks/usePlano";
import { podeAcessar } from "@/lib/permissoes";
import { planoLiberaRota } from "@/lib/planos";
import { supabase } from "@/lib/supabase";
import { PerguntarIA } from "@/components/ajuda/PerguntarIA";
import { ARTIGOS, artigoDaRota, artigoPorId, buscarArtigos, linkDaTela, normalizarRota, rotaParaChecar, type ArtigoAjuda } from "@/lib/ajuda";

const registrar = (tipo: "sem_resultado" | "ajudou" | "nao_ajudou", pergunta: string | null, artigo: string | null, rota: string | null) => {
  // o cliente do Supabase só dispara a chamada quando alguém espera o resultado (then); erro aqui nunca atrapalha
  void (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<unknown>)("ajuda_registrar",
    { p_tipo: tipo, p_pergunta: pergunta, p_artigo: artigo, p_rota: rota }).then(() => undefined, () => undefined);
};

// MENU-001: outros lugares (ex.: barra de baixo do celular) abrem o mesmo painel
const EVENTO_ABRIR = "oc:abrir-ajuda";
export function abrirAjuda() { window.dispatchEvent(new Event(EVENTO_ABRIR)); }

export function BotaoAjuda() {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener(EVENTO_ABRIR, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR, abrir);
  }, []);
  return (
    <>
      <Button variant="ghost" size="icon" onClick={() => setAberto(true)} aria-label="Ajuda" data-testid="btn-ajuda">
        <HelpCircle className="size-5" />
      </Button>
      {aberto && <PainelAjuda aberto={aberto} onFechar={() => setAberto(false)} />}
    </>
  );
}

function PainelAjuda({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const { role } = useAuth();
  const { plano } = usePlano();
  const routeId = useRouterState({ select: (s) => s.matches[s.matches.length - 1]?.routeId });
  const rotaAtual = routeId ? normalizarRota(routeId) : null;
  const [q, setQ] = useState("");
  const [aberta, setAberta] = useState<ArtigoAjuda | null>(null);
  const [votou, setVotou] = useState<Record<string, boolean>>({});
  const ultimaSemResultado = useRef("");

  // só o que o perfil abre; o plano não esconde (mostra o aviso), para a pessoa saber que existe
  const visiveis = useMemo(() => ARTIGOS.filter((a) => a.rotas.length === 0 || podeAcessar(rotaParaChecar(a), role)), [role]);
  const doPlano = (a: ArtigoAjuda) => a.rotas.length === 0 || planoLiberaRota(rotaParaChecar(a), plano);
  const daTela = artigoDaRota(routeId);
  const resultados = useMemo(() => (q.trim() ? buscarArtigos(q, visiveis, 10) : []), [q, visiveis]);
  // o assunto existe, mas é de tela que este perfil não abre: avisa e não conta como falta na base
  const deOutroPerfil = useMemo(() => q.trim().length > 0 && resultados.length === 0 && buscarArtigos(q, ARTIGOS, 1).length > 0, [q, resultados.length]);

  // busca sem resultado: registra depois que a pessoa para de digitar (uma vez por pergunta)
  useEffect(() => {
    const t = q.trim();
    if (t.length < 4 || resultados.length > 0 || deOutroPerfil) return;
    const h = setTimeout(() => {
      if (ultimaSemResultado.current === t) return;
      ultimaSemResultado.current = t;
      registrar("sem_resultado", t, null, rotaAtual);
    }, 1800);
    return () => clearTimeout(h);
  }, [q, resultados.length, deOutroPerfil, rotaAtual]);

  const porModulo = useMemo(() => {
    const m = new Map<string, ArtigoAjuda[]>();
    for (const a of visiveis) m.set(a.modulo, [...(m.get(a.modulo) ?? []), a]);
    return [...m.entries()];
  }, [visiveis]);

  const abrir = (a: ArtigoAjuda) => { setAberta(a); document.getElementById("ajuda-topo")?.scrollIntoView(); };

  return (
    <Sheet open={aberto} onOpenChange={(v) => { if (!v) onFechar(); }}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md" data-testid="painel-ajuda">
        <SheetHeader id="ajuda-topo">
          <SheetTitle className="flex items-center gap-2"><HelpCircle className="size-5" aria-hidden /> Ajuda</SheetTitle>
          <SheetDescription>Pergunte do seu jeito: "como faturar a OS", "onde acho a peça", "conectar WhatsApp".</SheetDescription>
        </SheetHeader>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAberta(null); }} placeholder="Como faço…?"
            aria-label="Pergunte o que precisa" className="h-11 pl-9" data-testid="ajuda-busca" />
        </div>

        <div className="mt-4 space-y-4 text-sm">
          {aberta ? (
            <ArtigoView a={aberta} rotaAtual={rotaAtual} doPlano={doPlano(aberta)} onVoltar={() => setAberta(null)}
              onAbrirId={(id) => { const x = artigoPorId(id); if (x && visiveis.includes(x)) abrir(x); }} visiveis={visiveis}
              votou={votou[aberta.id]} onVotar={(ok) => { setVotou({ ...votou, [aberta.id]: ok }); registrar(ok ? "ajudou" : "nao_ajudou", q.trim() || null, aberta.id, rotaAtual); }}
              onFechar={onFechar} />
          ) : q.trim() ? (
            <>
            {!deOutroPerfil && (
              <PerguntarIA pergunta={q} rotaAtual={rotaAtual} visiveis={visiveis} onFechar={onFechar}
                candidatos={resultados.length ? resultados.map((r) => r.artigo) : daTela && visiveis.includes(daTela) ? [daTela] : []} />
            )}
            {resultados.length === 0 && deOutroPerfil ? (
              <div className="rounded-lg border border-dashed border-border p-4 text-muted-foreground" data-testid="ajuda-outro-perfil">
                Esse assunto é de uma tela que o seu perfil não abre. Se precisar, fale com o responsável da oficina.
              </div>
            ) : resultados.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-4 text-muted-foreground" data-testid="ajuda-sem-resultado">
                Não encontrei nada sobre isso ainda. Tente com outras palavras (ex.: "faturar", "peça", "caixa").
                Sua pergunta fica registrada para a gente escrever a resposta.
              </div>
            ) : (
              <ul className="space-y-2" data-testid="ajuda-resultados">
                {resultados.map(({ artigo }) => {
                  const ir = linkDaTela(artigo);
                  const jaEsta = ir != null && rotaAtual === ir.rota;
                  return (
                    <li key={artigo.id} className="rounded-lg border border-border p-3" data-artigo={artigo.id}>
                      <p className="flex items-center gap-1 font-medium">{artigo.titulo}{!doPlano(artigo) && <Lock className="size-3.5 text-muted-foreground" aria-label="outro plano" />}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{artigo.resumo}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {ir && doPlano(artigo) && !jaEsta && (
                          <Button asChild size="sm" onClick={onFechar}>
                            <Link to={ir.rota as never} data-testid="ajuda-ir"><ArrowRight className="mr-1 size-4" aria-hidden /> {ir.rotulo}</Link>
                          </Button>
                        )}
                        {jaEsta && <span className="self-center text-xs text-muted-foreground">Você já está nesta tela.</span>}
                        <Button size="sm" variant="outline" onClick={() => abrir(artigo)} data-testid="ajuda-ver-mais">Ver mais</Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            </>
          ) : (
            <>
              {daTela && visiveis.includes(daTela) && (
                <div className="rounded-lg border border-primary/40 bg-primary/5 p-3" data-testid="ajuda-desta-tela">
                  <p className="text-xs font-semibold text-muted-foreground">Nesta tela</p>
                  <button type="button" onClick={() => abrir(daTela)} className="mt-1 text-left font-medium text-primary hover:underline">{daTela.titulo}</button>
                  <p className="mt-1 text-xs text-muted-foreground">{daTela.resumo}</p>
                </div>
              )}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground">Todos os assuntos</p>
                {porModulo.map(([mod, lista]) => (
                  <details key={mod} className="rounded-lg border border-border">
                    <summary className="cursor-pointer px-3 py-2 font-medium">{mod} <span className="text-xs font-normal text-muted-foreground">({lista.length})</span></summary>
                    <ul className="space-y-1 px-3 pb-3">
                      {lista.map((a) => {
                        const ir = linkDaTela(a);
                        return (
                          <li key={a.id} className="flex items-center justify-between gap-2">
                            <button type="button" onClick={() => abrir(a)} className="min-h-9 text-left text-primary hover:underline">{a.titulo}</button>
                            {ir && doPlano(a) && rotaAtual !== ir.rota && (
                              <Link to={ir.rota as never} onClick={onFechar} className="flex shrink-0 items-center rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent" aria-label={`${ir.rotulo}: ${a.titulo}`}>
                                Ir <ChevronRight className="size-3.5" aria-hidden />
                              </Link>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                ))}
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ArtigoView({ a, rotaAtual, doPlano, onVoltar, onAbrirId, visiveis, votou, onVotar, onFechar }: {
  a: ArtigoAjuda; rotaAtual: string | null; doPlano: boolean; onVoltar: () => void; onAbrirId: (id: string) => void;
  visiveis: ArtigoAjuda[]; votou: boolean | undefined; onVotar: (ok: boolean) => void; onFechar: () => void;
}) {
  const link = linkDaTela(a);
  const nestaTela = rotaAtual != null && (a.rotas.some((r) => normalizarRota(r) === rotaAtual) || link?.rota === rotaAtual);
  const rel = (a.relacionados ?? []).map(artigoPorId).filter((x): x is ArtigoAjuda => !!x && visiveis.includes(x));
  return (
    <article className="space-y-4" data-testid="ajuda-artigo" data-artigo={a.id}>
      <button type="button" onClick={onVoltar} className="flex items-center gap-1 text-xs text-muted-foreground hover:underline"><ArrowLeft className="size-3.5" aria-hidden /> Voltar</button>
      <div>
        <h3 className="text-base font-semibold">{a.titulo}</h3>
        {a.ondeFica && <p className="text-xs text-muted-foreground">Onde fica: {a.ondeFica}</p>}
      </div>
      {!doPlano && <p className="flex items-center gap-1 rounded-md bg-muted p-2 text-xs"><Lock className="size-3.5" aria-hidden /> Esta tela faz parte de outro plano. Veja em Configurações › Meu plano.</p>}
      {a.emConstrucao && <p className="rounded-md bg-muted p-2 text-xs">Esta tela está sendo melhorada: o texto pode estar resumido.</p>}
      <p>{a.resumo}</p>
      {link && !nestaTela && doPlano && (
        <Button asChild size="sm" onClick={onFechar}><Link to={link.rota as never} data-testid="ajuda-artigo-ir"><ArrowRight className="mr-1 size-4" aria-hidden /> {link.rotulo}</Link></Button>
      )}
      {(a.tarefas ?? []).map((t) => (
        <section key={t.titulo} className="space-y-1">
          <h4 className="font-medium">{t.titulo}</h4>
          <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">{t.passos.map((p, i) => <li key={i}>{p}</li>)}</ol>
        </section>
      ))}
      {(a.problemas ?? []).length > 0 && (
        <section className="space-y-2">
          <h4 className="font-medium">Se der problema</h4>
          {a.problemas!.map((p) => (
            <div key={p.problema} className="rounded-md border border-border p-2">
              <p className="font-medium">{p.problema}</p>
              <p className="text-muted-foreground">{p.solucao}</p>
            </div>
          ))}
        </section>
      )}
      {rel.length > 0 && (
        <section className="space-y-1">
          <h4 className="font-medium">Veja também</h4>
          <ul className="space-y-1">{rel.map((r) => <li key={r.id}><button type="button" onClick={() => onAbrirId(r.id)} className="text-left text-primary hover:underline">{r.titulo}</button></li>)}</ul>
        </section>
      )}
      <div className="flex items-center gap-2 border-t border-border pt-3 text-xs" data-testid="ajuda-votar">
        {votou === undefined ? (
          <>
            <span className="text-muted-foreground">Isso ajudou?</span>
            <Button size="sm" variant="outline" onClick={() => onVotar(true)}><ThumbsUp className="mr-1 size-3.5" /> Sim</Button>
            <Button size="sm" variant="outline" onClick={() => onVotar(false)}><ThumbsDown className="mr-1 size-3.5" /> Não</Button>
          </>
        ) : <span className="text-muted-foreground">{votou ? "Que bom! Obrigado." : "Obrigado: vamos melhorar este texto."}</span>}
      </div>
    </article>
  );
}
