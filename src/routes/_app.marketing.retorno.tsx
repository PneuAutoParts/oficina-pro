// FEAT-MKT-002 — Marketing > Retorno de clientes: regras por empresa (revisão por serviço, orçamento recusado, cliente inativo),
// fila de quem contatar agora (um por vez pelo WhatsApp), descartar, e resultado (quantos voltaram em até 60 dias e quanto geraram).
import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, BookOpen, Layers, MessageCircle, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import {
  registrarEnvio, removerRegra, salvarRegra, useCandidatos, useContagemCandidatos, useInvalidarRetorno, useRegrasRetorno, useResultadosRetorno,
  type Candidato, type RegraRetorno,
} from "@/hooks/useRetorno";
import { useGruposServico } from "@/hooks/useServicoGrupos";
import { enviarCampanhaMeta, lerModeloCampanha, lerWhatsappConfig, metaPronta, useModelosMeta, valoresModelo } from "@/hooks/useWhatsapp";
import { ddiEmpresa, telefoneWhatsapp } from "@/lib/compartilhar";
import { formatCurrency } from "@/lib/format";
import { TIPOS_RETORNO, VARIAVEIS_RETORNO, dataNoFuso, fusoEmpresa, lerMarketingConfig, montarMensagemRetorno, type TipoRetorno } from "@/lib/marketing";
import { supabase } from "@/lib/supabase";

type BuscaRetorno = { novo?: "servico" | "novo" | undefined; publico?: "pf" | "pj" | undefined; ate?: number | undefined; grupo?: string | undefined; servico?: string | undefined; dias?: number | undefined; km?: number | undefined; nome?: string | undefined; editar?: string | undefined };
const txt = (v: unknown) => (typeof v === "string" && v ? v.slice(0, 80) : undefined);
export const Route = createFileRoute("/_app/marketing/retorno")({
  // vindo de "Serviços que voltam": ?novo=servico&grupo=…&servico=…&dias=…&nome=…  ou  ?editar=<regra>&dias=…
  validateSearch: (s: Record<string, unknown>): BuscaRetorno => {
    const dias = Number(s["dias"]);
    const km = Number(s["km"]);
    return {
      novo: s["novo"] === "servico" ? "servico" : s["novo"] === "novo" ? "novo" : undefined,
      publico: s["publico"] === "pf" || s["publico"] === "pj" ? s["publico"] : undefined,
      ate: Number.isFinite(Number(s["ate"])) && Number(s["ate"]) > 1 && Number(s["ate"]) <= 3650 ? Math.round(Number(s["ate"])) : undefined, grupo: txt(s["grupo"]), servico: txt(s["servico"]),
      dias: Number.isFinite(dias) && dias >= 1 && dias <= 3650 ? Math.round(dias) : undefined, nome: txt(s["nome"]), editar: txt(s["editar"]),
      km: Number.isFinite(km) && km >= 500 && km <= 200000 ? Math.round(km) : undefined,
    };
  },
  component: RetornoPage,
});

const GESTAO = ["super_admin", "gerencial", "gestor"];
const MSG_GRUPO = "Olá, {nome}! Aqui é da {oficina}. Já faz {dias} dias do último serviço de {grupo} do seu {veiculo} ({placa}). Que tal agendar?";
/** mensagem padrão da regra por km: sem número, para ler bem também quando o veículo entra pelo prazo em dias */
const MSG_KM = "Olá, {nome}! Aqui é da {oficina}. Pelo tanto que o seu {veiculo} ({placa}) roda, já está na hora de fazer {grupo} de novo. Vamos agendar?";
const MENSAGENS_PADRAO = [...TIPOS_RETORNO.map((t) => t.mensagem), MSG_GRUPO];
type Edicao = { id?: string; tipo: TipoRetorno; nome: string; servico_id: string | null; servico_ids: string[] | null; grupo_id: string | null; km_intervalo: number | null; publico: "pf" | "pj" | null; dias_max: number | null; meta_template: unknown; dias: number; repetir_dias: number; mensagem: string; ativo: boolean };

