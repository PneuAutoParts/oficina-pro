// FEAT-MKT-003 — Marketing > Serviços que voltam: inteligência de retorno (de quanto em quanto tempo o mesmo veículo repete cada
// serviço/grupo), botão "Criar regra" já preenchido, aviso de prazo desalinhado, grupos de serviço (as variáveis), sugestões de
// agrupamento e lista de genéricos ignorados. Tudo calculado com o histórico da própria empresa.
import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BookOpen, EyeOff, Layers, Pencil, Plus, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import {
  confianca, desativarGrupo, ignorarServico, kmSugerido, prazoDesalinhado, prazoSugerido, salvarGrupo, useGruposServico, useIgnorados, useInteligencia,
  useInvalidarGrupos, useSugestoesGrupo, voltarAConsiderar, type GrupoServico, type LinhaInteligencia,
} from "@/hooks/useServicoGrupos";
import { formatCurrency } from "@/lib/format";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/marketing/servicos-que-voltam")({ component: ServicosQueVoltamPage });

const GESTAO = ["super_admin", "gerencial", "gestor"];
const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
type EdicaoGrupo = { id?: string; nome: string; ids: string[]; atuais: string[] };

function ServicosQueVoltamPage() {
  const { role } = useAuth();
  const ehGestao = GESTAO.includes(role ?? "");
  const { config } = useConfigOficina();
  const navigate = useNavigate();
  const [meses, setMeses] = useState(24);
  const { data: linhas = [], isLoading } = useInteligencia(meses);
  const { data: grupos = [] } = useGruposServico();
  const { data: sugestoes = [] } = useSugestoesGrupo(ehGestao);
  const { data: ignorados = [] } = useIgnorados();
  const invalidar = useInvalidarGrupos();
  const [edicao, setEdicao] = useState<EdicaoGrupo | null>(null);
  const [filtro, setFiltro] = useState("");
  const [abertas, setAbertas] = useState<Record<string, { nome: string; ids: string[] }>>({});
  const catalogo = useQuery({
    queryKey: ["catalogo-servicos-retorno"],
    enabled: !!edicao,
    queryFn: async () => {
      const { data } = await supabase.from("catalogo_servicos").select("id,nome").eq("ativo", true).order("nome").limit(2000);
      return (data ?? []) as Array<{ id: string; nome: string }>;
    },
  });
  /** serviço → grupo em que já está (um serviço fica num grupo só) */
  const grupoDoServico = useMemo(() => {
    const m = new Map<string, GrupoServico>();
    grupos.forEach((g) => g.itens.forEach((i) => m.set(i.servico_id, g)));
    return m;
  }, [grupos]);

  const executar = async (f: () => Promise<unknown>, ok: string) => {
    try { await f(); toast.success(ok); await invalidar(); } catch (e) { toast.error((e as Error).message); }
  };
  const criarRegra = (l: LinhaInteligencia) => {
    const sug = prazoSugerido(l);
    void navigate({ to: "/marketing/retorno", search: { novo: "servico", grupo: l.grupo_id ?? undefined, servico: l.servico_id ?? undefined, dias: sug ?? undefined, km: kmSugerido(l) ?? undefined, nome: l.nome.slice(0, 80) } });
  };
  const ajustarRegra = (l: LinhaInteligencia, dias: number) => {
    void navigate({ to: "/marketing/retorno", search: { editar: l.regra_id ?? undefined, dias } });
  };
  const salvarEdicao = async () => {
    if (!edicao || !config?.filial_id) return;
    await executar(() => salvarGrupo(config.filial_id!, { id: edicao.id, nome: edicao.nome, servicoIds: edicao.ids }, edicao.atuais), "Grupo salvo.");
    setEdicao(null);
  };
  const totais = useMemo(() => ({
    vencidos: linhas.filter((l) => !l.generico).reduce((s, l) => s + l.vencidos_agora, 0),
    semRegra: linhas.filter((l) => !l.generico && !l.regra_id && prazoSugerido(l) != null).length,
    desalinhadas: linhas.filter((l) => prazoDesalinhado(l) != null).length,
  }), [linhas]);

  return (
    <div className="space-y-4">
      <MarketingNav />
      <PageHeader title="Serviços que voltam" description="De quanto em quanto tempo os veículos repetem cada serviço, quem já passou do prazo e quais regras de retorno criar. Calculado com o histórico da sua oficina."
        action={<Button asChild variant="outline"><Link to="/marketing/como-funciona" hash="servicos-que-voltam"><BookOpen className="mr-1 size-4" /> Como funciona</Link></Button>} />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Veículos que já passaram do prazo típico</p><p className="text-2xl font-semibold">{totais.vencidos.toLocaleString("pt-BR")}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Serviços com histórico e sem regra</p><p className="text-2xl font-semibold">{totais.semRegra}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Regras com prazo diferente do real</p><p className={`text-2xl font-semibold ${totais.desalinhadas ? "text-warning-soft" : ""}`}>{totais.desalinhadas}</p></CardContent></Card>
      </div>

      {/* inteligência */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
          <CardTitle className="text-base">Principais serviços executados</CardTitle>
          <div className="flex items-center gap-2 text-sm">
            <Label htmlFor="sv-meses" className="text-xs text-muted-foreground">Histórico</Label>
            <select id="sv-meses" className="h-8 rounded-md border bg-background px-2 text-sm" value={meses} onChange={(e) => setMeses(Number(e.target.value))}>
              {[6, 12, 24, 36, 60].map((m) => <option key={m} value={m}>últimos {m} meses</option>)}
            </select>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading && <p className="text-sm text-muted-foreground">Calculando…</p>}
          {!isLoading && linhas.length === 0 && <p className="text-sm text-muted-foreground">Ainda não há OS com serviços do catálogo neste período. Crie regras manuais em Retorno de clientes.</p>}
          <div className="divide-y rounded-md border" data-testid="sv-linhas">
            {linhas.map((l) => {
              const c = confianca(l.amostras);
              const sug = prazoSugerido(l);
              const desal = prazoDesalinhado(l);
              return (
                <div key={l.chave} className="flex flex-wrap items-center gap-3 p-3" data-testid="sv-linha">
                  <div className="min-w-[14rem] flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 font-medium">
                      {l.grupo_id && <Layers className="size-3.5 text-primary" aria-label="grupo" />}{l.nome}
                      {l.variacoes > 1 && <span className="rounded-full bg-primary/15 px-1.5 text-[11px]">{l.variacoes} variações</span>}
                      <span className={`rounded-full px-1.5 text-[11px] ${c.cor}`}>{c.rotulo}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {l.execucoes.toLocaleString("pt-BR")} vezes · {l.veiculos.toLocaleString("pt-BR")} veículos · {l.pct_repetem.toLocaleString("pt-BR")}% repetiram
                      {l.mediana != null && <> · volta em ~<b className="text-foreground">{l.mediana} dias</b> (a maioria entre {l.p25} e {l.p75})</>}
                      {l.km_mediana != null && l.km_amostras >= 10 && <> · ~<b className="text-foreground">{Number(l.km_mediana).toLocaleString("pt-BR")} km</b> entre uma vez e outra</>}
                      {" "}· {l.amostras} repetições observadas · ticket médio {formatCurrency(l.ticket_medio)}
                    </p>
                    {l.generico && <p className="mt-0.5 text-xs text-warning-soft">Parece um serviço genérico: ele distorce a análise. Ignore se não for um serviço que se repete.</p>}
                  </div>
                  <div className="text-right text-sm">
                    <p className="text-lg font-semibold leading-none">{l.vencidos_agora.toLocaleString("pt-BR")}</p>
                    <p className="text-[11px] text-muted-foreground">passaram do prazo</p>
                  </div>
                  <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                    {l.regra_id ? (
                      desal != null ? (
                        <span className="flex items-center gap-1 text-xs text-warning-soft" data-testid="sv-desalinhada">
                          <AlertTriangle className="size-3.5" /> Regra em {l.regra_dias} dias; o histórico indica ~{desal}
                          {ehGestao && <Button size="sm" variant="outline" className="ml-1 h-7" onClick={() => ajustarRegra(l, desal)}>Ajustar</Button>}
                        </span>
                      ) : <span className="text-xs text-success-soft">Regra ativa · {l.regra_km ? `${l.regra_km.toLocaleString("pt-BR")} km ou ${l.regra_dias} dias` : `${l.regra_dias} dias`}</span>
                    ) : ehGestao && !l.generico ? (
                      <Button size="sm" variant={sug ? "default" : "outline"} onClick={() => criarRegra(l)} data-testid="sv-criar-regra">
                        <Plus className="mr-1 size-3.5" /> Criar regra{sug ? ` (${kmSugerido(l) ? `${kmSugerido(l)!.toLocaleString("pt-BR")} km ou ` : ""}${sug} dias)` : ""}
                      </Button>
                    ) : null}
                    {ehGestao && !l.grupo_id && l.servico_id && (
                      <Button size="sm" variant="ghost" className="h-7" title="Ignorar este serviço na análise" aria-label="Ignorar serviço"
                        onClick={() => executar(() => ignorarServico(config!.filial_id!, l.servico_id!), "Serviço ignorado na análise.")}><EyeOff className="size-3.5" /></Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Repetição = o mesmo veículo fez o serviço de novo depois de 15 dias ou mais (menos que isso conta como retrabalho). OS canceladas, de garantia e de retorno ficam de fora.
            O prazo só é sugerido com {30} repetições ou mais; serviços de ciclo longo (embreagem, correia) precisam de mais histórico e tendem a sair com prazo menor que o real.
          </p>
        </CardContent>
      </Card>

      {/* grupos */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
          <CardTitle className="text-base">Grupos de serviço</CardTitle>
          {ehGestao && <Button size="sm" variant="outline" onClick={() => { setEdicao({ nome: "", ids: [], atuais: [] }); setFiltro(""); }} data-testid="sv-novo-grupo"><Plus className="mr-1 size-3.5" /> Novo grupo</Button>}
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">Junte as variações do mesmo serviço do catálogo com um nome só (ex.: "Alinhamento" = de utilitário, de passeio, de van). A análise e as regras de retorno passam a usar o grupo.</p>
          {grupos.length === 0 && <p className="text-sm text-muted-foreground">Nenhum grupo ainda.</p>}
          <div className="grid gap-2 md:grid-cols-2" data-testid="sv-grupos">
            {grupos.map((g) => (
              <div key={g.id} className="rounded-md border p-2" data-testid="sv-grupo">
                <div className="flex items-center gap-2">
                  <p className="flex-1 font-medium">{g.nome} <span className="text-xs text-muted-foreground">· {g.itens.length} serviço(s)</span></p>
                  {ehGestao && <>
                    <Button size="sm" variant="ghost" className="h-7" aria-label="Editar grupo" onClick={() => { setEdicao({ id: g.id, nome: g.nome, ids: g.itens.map((i) => i.servico_id), atuais: g.itens.map((i) => i.servico_id) }); setFiltro(""); }}><Pencil className="size-3.5" /></Button>
                    <Button size="sm" variant="ghost" className="h-7" aria-label="Desativar grupo" onClick={() => {
                      if (window.confirm(`Desativar o grupo "${g.nome}"? Os serviços ficam soltos de novo. Regras ligadas a ele passam a usar a lista de serviços salva nelas.`))
                        void executar(() => desativarGrupo(g.id), "Grupo desativado.");
                    }}><X className="size-3.5" /></Button>
                  </>}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">{g.itens.map((i) => <span key={i.servico_id} className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{i.nome}</span>)}</div>
              </div>
            ))}
          </div>

          {edicao && (
            <div className="space-y-2 rounded-md border border-primary/40 p-3" data-testid="sv-edicao">
              <p className="text-sm font-medium">{edicao.id ? "Editar grupo" : "Novo grupo"}</p>
              <div className="space-y-1"><Label htmlFor="sv-nome">Nome do grupo</Label>
                <Input id="sv-nome" maxLength={60} placeholder="Ex.: Alinhamento" value={edicao.nome} onChange={(e) => setEdicao({ ...edicao, nome: e.target.value })} /></div>
              <Input placeholder="Buscar no catálogo (ex.: alinhamento)" value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Buscar no catálogo" />
              {edicao.ids.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {edicao.ids.map((id) => (
                    <span key={id} className="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs">
                      {catalogo.data?.find((x) => x.id === id)?.nome ?? "…"}
                      <button type="button" aria-label="Tirar serviço" onClick={() => setEdicao({ ...edicao, ids: edicao.ids.filter((x) => x !== id) })}><X className="size-3" /></button>
                    </span>
                  ))}
                </div>
              )}
              <div className="max-h-52 overflow-y-auto rounded-md border p-1" data-testid="sv-catalogo">
                {(catalogo.data ?? []).filter((s) => !filtro || semAcento(s.nome).includes(semAcento(filtro))).slice(0, 200).map((s) => {
                  const outro = grupoDoServico.get(s.id);
                  const bloqueado = !!outro && outro.id !== edicao.id;
                  const marcado = edicao.ids.includes(s.id);
                  return (
                    <label key={s.id} className={`flex items-center gap-2 rounded px-1.5 py-1 text-sm ${bloqueado ? "opacity-50" : "cursor-pointer hover:bg-muted"}`}>
                      <input type="checkbox" disabled={bloqueado} checked={marcado} onChange={() => setEdicao({ ...edicao, ids: marcado ? edicao.ids.filter((x) => x !== s.id) : [...edicao.ids, s.id].slice(0, 50) })} />
                      {s.nome}{bloqueado && <span className="text-[11px] text-muted-foreground">(no grupo {outro!.nome})</span>}
                    </label>
                  );
                })}
              </div>
              <div className="flex gap-2"><Button onClick={salvarEdicao} data-testid="sv-salvar-grupo">Salvar grupo</Button><Button variant="ghost" onClick={() => setEdicao(null)}>Cancelar</Button></div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* sugestões */}
      {ehGestao && sugestoes.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Sparkles className="size-4 text-primary" /> Sugestões de grupo</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-muted-foreground">Serviços do catálogo com nomes parecidos. Confira antes de criar: desmarque o que não é o mesmo serviço (ex.: junta homocinética e junta de cárter não são o mesmo).</p>
            <div className="grid gap-2 md:grid-cols-2" data-testid="sv-sugestoes">
              {sugestoes.slice(0, 12).map((s) => {
                const aberta = abertas[s.palavra];
                const nomePadrao = s.palavra.charAt(0) + s.palavra.slice(1).toLowerCase();
                return (
                  <div key={s.palavra} className="rounded-md border p-2" data-testid="sv-sugestao">
                    <div className="flex items-center gap-2">
                      <p className="flex-1 text-sm font-medium">{nomePadrao} <span className="text-xs text-muted-foreground">· {s.servicos.length} serviços · {s.usos} usos</span></p>
                      {!aberta && <Button size="sm" variant="outline" className="h-7" onClick={() => setAbertas({ ...abertas, [s.palavra]: { nome: nomePadrao, ids: s.servicos.map((x) => x.id) } })}>Revisar</Button>}
                    </div>
                    {!aberta && <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{s.servicos.map((x) => x.nome).join(" · ")}</p>}
                    {aberta && (
                      <div className="mt-2 space-y-2">
                        <Input aria-label="Nome do grupo sugerido" maxLength={60} value={aberta.nome} onChange={(e) => setAbertas({ ...abertas, [s.palavra]: { ...aberta, nome: e.target.value } })} />
                        <div className="max-h-40 overflow-y-auto">
                          {s.servicos.map((x) => {
                            const m = aberta.ids.includes(x.id);
                            return (
                              <label key={x.id} className="flex cursor-pointer items-center gap-2 py-0.5 text-sm">
                                <input type="checkbox" checked={m} onChange={() => setAbertas({ ...abertas, [s.palavra]: { ...aberta, ids: m ? aberta.ids.filter((i) => i !== x.id) : [...aberta.ids, x.id] } })} />
                                {x.nome} <span className="text-[11px] text-muted-foreground">({x.usos})</span>
                              </label>
                            );
                          })}
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" data-testid="sv-criar-sugerido" onClick={async () => {
                            await executar(() => salvarGrupo(config!.filial_id!, { nome: aberta.nome, servicoIds: aberta.ids }), "Grupo criado.");
                            const { [s.palavra]: _fora, ...resto } = abertas; setAbertas(resto);
                          }}>Criar grupo</Button>
                          <Button size="sm" variant="ghost" onClick={() => { const { [s.palavra]: _fora, ...resto } = abertas; setAbertas(resto); }}>Cancelar</Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ignorados */}
      {ignorados.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Ignorados na análise</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2" data-testid="sv-ignorados">
            {ignorados.map((i) => (
              <span key={i.servico_id} className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs">
                {i.nome}
                {ehGestao && <button type="button" className="ml-1 underline" onClick={() => executar(() => voltarAConsiderar(i.servico_id), "Serviço voltou para a análise.")}>voltar a considerar</button>}
              </span>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
