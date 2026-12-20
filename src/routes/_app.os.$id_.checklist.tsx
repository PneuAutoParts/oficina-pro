// FEAT-OS-CHECKLIST-001 — preenchimento do checklist de entrada da OS (pensado para o celular, na chegada do veículo).
// Modelo: config_oficina.checklist_modelo (congelado no checklist na primeira gravação). Banco: os_checklists + bucket os-checklist (migration 047).
import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Camera, CheckCircle2, Loader2, MessageCircle, Printer, RotateCcw, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { NumericInput } from "@/components/layout/NumericInput";
import { AssinaturaPad } from "@/components/os/checklist/AssinaturaPad";
import { ChecklistImpresso } from "@/components/os/checklist/ChecklistImpresso";
import { DesenhoAvarias } from "@/components/os/checklist/DesenhoAvarias";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { enviarFoto, salvarChecklist, useChecklistOS, useFotosUrls, useInvalidarChecklist } from "@/hooks/useChecklistOS";
import { useOrdem } from "@/hooks/useOrdens";
import {
  COMBUSTIVEL_NOMES, RESPOSTAS_VAZIAS, SITUACOES, lerChecklistModelo, pendencias, telefoneWhatsapp, textoWhatsapp,
  type ChecklistRespostas, type Foto, type SituacaoItem,
} from "@/lib/checklist";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/os/$id_/checklist")({ component: ChecklistEntradaPage });

const GESTAO = ["super_admin", "gerencial", "gestor"];