function RetornoPage() {
  const { role } = useAuth();
  const ehGestao = GESTAO.includes(role ?? "");
  const { config } = useConfigOficina();
  const ddi = ddiEmpresa(config);
  const saudacao = lerMarketingConfig(config?.marketing_config).pesquisa.saudacao;
  const fuso = fusoEmpresa(config);
  const { data: regras = [] } = useRegrasRetorno();
  const { data: contagem = {} } = useContagemCandidatos(regras);
  const invalidar = useInvalidarRetorno();
  const ativas = regras.filter((r) => r.ativo);
  const [selId, setSelId] = useState<string | null>(null);
  const sel = ativas.find((r) => r.id === selId) ?? ativas[0] ?? null;
  const { data: candidatos = [], isLoading } = useCandidatos(sel?.id ?? null);
  const [soTel, setSoTel] = useState(true);
  const lista = useMemo(() => candidatos.filter((c) => !soTel || !!telefoneWhatsapp(c.telefone, ddi)), [candidatos, soTel, ddi]);
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [ini, setIni] = useState(dataNoFuso(new Date(Date.now() - 89 * 86400000), fuso));
  const [fim, setFim] = useState(dataNoFuso(new Date(), fuso));
  const { data: resultados = [] } = useResultadosRetorno(ini, fim);
  const servicos = useQuery({
    queryKey: ["catalogo-servicos-retorno"],
    enabled: (!!edicao && edicao.tipo === "servico") || regras.some((r) => (r.servico_ids?.length ?? 0) > 1),
    queryFn: async () => {
      const { data } = await supabase.from("catalogo_servicos").select("id,nome").eq("ativo", true).order("nome").limit(2000);
      return (data ?? []) as Array<{ id: string; nome: string }>;
    },
  });
  const [filtroServ, setFiltroServ] = useState("");
  const { data: grupos = [] } = useGruposServico();
  const nomeGrupo = (id: string | null | undefined) => grupos.find((g) => g.id === id)?.nome ?? null;
  const busca = Route.useSearch();
  const navigate = useNavigate();
  const aplicouBusca = useRef(false);
  useEffect(() => {
    if (aplicouBusca.current || !ehGestao) return;
    if (busca.editar) {
      const r = regras.find((x) => x.id === busca.editar);
      if (!r) return;
      setEdicao({ ...r, servico_ids: r.servico_ids ?? (r.servico_id ? [r.servico_id] : null), dias: busca.dias ?? r.dias, km_intervalo: busca.km ?? r.km_intervalo });
    } else if (busca.novo === "novo") {
      const m = TIPOS_RETORNO.find((x) => x.id === "novo")!;
      setEdicao({ tipo: "novo", nome: busca.nome ?? m.nome, grupo_id: null, km_intervalo: null, publico: busca.publico ?? null, dias_max: busca.ate ?? null, meta_template: null, servico_ids: null, servico_id: null,
        dias: busca.dias ?? m.dias, repetir_dias: m.repetir, mensagem: m.mensagem, ativo: true });
    } else if (busca.novo === "servico") {
      if (busca.grupo && !grupos.length) return; // espera os grupos carregarem
      const m = TIPOS_RETORNO.find((x) => x.id === "servico")!;
      const g = grupos.find((x) => x.id === busca.grupo);
      setEdicao({ tipo: "servico", nome: busca.nome ?? m.nome, grupo_id: g?.id ?? null, km_intervalo: busca.km ?? null, publico: null, dias_max: null, meta_template: null,
        servico_ids: g ? g.itens.map((i) => i.servico_id) : busca.servico ? [busca.servico] : null, servico_id: null,
        dias: busca.dias ?? m.dias, repetir_dias: m.repetir,
        mensagem: busca.km ? MSG_KM : g ? MSG_GRUPO : m.mensagem, ativo: true });
    } else return;
    aplicouBusca.current = true;
    void navigate({ to: "/marketing/retorno", search: {}, replace: true });
    setTimeout(() => document.querySelector("[data-testid=rt-edicao]")?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
  }, [busca, regras, grupos, ehGestao, navigate]);

  const msg = (r: RegraRetorno, c: Candidato) => montarMensagemRetorno(r.mensagem, {
    nome: c.cliente, tipo: c.tipo_pessoa, saudacao, veiculo: c.veiculo, placa: c.placa,
    servico: c.detalhe, grupo: nomeGrupo(r.grupo_id), kmRodados: c.km_rodados, kmEstimado: c.km_estimado, dias: c.dias, data: c.referencia_em, oficina: config?.nome_oficina,
  });
  // FEAT-CRM-002: com a API oficial da Meta conectada e a campanha ligada a um modelo aprovado, envia direto pelo sistema
  const wa = lerWhatsappConfig(config?.whatsapp_config);
  const apiOficial = metaPronta(wa);
  const { data: modelosMeta = [] } = useModelosMeta(apiOficial);
  const modeloSel = sel ? lerModeloCampanha(sel.meta_template) : null;
  const [enviandoApi, setEnviandoApi] = useState<string | null>(null);
  const dadosMsg = (r: RegraRetorno, c: Candidato) => ({
    nome: c.cliente, tipo: c.tipo_pessoa, saudacao, veiculo: c.veiculo, placa: c.placa, servico: c.detalhe, grupo: nomeGrupo(r.grupo_id),
    kmRodados: c.km_rodados, kmEstimado: c.km_estimado, dias: c.dias, data: c.referencia_em, oficina: config?.nome_oficina,
  });
  const agir = async (c: Candidato, acao: "enviado" | "descartado") => {
    if (!sel || !config?.filial_id) return;
    if (acao === "enviado" && apiOficial && modeloSel) {
      const tel = telefoneWhatsapp(c.telefone, ddi);
      if (!tel) { toast.error("Cliente sem celular válido."); return; }
      const chave = `${c.cliente_id}-${c.referencia_id}`;
      setEnviandoApi(chave);
      const valores = valoresModelo(modeloSel, (v) => montarMensagemRetorno(v, dadosMsg(sel, c)));
      const texto = modelosMeta.find((m) => m.nome === modeloSel.nome && m.idioma === modeloSel.idioma)?.texto ?? null;
      const r = await enviarCampanhaMeta({ modelo: modeloSel, textoModelo: texto, telefone: tel, valores, regraId: sel.id, clienteId: c.cliente_id, veiculoId: c.veiculo_id, referenciaId: c.referencia_id });
      setEnviandoApi(null);
      if (r.ok) { toast.success(`Enviado pela API oficial para ${c.cliente}.`); await invalidar(); }
      else toast.error(`A Meta não aceitou: ${r.erro ?? "erro"}`);
      return;
    }
    if (acao === "enviado") {
      const tel = telefoneWhatsapp(c.telefone, ddi);
      window.open(`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(msg(sel, c))}`, "_blank", "noopener");
      if (!tel) toast.info("Cliente sem celular válido: escolha o contato no WhatsApp.");
    }
    try { await registrarEnvio(config.filial_id, sel.id, c, acao); await invalidar(); }
    catch (e) { toast.error((e as Error).message); }
  };
  const salvar = async () => {
    if (!edicao || !config?.filial_id) return;
    if (!edicao.nome.trim()) { toast.error("Dê um nome à regra."); return; }
    const g = edicao.tipo === "servico" && edicao.grupo_id ? grupos.find((x) => x.id === edicao.grupo_id) : undefined;
    if (g) edicao.servico_ids = g.itens.map((i) => i.servico_id);
    if (edicao.tipo === "servico" && !(edicao.servico_ids?.length)) { toast.error(g ? "O grupo está vazio: adicione serviços a ele em Serviços que voltam." : "Marque ao menos um serviço do catálogo."); return; }
    if (edicao.mensagem.trim().length < 10) { toast.error("Escreva a mensagem."); return; }
    try { await salvarRegra(config.filial_id, edicao); toast.success("Regra salva."); setEdicao(null); await invalidar(); }
    catch (e) { toast.error((e as Error).message); }
  };
  const novo = (t: TipoRetorno) => {
    const m = TIPOS_RETORNO.find((x) => x.id === t)!;
    setEdicao({ tipo: t, nome: m.nome, servico_id: null, servico_ids: null, grupo_id: null, km_intervalo: null, publico: null, dias_max: null, meta_template: null, dias: m.dias, repetir_dias: m.repetir, mensagem: m.mensagem, ativo: true });
    setFiltroServ("");
  };
  const exemplo = edicao ? montarMensagemRetorno(edicao.mensagem, { nome: "MARIA APARECIDA SILVA", saudacao, veiculo: "FIAT DUCATO", placa: "ABC1D23",
    servico: edicao.tipo === "servico" ? (servicos.data?.find((s) => s.id === edicao.servico_ids?.[0])?.nome ?? "serviço") : "Troca de pastilhas", grupo: nomeGrupo(edicao.grupo_id), kmRodados: edicao.km_intervalo ? edicao.km_intervalo + 800 : null, kmEstimado: edicao.km_intervalo ? 152300 : null, dias: edicao.dias, data: new Date(Date.now() - edicao.dias * 86400000).toISOString(), oficina: config?.nome_oficina }) : "";

  return (
    <div className="space-y-4">
      <MarketingNav />
      <PageHeader title="Campanhas e retorno" description="Quem chamar agora: revisão vencida, orçamento recusado, cliente novo que não voltou e clientes sumidos. Envio um por vez pelo WhatsApp e resultado de quem voltou."
        action={<div className="flex gap-2">
          <Button asChild variant="outline"><Link to="/marketing/servicos-que-voltam"><BarChart3 className="mr-1 size-4" /> Serviços que voltam</Link></Button>
          <Button asChild variant="outline"><Link to="/marketing/como-funciona"><BookOpen className="mr-1 size-4" /> Como funciona</Link></Button>
        </div>} />

      {/* regras */}
      <div className="flex flex-wrap items-center gap-2" data-testid="rt-regras">
        {ativas.map((r) => (
          <Button key={r.id} size="sm" variant={sel?.id === r.id ? "default" : "outline"} onClick={() => setSelId(r.id)} data-testid="rt-regra">
            {r.nome} <span className="ml-1.5 rounded-full bg-background/20 px-1.5 text-[11px]">{contagem[r.id] ?? "…"}</span>
          </Button>
        ))}
        {ativas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma regra ativa.{ehGestao ? " Crie a primeira abaixo." : " A gestão cria as regras."}</p>}
      </div>

      {ehGestao && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Regras da oficina</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {TIPOS_RETORNO.map((t) => <Button key={t.id} size="sm" variant="outline" onClick={() => novo(t.id)} data-testid={`rt-novo-${t.id}`}><Plus className="mr-1 size-3.5" /> {t.nome}</Button>)}
            </div>
            {regras.length > 0 && (
              <div className="divide-y rounded-md border text-sm">
                {regras.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-2 p-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{r.nome}{!r.ativo && <span className="ml-2 text-xs text-muted-foreground">(desativada)</span>}</p>
                      <p className="text-xs text-muted-foreground">
                        {TIPOS_RETORNO.find((t) => t.id === r.tipo)?.nome}{r.grupo_id && nomeGrupo(r.grupo_id) ? ` · grupo ${nomeGrupo(r.grupo_id)} (${grupos.find((g) => g.id === r.grupo_id)?.itens.length ?? 0} serviços)` : r.catalogo_servicos?.nome ? ` · ${r.catalogo_servicos.nome}${(r.servico_ids?.length ?? 1) > 1 ? ` + ${(r.servico_ids?.length ?? 1) - 1} variação(ões)` : ""}` : ""} {r.publico ? ` · ${r.publico === "pj" ? "empresas" : "pessoa física"}` : ""} · {r.tipo === "novo" ? `${r.dias_max ? `de ${r.dias} a ${r.dias_max}` : `${r.dias}+`} dias sem voltar` : r.km_intervalo ? `a cada ${r.km_intervalo.toLocaleString("pt-BR")} km (pelo ritmo de cada veículo) ou no máximo ${r.dias} dias` : `depois de ${r.dias} dias`} · não repete por {r.repetir_dias} dias
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => setEdicao({ ...r, servico_ids: r.servico_ids ?? (r.servico_id ? [r.servico_id] : null) })} aria-label="Editar regra"><Pencil className="size-4" /></Button>
                    <Button size="sm" variant="ghost" aria-label="Remover regra" onClick={async () => { if (window.confirm(`Remover a regra "${r.nome}"? O histórico de envios fica guardado.`)) { await removerRegra(r.id); await invalidar(); } }}><X className="size-4" /></Button>
                  </div>
                ))}
              </div>
            )}
            {edicao && (
              <div className="space-y-3 rounded-md border border-primary/40 p-3" data-testid="rt-edicao">
                <p className="text-sm font-medium">{edicao.id ? "Editar regra" : "Nova regra"} · {TIPOS_RETORNO.find((t) => t.id === edicao.tipo)?.nome}</p>
                <p className="text-xs text-muted-foreground">{TIPOS_RETORNO.find((t) => t.id === edicao.tipo)?.explica}</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1 sm:col-span-3"><Label htmlFor="rt-nome">Nome</Label><Input id="rt-nome" maxLength={80} value={edicao.nome} onChange={(e) => setEdicao({ ...edicao, nome: e.target.value })} /></div>
                  {edicao.tipo === "servico" && (
                    <div className="space-y-1 sm:col-span-3">
                      <Label htmlFor="rt-grupo">Grupo de serviço</Label>
                      <select id="rt-grupo" data-testid="rt-grupo" className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={edicao.grupo_id ?? ""}
                        onChange={(e) => {
                          const g = grupos.find((x) => x.id === e.target.value);
                          setEdicao({ ...edicao, grupo_id: g?.id ?? null, servico_ids: g ? g.itens.map((i) => i.servico_id) : edicao.servico_ids, nome: !edicao.id && g && (!edicao.nome || edicao.nome === TIPOS_RETORNO[0]!.nome) ? g.nome : edicao.nome });
                        }}>
                        <option value="">— Sem grupo: escolher serviços avulsos —</option>
                        {grupos.map((g) => <option key={g.id} value={g.id}>{g.nome} ({g.itens.length} serviços)</option>)}
                      </select>
                      {edicao.grupo_id && (
                        <div className="space-y-1 rounded-md bg-muted/40 p-2">
                          <div className="flex flex-wrap gap-1">{grupos.find((g) => g.id === edicao.grupo_id)?.itens.map((i) => <span key={i.servico_id} className="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs"><Layers className="size-3" />{i.nome}</span>)}</div>
                          <p className="text-[11px] text-muted-foreground">A regra acompanha o grupo: serviço que entrar ou sair do grupo vale para a regra na hora. <Link to="/marketing/servicos-que-voltam" className="underline">Editar grupos</Link></p>
                        </div>
                      )}
                    </div>
                  )}
                  {edicao.tipo === "servico" && !edicao.grupo_id && (
                    <div className="space-y-1 sm:col-span-3">
                      <Label htmlFor="rt-serv-busca">Serviços do catálogo</Label>
                      <Input id="rt-serv-busca" placeholder="Buscar serviço (ex.: óleo)" value={filtroServ} onChange={(e) => setFiltroServ(e.target.value)} />
                      {(edicao.servico_ids?.length ?? 0) > 0 && (
                        <div className="flex flex-wrap gap-1" data-testid="rt-servicos-escolhidos">
                          {edicao.servico_ids!.map((id) => (
                            <span key={id} className="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs">
                              {servicos.data?.find((x) => x.id === id)?.nome ?? "…"}
                              <button type="button" aria-label="Tirar serviço" onClick={() => setEdicao({ ...edicao, servico_ids: edicao.servico_ids!.filter((x) => x !== id) })}><X className="size-3" /></button>
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="max-h-44 overflow-y-auto rounded-md border p-1" data-testid="rt-servico">
                        {(servicos.data ?? []).filter((s) => !filtroServ || s.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(filtroServ.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase())).slice(0, 200)
                          .map((s) => {
                            const marcado = edicao.servico_ids?.includes(s.id) ?? false;
                            return (
                              <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-muted">
                                <input type="checkbox" checked={marcado} onChange={() => {
                                  const atual = edicao.servico_ids ?? [];
                                  const ids = marcado ? atual.filter((x) => x !== s.id) : [...atual, s.id].slice(0, 50);
                                  setEdicao({ ...edicao, servico_ids: ids, nome: edicao.id || atual.length ? edicao.nome : `Revisão: ${s.nome}`.slice(0, 80) });
                                }} />
                                {s.nome}
                              </label>
                            );
                          })}
                      </div>
                      <p className="text-[11px] text-muted-foreground">Marque todas as variações do mesmo serviço no catálogo (ex.: alinhamento de utilitário, de passeio, de van).</p>
                    </div>
                  )}
                  {edicao.tipo === "servico" && (
                    <div className="space-y-1 sm:col-span-3 rounded-md border border-dashed p-2">
                      <label className="flex items-center gap-2 text-sm font-medium">
                        <Switch checked={edicao.km_intervalo != null} data-testid="rt-usar-km"
                          onCheckedChange={(v) => setEdicao({ ...edicao, km_intervalo: v ? (edicao.km_intervalo ?? 10000) : null,
                            mensagem: v && MENSAGENS_PADRAO.includes(edicao.mensagem) ? MSG_KM : edicao.mensagem })} />
                        Lembrar pela quilometragem de cada veículo
                      </label>
                      {edicao.km_intervalo != null && (
                        <div className="flex flex-wrap items-end gap-3">
                          <div className="space-y-1"><Label htmlFor="rt-km">Repetir a cada (km)</Label>
                            <Input id="rt-km" type="number" min={500} max={200000} step={500} className="w-36" value={edicao.km_intervalo}
                              onChange={(e) => setEdicao({ ...edicao, km_intervalo: Math.min(200000, Math.max(500, Number(e.target.value) || 500)) })} /></div>
                          <p className="flex-1 text-[11px] text-muted-foreground">O sistema calcula quanto cada veículo roda por mês com o km anotado nas OS anteriores e chama quando ele rodou esse intervalo desde o serviço. O prazo em dias abaixo vira o <b>limite máximo</b> e vale também para veículos sem histórico de km.</p>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="space-y-1"><Label htmlFor="rt-dias">{edicao.tipo === "inativo" ? "Sem OS há (dias)" : edicao.tipo === "novo" ? "Não voltou há (dias)" : edicao.tipo === "recusado" ? "Recusado há (dias)" : edicao.km_intervalo != null ? "Ou no máximo a cada (dias)" : "Repetir a cada (dias)"}</Label>
                    <Input id="rt-dias" type="number" min={1} max={3650} value={edicao.dias} onChange={(e) => setEdicao({ ...edicao, dias: Math.min(3650, Math.max(1, Number(e.target.value) || 1)) })} /></div>
                  <div className="space-y-1"><Label htmlFor="rt-rep">Não chamar de novo por (dias)</Label>
                    <Input id="rt-rep" type="number" min={1} max={3650} value={edicao.repetir_dias} onChange={(e) => setEdicao({ ...edicao, repetir_dias: Math.min(3650, Math.max(1, Number(e.target.value) || 1)) })} /></div>
                  {edicao.tipo === "novo" && (
                    <div className="space-y-1"><Label htmlFor="rt-dias-max">Até (dias) — opcional</Label>
                      <Input id="rt-dias-max" data-testid="rt-dias-max" type="number" min={edicao.dias + 1} max={3650} placeholder="sem limite" value={edicao.dias_max ?? ""}
                        onChange={(e) => setEdicao({ ...edicao, dias_max: e.target.value ? Math.min(3650, Math.max(edicao.dias + 1, Number(e.target.value) || 0)) : null })} />
                      <p className="text-[11px] text-muted-foreground">Use faixas (ex.: 30–89, 90–179, 180+) para o mesmo cliente não receber várias mensagens.</p></div>
                  )}
                  {(edicao.tipo === "novo" || edicao.tipo === "inativo") && (
                    <div className="space-y-1"><Label htmlFor="rt-publico">Público</Label>
                      <select id="rt-publico" data-testid="rt-publico" className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={edicao.publico ?? ""}
                        onChange={(e) => setEdicao({ ...edicao, publico: e.target.value === "pf" || e.target.value === "pj" ? e.target.value : null })}>
                        <option value="">Todos</option><option value="pf">Pessoa física</option><option value="pj">Empresas (frota)</option>
                      </select></div>
                  )}
                  <label className="flex items-end gap-2 pb-2 text-sm"><Switch checked={edicao.ativo} onCheckedChange={(v) => setEdicao({ ...edicao, ativo: v })} /> Ativa</label>
                  <div className="space-y-1 sm:col-span-3">
                    <Label htmlFor="rt-msg">Mensagem</Label>
                    <Textarea id="rt-msg" rows={3} maxLength={800} value={edicao.mensagem} onChange={(e) => setEdicao({ ...edicao, mensagem: e.target.value })} />
                    <p className="text-[11px] text-muted-foreground">Variáveis: {VARIAVEIS_RETORNO.map((v) => v.v).join(" · ")}{edicao.km_intervalo != null && " · {km_rodados} fica vazio quando o veículo entra pelo prazo em dias"}</p>
                    <p className="rounded-md bg-emerald-900/30 p-2 text-sm" data-testid="rt-previa">{exemplo}</p>
                  </div>
                  {wa.provedor === "meta" && (
                    <div className="space-y-2 rounded-md border border-dashed p-2 sm:col-span-3" data-testid="rt-modelo-meta">
                      <p className="text-sm font-medium">Envio pela API oficial da Meta (opcional)</p>
                      <p className="text-[11px] text-muted-foreground">Fora da janela de 24 h a Meta só aceita modelo aprovado. Escolha o modelo desta campanha e diga qual informação entra em cada {"{{n}}"} do modelo. Sem modelo, o envio continua abrindo o WhatsApp com a mensagem acima.</p>
                      {!apiOficial && <p className="text-[11px] text-warning-soft">Conecte e teste a API em Configurações &gt; WhatsApp para listar os modelos.</p>}
                      {apiOficial && (() => {
                        const atual = lerModeloCampanha(edicao.meta_template);
                        const aprovados = modelosMeta.filter((m) => m.status === "APPROVED");
                        const mm = aprovados.find((m) => atual && m.nome === atual.nome && m.idioma === atual.idioma);
                        return (
                          <div className="flex flex-wrap items-end gap-2">
                            <select aria-label="Modelo da Meta" data-testid="rt-modelo-select" className="h-9 min-w-56 rounded-md border bg-background px-2 text-sm" value={atual ? `${atual.nome}|${atual.idioma}` : ""}
                              onChange={(e) => {
                                const m = aprovados.find((x) => `${x.nome}|${x.idioma}` === e.target.value);
                                setEdicao({ ...edicao, meta_template: m ? { nome: m.nome, idioma: m.idioma, params: Array.from({ length: m.params }, (_, i) => ["nome", "veiculo", "dias", "placa"][i] ?? "oficina") } : null });
                              }}>
                              <option value="">Sem modelo (abre o WhatsApp)</option>
                              {aprovados.map((m) => <option key={`${m.nome}|${m.idioma}`} value={`${m.nome}|${m.idioma}`}>{m.nome} ({m.idioma})</option>)}
                            </select>
                            {atual?.params.map((v, i) => (
                              <label key={i} className="text-xs">{`{{${i + 1}}}`}
                                <select className="ml-1 h-9 rounded-md border bg-background px-1 text-sm" value={v}
                                  onChange={(e) => { const p = [...atual.params]; p[i] = e.target.value; setEdicao({ ...edicao, meta_template: { ...atual, params: p } }); }}>
                                  {VARIAVEIS_RETORNO.map((x) => <option key={x.v} value={x.v.slice(1, -1)}>{x.v}</option>)}
                                </select>
                              </label>
                            ))}
                            {mm && <p className="w-full rounded bg-emerald-900/30 p-2 text-sm">{mm.texto}</p>}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
                <div className="flex gap-2"><Button onClick={salvar} data-testid="rt-salvar">Salvar regra</Button><Button variant="ghost" onClick={() => setEdicao(null)}>Cancelar</Button></div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* fila */}
      {sel && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <CardTitle className="text-base">{sel.nome}: chamar agora</CardTitle>
            <label className="flex items-center gap-2 text-sm"><Switch checked={soTel} onCheckedChange={setSoTel} /> Só com celular</label>
          </CardHeader>
          <CardContent>
            <div className="divide-y rounded-md border" data-testid="rt-lista">
              {isLoading && <p className="p-3 text-sm text-muted-foreground">Carregando…</p>}
              {!isLoading && lista.length === 0 && <p className="p-3 text-sm text-muted-foreground">Ninguém para chamar nesta regra agora.</p>}
              {lista.slice(0, 200).map((c) => (
                <div key={`${c.cliente_id}-${c.referencia_id}`} className="flex flex-wrap items-center gap-2 p-2.5 text-sm" data-testid="rt-item">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{c.cliente} <span className="font-normal text-muted-foreground">· {c.placa ?? ""} {c.veiculo ?? ""}</span></p>
                    <p className="text-xs text-muted-foreground">
                      {c.detalhe ? `${c.detalhe} · ` : ""}{c.valor ? `${formatCurrency(c.valor)} · ` : ""}há {c.dias} dias ({c.referencia_em ? new Date(c.referencia_em).toLocaleDateString("pt-BR") : "—"})
                    </p>
                    {sel.km_intervalo != null && (
                      <p className="text-xs" data-testid="rt-km-info">
                        {c.km_rodados != null
                          ? <span className={c.km_rodados >= sel.km_intervalo ? "text-warning-soft" : "text-muted-foreground"}>rodou ~{(Math.round(c.km_rodados / 100) * 100).toLocaleString("pt-BR")} km desde o serviço · ritmo ~{(c.km_ritmo_mes ?? 0).toLocaleString("pt-BR")} km/mês</span>
                          : <span className="text-muted-foreground">entrou pelo prazo máximo de {sel.dias} dias (sem estimativa de km)</span>}
                      </p>
                    )}
                  </div>
                  <Button size="sm" onClick={() => agir(c, "enviado")} data-testid="rt-enviar" disabled={enviandoApi === `${c.cliente_id}-${c.referencia_id}`}>
                    <MessageCircle className="mr-1 size-4" /> {apiOficial && modeloSel ? "Enviar pela API oficial" : "Enviar no WhatsApp"}</Button>
                  <Button size="sm" variant="ghost" onClick={() => agir(c, "descartado")} title="Tirar da lista (não chamar agora)">Descartar</Button>
                </div>
              ))}
            </div>
            {lista.length > 200 && <p className="mt-1 text-xs text-muted-foreground">Mostrando 200 de {lista.length}. Conforme envia, os próximos aparecem.</p>}
            <p className="mt-2 text-xs text-muted-foreground">Quem foi chamado ou descartado sai da lista e só volta depois de {sel.repetir_dias} dias, se ainda não tiver voltado à oficina.</p>
          </CardContent>
        </Card>
      )}

      {/* resultados */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-2 pb-2">
          <CardTitle className="text-base">Resultado (cliente voltou em até 60 dias)</CardTitle>
          <div className="flex items-end gap-2">
            <div className="space-y-1"><Label htmlFor="rt-ini" className="text-xs">Enviados de</Label><Input id="rt-ini" type="date" className="h-8 w-36" value={ini} max={fim} onChange={(e) => setIni(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="rt-fim" className="text-xs">até</Label><Input id="rt-fim" type="date" className="h-8 w-36" value={fim} min={ini} onChange={(e) => setFim(e.target.value)} /></div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="rt-resultados">
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-1">Regra</th><th className="py-1 text-right">Enviados</th><th className="py-1 text-right">Voltaram</th><th className="py-1 text-right">Taxa de retorno</th><th className="py-1 text-right">Receita das OS</th><th className="py-1 text-right">Descartados</th></tr></thead>
            <tbody>
              {resultados.map((r) => (
                <tr key={r.regra_id} className="border-b border-border/50">
                  <td className="py-1">{r.regra}</td><td className="py-1 text-right">{r.enviados}</td><td className="py-1 text-right">{r.voltaram}</td>
                  <td className="py-1 text-right">{r.enviados ? `${Math.round((r.voltaram / r.enviados) * 100)}%` : "—"}</td>
                  <td className="py-1 text-right">{formatCurrency(r.receita)}</td><td className="py-1 text-right">{r.descartados}</td>
                </tr>
              ))}
              {resultados.length === 0 && <tr><td colSpan={6} className="py-3 text-center text-muted-foreground">Nenhum envio no período.</td></tr>}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">“Voltaram”: o cliente abriu uma OS em até 60 dias depois do envio (qualquer serviço). “Receita”: total da primeira OS depois do envio.</p>
        </CardContent>
      </Card>
    </div>
  );
}