function ChecklistEntradaPage() {
  const { id } = Route.useParams();
  const { role } = useAuth();
  const { data: ordem, isLoading: carregandoOS } = useOrdem(id);
  const { data: checklist, isLoading: carregandoCk } = useChecklistOS(id);
  const { config } = useConfigOficina();
  const invalidar = useInvalidarChecklist();

  const modelo = useMemo(() => checklist?.modelo ?? lerChecklistModelo(config?.checklist_modelo), [checklist, config]);
  const [r, setR] = useState<ChecklistRespostas>(RESPOSTAS_VAZIAS);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [cienciaNome, setCienciaNome] = useState("");
  const [assinatura, setAssinatura] = useState<string | null>(null);
  const [alterado, setAlterado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState<string | null>(null);
  const inicializado = useRef(false);
  const inputFoto = useRef<HTMLInputElement>(null);
  const legendaFoto = useRef("");

  // carrega o que já foi salvo (uma vez); sem checklist, já sugere KM da entrada e o nome do cliente
  useEffect(() => {
    if (inicializado.current || carregandoCk || carregandoOS || !ordem) return;
    inicializado.current = true;
    if (checklist) {
      setR(checklist.respostas);
      setFotos(checklist.fotos);
      setCienciaNome(checklist.ciencia_nome ?? "");
      setAssinatura(checklist.ciencia_assinatura);
    } else {
      setR({ ...RESPOSTAS_VAZIAS, km: ordem.os.km_entrada ?? null });
      setCienciaNome(ordem.os.clientes?.nome ?? "");
    }
  }, [checklist, ordem, carregandoCk, carregandoOS]);

  const { data: urls = {} } = useFotosUrls(fotos);
  const concluido = !!checklist?.concluido;
  const somenteLeitura = concluido;
  const ehGestao = GESTAO.includes(role ?? "");
  const falta = pendencias(modelo, r, fotos, { nome: cienciaNome, assinatura });

  if (carregandoOS || carregandoCk) return <LoadingSkeleton cards={4} />;
  if (!ordem) return <p className="p-6 text-sm text-muted-foreground">OS não encontrada.</p>;
  const { os } = ordem;
  const veiculo = [os.veiculos?.marca, os.veiculos?.modelo].filter(Boolean).join(" ");
  const placa = os.veiculos?.placa ?? "sem placa";

  const mudar = (p: Partial<ChecklistRespostas>) => { setR((v) => ({ ...v, ...p })); setAlterado(true); };
  const item = (itemId: string, p: { s?: SituacaoItem | null; obs?: string }) =>
    mudar({ itens: { ...r.itens, [itemId]: { s: r.itens[itemId]?.s ?? null, obs: r.itens[itemId]?.obs ?? "", ...p } } });

  const gravar = async (opts: { concluir: boolean; fotosAgora?: Foto[]; silencioso?: boolean }) => {
    setSalvando(true);
    try {
      const salvo = await salvarChecklist(id, checklist ?? null, {
        modelo, respostas: r, fotos: opts.fotosAgora ?? fotos, ciencia_nome: cienciaNome, ciencia_assinatura: assinatura, concluir: opts.concluir,
      });
      // KM da entrada: se a OS ainda não tem, grava o do checklist (erro aqui não impede o checklist)
      if (modelo.km && r.km != null && os.km_entrada == null) await supabase.from("ordens_servico").update({ km_entrada: r.km }).eq("id", id);
      setAlterado(false);
      await invalidar(id);
      if (!opts.silencioso) toast.success(opts.concluir ? "Checklist concluído com a ciência do cliente." : "Checklist salvo.");
      return salvo;
    } catch (e) {
      toast.error((e as Error).message);
      return null;
    } finally {
      setSalvando(false);
    }
  };

  const reabrir = async () => {
    if (!checklist) return;
    setSalvando(true);
    const { error } = await supabase.from("os_checklists").update({ concluido: false, ciencia_em: null }).eq("id", checklist.id);
    setSalvando(false);
    if (error) { toast.error(error.message); return; }
    await invalidar(id);
    toast.success("Checklist reaberto para edição. Será preciso concluir de novo.");
  };

  const pedirFoto = (legenda: string) => { legendaFoto.current = legenda; inputFoto.current?.click(); };
  const aoEscolherFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arqs = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!arqs.length) return;
    let lista = fotos;
    for (const arq of arqs) {
      if (lista.length >= 30) { toast.error("Limite de 30 fotos por checklist."); break; }
      setEnviandoFoto(legendaFoto.current || "Foto");
      try {
        const f = await enviarFoto(id, arq, legendaFoto.current);
        lista = [...lista, f];
        setFotos(lista);
      } catch (err) {
        toast.error((err as Error).message);
      }
    }
    setEnviandoFoto(null);
    // grava a lista na hora para não perder a referência das fotos enviadas
    if (lista !== fotos) await gravar({ concluir: false, fotosAgora: lista, silencioso: true });
  };

  const whatsapp = () => {
    const tel = telefoneWhatsapp(os.clientes?.telefone);
    const texto = textoWhatsapp({
      oficina: config?.nome_oficina ?? "Oficina", numero: os.numero, placa, veiculo, m: modelo, r, fotos: fotos.length,
      concluidoEm: checklist?.concluido_em ?? null, ciencia: checklist?.ciencia_nome ?? null,
    });
    window.open(`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
    if (!tel) toast.info("Cliente sem celular válido no cadastro: escolha o contato no WhatsApp.");
  };

  const imprimir = async () => {
    if (alterado && !somenteLeitura) { const ok = await gravar({ concluir: false, silencioso: true }); if (!ok) return; }
    setTimeout(() => window.print(), 300);
  };

  const todosItens = modelo.secoes.flatMap((s) => s.itens);
  const respondidos = todosItens.filter((i) => r.itens[i.id]?.s).length;

  return (
    <>
      <ChecklistImpresso d={{
        oficina: { nome: config?.nome_oficina ?? "Oficina", telefone: config?.telefone ?? null, logo: config?.logo_url ?? null },
        numero: os.numero, placa, veiculo, cliente: os.clientes?.nome ?? null, m: modelo, r, fotos, urls,
        cienciaNome, assinatura, concluidoEm: checklist?.concluido_em ?? null,
      }} />
      <div className="mx-auto max-w-3xl space-y-4 pb-24 print:hidden">
        <div className="flex items-start gap-2">
          <Button asChild variant="ghost" size="icon" className="shrink-0"><Link to="/os/$id" params={{ id }} aria-label="Voltar para a OS"><ArrowLeft className="h-4 w-4" /></Link></Button>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold">Checklist de entrada</h1>
            <p className="text-sm text-muted-foreground">OS {os.numero} · <span className="font-mono font-semibold text-foreground">{placa}</span>{veiculo ? ` · ${veiculo}` : ""}{os.clientes?.nome ? ` · ${os.clientes.nome}` : ""}</p>
          </div>
        </div>

        {concluido && (
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm" data-testid="checklist-concluido">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Concluído com a ciência de <b>{checklist?.ciencia_nome}</b> em {checklist?.concluido_em ? new Date(checklist.concluido_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—"}.</span>
            {ehGestao
              ? <Button size="sm" variant="outline" className="ml-auto" onClick={reabrir} disabled={salvando}><RotateCcw className="mr-1 h-3.5 w-3.5" /> Reabrir para editar</Button>
              : <span className="ml-auto text-xs text-muted-foreground">Só a gestão pode reabrir.</span>}
          </div>
        )}

        <fieldset disabled={somenteLeitura} className="space-y-4">
          {(modelo.km || modelo.combustivel) && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Chegada</CardTitle></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-[1fr_2fr]">
                {modelo.km && (
                  <div className="space-y-1">
                    <Label htmlFor="ck-km">KM no painel</Label>
                    <NumericInput id="ck-km" step={1} min={0} value={r.km == null ? "" : String(r.km)}
                      onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); mudar({ km: v ? Number(v) : null }); }} />
                  </div>
                )}
                {modelo.combustivel && (
                  <div className="space-y-1">
                    <Label>Combustível</Label>
                    <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label="Nível de combustível">
                      {COMBUSTIVEL_NOMES.map((n, i) => (
                        <button key={n} type="button" role="radio" aria-checked={r.combustivel === i} onClick={() => mudar({ combustivel: i })} data-testid={`ck-comb-${i}`}
                          className={`flex flex-col items-center gap-1 rounded-md border p-1.5 text-xs ${r.combustivel === i ? "border-primary bg-primary/10 font-semibold" : "border-border"}`}>
                          <span className="flex h-5 w-full items-end gap-[2px]" aria-hidden>
                            {[0, 1, 2, 3].map((q) => <span key={q} className={`flex-1 rounded-sm ${q < i || (i === 0 && q === 0) ? (i === 0 ? "bg-red-500" : "bg-primary") : "bg-muted"}`} style={{ height: `${40 + q * 20}%` }} />)}
                          </span>
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {modelo.luzes.ativo && modelo.luzes.itens.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Luzes acesas no painel</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {modelo.luzes.itens.map((l) => {
                  const on = r.luzes.includes(l);
                  return (
                    <button key={l} type="button" aria-pressed={on} onClick={() => mudar({ luzes: on ? r.luzes.filter((x) => x !== l) : [...r.luzes, l], sem_luzes: false })}
                      className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-amber-500 bg-amber-500/15 font-medium text-amber-700 dark:text-amber-300" : "border-border"}`}>{l}</button>
                  );
                })}
                <button type="button" aria-pressed={r.sem_luzes} onClick={() => mudar({ sem_luzes: !r.sem_luzes, luzes: [] })} data-testid="ck-sem-luzes"
                  className={`rounded-full border px-3 py-1.5 text-sm ${r.sem_luzes ? "border-emerald-500 bg-emerald-500/15 font-medium" : "border-border"}`}>Nenhuma acesa</button>
              </CardContent>
            </Card>
          )}

          {modelo.secoes.map((s) => (
            <Card key={s.id}>
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                <CardTitle className="text-base">{s.titulo}</CardTitle>
                {!somenteLeitura && s.itens.length > 0 && (
                  <Button type="button" size="sm" variant="ghost" className="h-7 text-xs"
                    onClick={() => mudar({ itens: { ...r.itens, ...Object.fromEntries(s.itens.filter((i) => !r.itens[i.id]?.s).map((i) => [i.id, { s: "ok" as const, obs: "" }])) } })}>
                    Marcar os que faltam como OK
                  </Button>
                )}
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {s.itens.map((i) => {
                  const resp = r.itens[i.id];
                  return (
                    <div key={i.id} className="py-2" data-testid={`ck-item-${i.id}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm">{i.nome}</span>
                        <div className="flex gap-1" role="radiogroup" aria-label={i.nome}>
                          {SITUACOES.map((st) => (
                            <button key={st.id} type="button" role="radio" aria-checked={resp?.s === st.id} onClick={() => item(i.id, { s: resp?.s === st.id ? null : st.id })}
                              className={`rounded-md border px-2.5 py-1 text-xs ${resp?.s === st.id
                                ? st.id === "ok" ? "border-emerald-500 bg-emerald-500/15 font-semibold" : st.id === "problema" ? "border-red-500 bg-red-500/15 font-semibold" : "border-neutral-500 bg-muted font-semibold"
                                : "border-border"}`}>{st.nome}</button>
                          ))}
                        </div>
                      </div>
                      {resp?.s === "problema" && (
                        <Input className="mt-1.5 h-8 text-xs" placeholder="Qual o problema? (opcional)" maxLength={200} value={resp.obs} onChange={(e) => item(i.id, { obs: e.target.value })} />
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ))}

          {modelo.avarias && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                <CardTitle className="text-base">Avarias na lataria e vidros</CardTitle>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={r.sem_avarias} disabled={r.avarias.length > 0} onCheckedChange={(v) => mudar({ sem_avarias: v === true })} data-testid="ck-sem-avarias" />
                  Sem avarias
                </label>
              </CardHeader>
              <CardContent>
                <DesenhoAvarias avarias={r.avarias} somenteLeitura={somenteLeitura} onChange={(a) => mudar({ avarias: a, sem_avarias: a.length ? false : r.sem_avarias })} />
              </CardContent>
            </Card>
          )}

          {modelo.fotos.ativo && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Fotos {modelo.fotos.minimo > 0 && <span className="text-sm font-normal text-muted-foreground">(mínimo {modelo.fotos.minimo})</span>}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <input ref={inputFoto} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={aoEscolherFoto} data-testid="ck-foto-input" />
                {!somenteLeitura && (
                  <div className="flex flex-wrap gap-1.5">
                    {modelo.fotos.sugeridas.map((l) => {
                      const tem = fotos.some((f) => f.legenda === l);
                      return (
                        <Button key={l} type="button" size="sm" variant={tem ? "secondary" : "outline"} onClick={() => pedirFoto(l)} disabled={!!enviandoFoto}>
                          <Camera className="mr-1 h-3.5 w-3.5" /> {l}{tem ? " ✓" : ""}
                        </Button>
                      );
                    })}
                    <Button type="button" size="sm" variant="outline" onClick={() => pedirFoto("")} disabled={!!enviandoFoto}><Camera className="mr-1 h-3.5 w-3.5" /> Outra foto</Button>
                  </div>
                )}
                {enviandoFoto && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Enviando “{enviandoFoto}”…</p>}
                {fotos.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {fotos.map((f) => (
                      <figure key={f.path} className="relative" data-testid="ck-foto">
                        {urls[f.path] ? <a href={urls[f.path]} target="_blank" rel="noreferrer"><img src={urls[f.path]} alt={f.legenda || "Foto"} className="aspect-square w-full rounded-md border object-cover" /></a>
                          : <div className="aspect-square w-full animate-pulse rounded-md bg-muted" />}
                        <figcaption className="truncate text-center text-[11px]">{f.legenda || "Foto"}</figcaption>
                        {!somenteLeitura && (
                          <button type="button" aria-label="Tirar foto da lista" onClick={() => { setFotos(fotos.filter((x) => x.path !== f.path)); setAlterado(true); }}
                            className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"><X className="h-3.5 w-3.5" /></button>
                        )}
                      </figure>
                    ))}
                  </div>
                ) : <p className="text-xs text-muted-foreground">Nenhuma foto. No celular, o botão abre a câmera.</p>}
              </CardContent>
            </Card>
          )}

          {(modelo.objetos || modelo.observacoes) && (
            <Card>
              <CardContent className="grid gap-3 pt-4 sm:grid-cols-2">
                {modelo.objetos && (
                  <div className="space-y-1">
                    <Label htmlFor="ck-objetos">Objetos pessoais no veículo</Label>
                    <Textarea id="ck-objetos" rows={3} maxLength={1000} placeholder="ex.: óculos no porta-luvas, cadeirinha" value={r.objetos} onChange={(e) => mudar({ objetos: e.target.value })} />
                  </div>
                )}
                {modelo.observacoes && (
                  <div className="space-y-1">
                    <Label htmlFor="ck-obs">Observações</Label>
                    <Textarea id="ck-obs" rows={3} maxLength={2000} value={r.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Ciência do cliente</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {modelo.termo && <p className="rounded-md bg-muted p-2 text-sm">{modelo.termo}</p>}
              <div className="space-y-1">
                <Label htmlFor="ck-nome">Nome de quem entregou o veículo</Label>
                <Input id="ck-nome" maxLength={120} value={cienciaNome} onChange={(e) => { setCienciaNome(e.target.value); setAlterado(true); }} />
              </div>
              {modelo.assinatura && <AssinaturaPad valor={assinatura} desabilitado={somenteLeitura} onChange={(png) => { setAssinatura(png); setAlterado(true); }} />}
            </CardContent>
          </Card>
        </fieldset>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom,0px))] z-40 border-t bg-background/95 p-2 shadow-sm backdrop-blur print:hidden lg:bottom-0 lg:left-60">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
          <p className="mr-auto text-xs text-muted-foreground" data-testid="ck-progresso">
            {todosItens.length > 0 && <>{respondidos}/{todosItens.length} itens · </>}
            {concluido ? "concluído" : falta.length === 0 ? "pronto para concluir" : <span title={falta.join("\n")}>falta: {falta[0]}{falta.length > 1 ? ` (+${falta.length - 1})` : ""}</span>}
            {alterado && !concluido && " · não salvo"}
          </p>
          <Button size="sm" variant="ghost" onClick={whatsapp} title="Enviar resumo pelo WhatsApp"><MessageCircle className="mr-1 h-4 w-4" /> WhatsApp</Button>
          <Button size="sm" variant="ghost" onClick={imprimir}><Printer className="mr-1 h-4 w-4" /> Imprimir</Button>
          {!concluido && (
            <>
              <Button size="sm" variant="outline" onClick={() => gravar({ concluir: false })} disabled={salvando || !!enviandoFoto} data-testid="ck-salvar">
                {salvando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />} Salvar
              </Button>
              <Button size="sm" onClick={() => gravar({ concluir: true })} disabled={salvando || !!enviandoFoto || falta.length > 0} data-testid="ck-concluir"
                title={falta.length ? `Falta:\n${falta.join("\n")}` : "Concluir com a ciência do cliente"}>
                <CheckCircle2 className="mr-1 h-4 w-4" /> Concluir
              </Button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
