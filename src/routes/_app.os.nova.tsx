// Nova OS — FEAT-OS-ORC-CLI-001 (pedido do dono 2026-12-24): tudo sem sair da tela.
//  - cliente e veículo pelo ClienteVeiculoSeletor (busca por nome/telefone/CPF/placa, cadastro novo com veículo,
//    resumo do cliente, OS em aberto, orçamentos pendentes e últimas visitas do veículo);
//  - entrada: KM (avisa se for menor que o último), previsão de entrega, prioridade, relato do cliente e observações internas;
//  - serviços do catálogo ou avulsos e peças do estoque (com baixa) ou avulsas, com quantidade e valor editáveis;
//  - peças que costumam acompanhar os serviços (kit sugerido), desconto e "Criar e fazer o checklist de entrada".
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, Loader2, Plus, Trash2, Wrench } from "lucide-react";
import { toast } from "sonner";
import { KitSugerido } from "@/components/os/KitSugerido";
import { PecaSeletor } from "@/components/pecas/PecaSeletor";
import { ClienteVeiculoSeletor, type InfoVeiculo } from "@/components/shared/ClienteVeiculoSeletor";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { rateioIgual, salvarResponsaveis, useColaboradores } from "@/hooks/useComissoes";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { criarOS } from "@/hooks/useOrdens";
import { formatCurrency } from "@/lib/format";
import { onlyDigits } from "@/lib/masks";
import { supabase } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const Route = createFileRoute("/_app/os/nova")({
  head: () => ({
    meta: [
      { title: "Nova OS | OficinaCalc Pro" },
      { name: "description", content: "Abertura de ordem de serviço com cliente, veículo, serviços, peças e totais." },
    ],
  }),
  // atalho vindo do cadastro do cliente/veículo: /os/nova?cliente=…&veiculo=…
  validateSearch: (s: Record<string, unknown>): { cliente?: string | undefined; veiculo?: string | undefined } => ({
    cliente: typeof s["cliente"] === "string" && UUID.test(s["cliente"]) ? s["cliente"] : undefined,
    veiculo: typeof s["veiculo"] === "string" && UUID.test(s["veiculo"]) ? s["veiculo"] : undefined,
  }),
  component: NovaOSPage,
});

interface Linha {
  key: string; tipo: "servico" | "peca"; servico_id: string | null; peca_id: string | null; codigo: string | null;
  nome: string; quantidade: number; valor_unitario: number; tempo_estimado: number; fator: number;
}
const chave = () => Math.random().toString(36).slice(2);
const PRIORIDADES = [{ id: "baixa", nome: "Baixa" }, { id: "normal", nome: "Normal" }, { id: "urgente", nome: "Urgente" }] as const;
/** data/hora local para o <input type="datetime-local"> */
const localDT = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

function NovaOSPage() {
  const navigate = useNavigate();
  const busca = Route.useSearch();
  const { config, valorHoraBase } = useConfigOficina();
  const [clienteId, setClienteId] = useState<string | null>(busca.cliente ?? null);
  const [veiculoId, setVeiculoId] = useState<string | null>(busca.veiculo ?? null);
  const [info, setInfo] = useState<InfoVeiculo>({ veiculo: null, ultimoKm: null, osAberta: null });
  const [kmEntrada, setKmEntrada] = useState("");
  const [previsao, setPrevisao] = useState("");
  const [prioridade, setPrioridade] = useState<"baixa" | "normal" | "urgente">("normal");
  const [relato, setRelato] = useState("");
  const [obsInternas, setObsInternas] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [desconto, setDesconto] = useState(0);
  const [abrirServ, setAbrirServ] = useState(false);
  const [abrirPeca, setAbrirPeca] = useState(false);
  const [salvando, setSalvando] = useState<null | "os" | "checklist">(null);
  // FEAT-COM-001: responsáveis já na abertura (padrão: quem está logado é o consultor e vendeu as peças)
  const equipe = useColaboradores();
  const [consultor, setConsultor] = useState("");
  const [vendedor, setVendedor] = useState("");
  const [mecanicos, setMecanicos] = useState<string[]>([]);
  useEffect(() => { if (equipe.eu && !consultor) { setConsultor(equipe.eu.id); setVendedor(equipe.eu.id); } }, [equipe.eu]); // eslint-disable-line react-hooks/exhaustive-deps

  const catalogo = useQuery({
    queryKey: ["catalogo_servicos", "select"],
    queryFn: async () => {
      const { data, error } = await supabase.from("catalogo_servicos").select("id,nome,tempo_padrao,fator_diesel_leve,categoria,valor_venda").eq("ativo", true).order("nome");
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as Array<{ id: string; nome: string; tempo_padrao: number; fator_diesel_leve: number; categoria: string | null; valor_venda: number | null }>;
    },
  });

  const isDiesel = Boolean(info.veiculo?.is_diesel_leve);
  const addServico = (s: { id: string; nome: string; tempo_padrao: number; fator_diesel_leve: number; valor_venda: number | null }) => {
    const fator = isDiesel ? (s.fator_diesel_leve || (config as { fator_diesel_leve?: number } | null)?.fator_diesel_leve || 1) : 1;
    // FEAT-CATALOGO-001: valor de venda do catálogo tem prioridade; senão tempo × valor hora × fator
    const valor = s.valor_venda != null && s.valor_venda > 0 ? s.valor_venda : Number((s.tempo_padrao * valorHoraBase * fator).toFixed(2));
    setLinhas((p) => [...p, { key: chave(), tipo: "servico", servico_id: s.id, peca_id: null, codigo: null, nome: s.nome, quantidade: 1, valor_unitario: valor, tempo_estimado: Number((s.tempo_padrao * fator).toFixed(2)), fator }]);
  };
  const addServicoAvulso = () => setLinhas((p) => [...p, { key: chave(), tipo: "servico", servico_id: null, peca_id: null, codigo: null, nome: "", quantidade: 1, valor_unitario: 0, tempo_estimado: 0, fator: 1 }]);
  const addPeca = (pc: { id: string; nome: string; codigo: string | null; valor_venda: number | null }) =>
    setLinhas((p) => [...p, { key: chave(), tipo: "peca", servico_id: null, peca_id: pc.id, codigo: pc.codigo, nome: pc.nome, quantidade: 1, valor_unitario: pc.valor_venda ?? 0, tempo_estimado: 0, fator: 1 }]);
  const addPecaAvulsa = () => setLinhas((p) => [...p, { key: chave(), tipo: "peca", servico_id: null, peca_id: null, codigo: null, nome: "", quantidade: 1, valor_unitario: 0, tempo_estimado: 0, fator: 1 }]);
  const mudar = (k: string, patch: Partial<Linha>) => setLinhas((p) => p.map((l) => (l.key === k ? { ...l, ...patch } : l)));

  const totais = useMemo(() => {
    const mao = linhas.filter((l) => l.tipo === "servico").reduce((s, l) => s + l.valor_unitario * l.quantidade, 0);
    const pecas = linhas.filter((l) => l.tipo === "peca").reduce((s, l) => s + l.valor_unitario * l.quantidade, 0);
    const tempo = linhas.reduce((s, l) => s + l.tempo_estimado * l.quantidade, 0);
    return { mao, pecas, tempo, geral: Math.max(0, mao + pecas - desconto) };
  }, [linhas, desconto]);
  // previsão sugerida: tempo estimado em dias úteis de 8 h com folga de 40% (a mesma regra de antes)
  const previsaoSugerida = useMemo(() => { const d = new Date(); d.setDate(d.getDate() + Math.max(1, Math.ceil((totais.tempo / 8) * 1.4))); d.setHours(17, 0, 0, 0); return localDT(d); }, [totais.tempo]);
  const kmNum = kmEntrada ? Number(kmEntrada) : null;
  const kmMenor = kmNum != null && info.ultimoKm != null && info.ultimoKm > 0 && kmNum < info.ultimoKm;

  const gravarResponsaveis = async (osId: string) => {
    if (consultor) await salvarResponsaveis(osId, "os", null, "consultor", [{ colaborador_id: consultor, rateio: 100 }]);
    if (!mecanicos.length && !vendedor) return;
    const [{ data: sv }, { data: pc }] = await Promise.all([
      supabase.from("os_servicos").select("id").eq("os_id", osId),
      supabase.from("os_pecas").select("id").eq("os_id", osId),
    ]);
    const r = rateioIgual(mecanicos.length);
    for (const s of mecanicos.length ? sv ?? [] : []) await salvarResponsaveis(osId, "servico", s.id, "mecanico", mecanicos.map((m, i) => ({ colaborador_id: m, rateio: r[i]! })));
    for (const p of vendedor ? pc ?? [] : []) await salvarResponsaveis(osId, "peca", p.id, "vendedor", [{ colaborador_id: vendedor, rateio: 100 }]);
  };

  const salvar = async (depois: "os" | "checklist") => {
    if (!clienteId || !veiculoId) { toast.error("Escolha (ou cadastre) o cliente e o veículo."); return; }
    if (linhas.some((l) => !l.nome.trim())) { toast.error("Preencha a descrição de todos os itens."); return; }
    if (linhas.some((l) => l.quantidade <= 0 || l.valor_unitario < 0)) { toast.error("Quantidade e valor precisam ser positivos."); return; }
    if (kmNum != null && (kmNum < 0 || kmNum > 3_000_000)) { toast.error("KM inválido."); return; }
    if (desconto > totais.mao + totais.pecas) { toast.error("O desconto é maior que o total."); return; }
    if (info.osAberta && !window.confirm(`Este veículo já tem a ${info.osAberta.numero} em aberto. Abrir outra OS mesmo assim?`)) return;
    if (kmMenor && !window.confirm(`O KM informado (${kmNum!.toLocaleString("pt-BR")}) é menor que o último registrado (${info.ultimoKm!.toLocaleString("pt-BR")}). Continuar?`)) return;
    setSalvando(depois);
    try {
      const { osId, avisos } = await criarOS({
        cliente_id: clienteId, veiculo_id: veiculoId, observacoes: relato.trim(), observacoes_internas: obsInternas.trim(),
        km_entrada: kmNum, data_prevista: new Date(previsao || previsaoSugerida).toISOString(), prioridade, desconto,
        tempo_total_estimado: Number(totais.tempo.toFixed(2)),
        servicos: linhas.filter((l) => l.tipo === "servico").map((l) => ({
          servico_id: l.servico_id, nome_servico: l.nome.trim(), tempo_estimado: l.tempo_estimado, valor_unitario: l.valor_unitario,
          quantidade: l.quantidade, subtotal: Number((l.valor_unitario * l.quantidade).toFixed(2)), fator_complexidade: l.fator,
        })),
        pecas: linhas.filter((l) => l.tipo === "peca").map((l) => ({
          peca_id: l.peca_id, nome_peca: l.nome.trim(), quantidade: l.quantidade, valor_unitario: l.valor_unitario, subtotal: Number((l.valor_unitario * l.quantidade).toFixed(2)),
        })),
      });
      const falhaResp = await gravarResponsaveis(osId).then(() => null, (e: unknown) => (e instanceof Error ? e.message : "erro"));
      if (falhaResp) toast.warning(`OS criada, mas os responsáveis não foram gravados (${falhaResp}). Escolha na página da OS.`, { duration: 9000 });
      if (avisos.length) toast.warning(`OS criada, mas ${avisos.length} peça(s) não entraram: ${avisos.join(" · ")}`, { duration: 9000 });
      else toast.success("OS criada!");
      if (depois === "checklist") void navigate({ to: "/os/$id/checklist", params: { id: osId } });
      else void navigate({ to: "/os/$id", params: { id: osId } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar a OS");
    } finally { setSalvando(null); }
  };

  return (
    <div className="max-w-4xl space-y-4 pb-24">
      <PageHeader title="Nova OS" breadcrumbs={[{ label: "OS", to: "/os" }, { label: "Nova" }]} />

      <ClienteVeiculoSeletor clienteId={clienteId} veiculoId={veiculoId} origem="nova_os" onInfo={setInfo}
        onChange={(c, v) => { setClienteId(c); setVeiculoId(v); }} />

      <Card data-testid="os-entrada">
        <CardHeader className="pb-2"><CardTitle className="text-base">Entrada do veículo</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="os-km">KM de entrada</Label>
            <Input id="os-km" inputMode="numeric" placeholder={info.ultimoKm ? `último: ${info.ultimoKm.toLocaleString("pt-BR")}` : ""} value={kmEntrada} onChange={(e) => setKmEntrada(onlyDigits(e.target.value).slice(0, 7))} />
            {kmMenor && <p className="text-[11px] text-amber-400" data-testid="os-km-aviso">Menor que o último registrado ({info.ultimoKm!.toLocaleString("pt-BR")} km). Confira o painel.</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="os-previsao">Previsão de entrega</Label>
            <Input id="os-previsao" type="datetime-local" value={previsao} onChange={(e) => setPrevisao(e.target.value)} />
            {!previsao && <button type="button" className="text-[11px] text-primary underline" onClick={() => setPrevisao(previsaoSugerida)}>usar a sugerida ({new Date(previsaoSugerida).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })})</button>}
          </div>
          <div className="space-y-1">
            <Label>Prioridade</Label>
            <div className="flex gap-1.5" data-testid="os-prioridade">
              {PRIORIDADES.map((p) => <Button key={p.id} type="button" size="sm" variant={prioridade === p.id ? (p.id === "urgente" ? "destructive" : "default") : "outline"} onClick={() => setPrioridade(p.id)}>{p.nome}</Button>)}
            </div>
          </div>
          <div className="space-y-1 sm:col-span-3">
            <Label htmlFor="os-relato">O que o cliente pediu / relatou</Label>
            <Textarea id="os-relato" rows={2} placeholder="Ex.: barulho na suspensão dianteira ao passar em lombada; revisão dos 60 mil" value={relato} onChange={(e) => setRelato(e.target.value)} />
          </div>
          <div className="space-y-1 sm:col-span-3">
            <Label htmlFor="os-internas">Observações internas <span className="text-xs font-normal text-muted-foreground">(só a equipe vê; não saem na impressão para o cliente)</span></Label>
            <Textarea id="os-internas" rows={2} value={obsInternas} onChange={(e) => setObsInternas(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {equipe.ativos.length > 0 && (
        <Card data-testid="os-resp-nova">
          <CardHeader className="pb-2"><CardTitle className="text-base">Responsáveis <span className="text-xs font-normal text-muted-foreground">(comissão; dá para ajustar item a item na OS)</span></CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="os-consultor">Consultor</Label>
              <select id="os-consultor" className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={consultor} onChange={(e) => setConsultor(e.target.value)}>
                <option value="">— ninguém —</option>
                {equipe.ativos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Mecânico(s) dos serviços</Label>
              <div className="flex flex-wrap gap-1.5" data-testid="os-mecanicos">
                {equipe.ativos.filter((c) => c.funcao === "mecanico" || mecanicos.includes(c.id)).map((c) => (
                  <Button key={c.id} type="button" size="sm" variant={mecanicos.includes(c.id) ? "default" : "outline"}
                    onClick={() => setMecanicos((m) => (m.includes(c.id) ? m.filter((x) => x !== c.id) : [...m, c.id]))}>{c.nome}</Button>
                ))}
                {!equipe.ativos.some((c) => c.funcao === "mecanico") && <span className="text-xs text-muted-foreground">Nenhum mecânico cadastrado.</span>}
              </div>
              {mecanicos.length > 1 && <p className="text-[11px] text-muted-foreground">Mão de obra dividida igual entre {mecanicos.length}.</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="os-vendedor">Peças vendidas por</Label>
              <select id="os-vendedor" className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={vendedor} onChange={(e) => setVendedor(e.target.value)}>
                <option value="">— ninguém —</option>
                {equipe.ativos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </div>
          </CardContent>
        </Card>
      )}

      <Card data-testid="os-itens">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
          <CardTitle className="text-base">Serviços e peças</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Popover open={abrirServ} onOpenChange={setAbrirServ}>
              <PopoverTrigger asChild><Button size="sm" variant="outline" data-testid="os-add-servico"><Wrench className="mr-1 size-4" /> Serviço</Button></PopoverTrigger>
              <PopoverContent className="w-80 p-0" align="end">
                <Command>
                  <CommandInput placeholder="Buscar no catálogo…" />
                  <CommandList>
                    <CommandEmpty>Nenhum serviço.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem value="__avulso__ serviço avulso não cadastrado" onSelect={() => { addServicoAvulso(); setAbrirServ(false); }}>
                        <Plus className="mr-2 size-4" /> Serviço avulso (não cadastrado)
                      </CommandItem>
                      {(catalogo.data ?? []).map((s) => (
                        <CommandItem key={s.id} value={`${s.nome} ${s.categoria ?? ""}`} onSelect={() => { addServico(s); setAbrirServ(false); }}>
                          <div><p className="text-sm">{s.nome}</p><p className="text-xs text-muted-foreground">{s.tempo_padrao}h padrão{s.valor_venda ? ` · ${formatCurrency(s.valor_venda)}` : ""}</p></div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <Popover open={abrirPeca} onOpenChange={setAbrirPeca}>
              <PopoverTrigger asChild><Button size="sm" variant="outline" data-testid="os-add-peca"><Plus className="mr-1 size-4" /> Peça</Button></PopoverTrigger>
              <PopoverContent className="w-[min(92vw,26rem)] p-0" align="end">
                <PecaSeletor onAvulsa={() => { addPecaAvulsa(); setAbrirPeca(false); }}
                  onSelecionar={(pc) => { addPeca({ id: pc.id, nome: pc.nome, codigo: pc.codigo, valor_venda: pc.valor_venda ?? 0 }); setAbrirPeca(false); }} />
              </PopoverContent>
            </Popover>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {linhas.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Nenhum item ainda. Dá para abrir a OS sem itens e incluir depois do diagnóstico.</p>}
          {linhas.map((l) => (
            <div key={l.key} className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_80px_120px_110px_36px] sm:items-end" data-testid="os-linha">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">
                  {l.tipo === "servico" ? (l.servico_id ? `Serviço${l.tempo_estimado ? ` · ${l.tempo_estimado}h` : ""}` : "Serviço avulso") : l.peca_id ? `Peça do estoque${l.codigo ? ` · ${l.codigo}` : ""} (dá baixa)` : "Peça avulsa (não baixa estoque)"}
                </Label>
                <Input value={l.nome} placeholder={l.tipo === "servico" ? "Descrição do serviço" : "Descrição da peça"} onChange={(e) => mudar(l.key, { nome: e.target.value })} />
              </div>
              <div className="space-y-1"><Label className="text-xs text-muted-foreground">Qtd</Label>
                <Input type="number" min={0.01} step="any" value={l.quantidade} onChange={(e) => mudar(l.key, { quantidade: Number(e.target.value) || 0 })} /></div>
              <div className="space-y-1"><Label className="text-xs text-muted-foreground">Valor unit.</Label>
                <Input type="number" min={0} step="0.01" value={l.valor_unitario} onChange={(e) => mudar(l.key, { valor_unitario: Number(e.target.value) || 0 })} /></div>
              <p className="text-sm sm:pb-2">{formatCurrency(l.valor_unitario * l.quantidade)}</p>
              <Button size="icon" variant="ghost" aria-label="Tirar item" onClick={() => setLinhas((p) => p.filter((x) => x.key !== l.key))}><Trash2 className="size-4 text-destructive" /></Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* FEAT-OS-KIT-001: peças que costumam acompanhar os serviços escolhidos */}
      <KitSugerido
        servicos={linhas.filter((l) => l.tipo === "servico").map((l) => ({ servico_id: l.servico_id, nome: l.nome }))}
        veiculoId={veiculoId}
        pecasJaIncluidas={linhas.filter((l) => l.peca_id).map((l) => l.peca_id!)}
        onAdicionar={(itens) => {
          setLinhas((p) => [...p, ...itens.map((pc) => ({ key: chave(), tipo: "peca" as const, servico_id: null, peca_id: pc.peca_id, codigo: pc.codigo, nome: pc.nome, quantidade: pc.quantidade, valor_unitario: pc.valor_venda, tempo_estimado: 0, fator: 1 }))]);
          toast.success(`${itens.length} peça(s) incluída(s).`);
        }}
      />

      <Card className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-10 lg:bottom-2" data-testid="os-totais">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="flex flex-wrap items-end gap-4 text-sm">
            <div><p className="text-xs text-muted-foreground">Mão de obra</p><p className="font-semibold">{formatCurrency(totais.mao)}</p></div>
            <div><p className="text-xs text-muted-foreground">Peças</p><p className="font-semibold">{formatCurrency(totais.pecas)}</p></div>
            <div className="w-28"><Label htmlFor="os-desc" className="text-xs text-muted-foreground">Desconto (R$)</Label>
              <Input id="os-desc" className="h-8" type="number" min={0} step="0.01" value={desconto} onChange={(e) => setDesconto(Math.max(0, Number(e.target.value) || 0))} /></div>
            <div><p className="text-xs text-muted-foreground">Total</p><p className="text-lg font-semibold text-primary" data-testid="os-total">{formatCurrency(totais.geral)}</p></div>
            <div><p className="text-xs text-muted-foreground">Tempo</p><p className="font-semibold">{totais.tempo.toFixed(1)}h</p></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void navigate({ to: "/os" })}>Cancelar</Button>
            <Button variant="outline" onClick={() => void salvar("checklist")} disabled={!!salvando} data-testid="os-criar-checklist">
              {salvando === "checklist" ? <Loader2 className="mr-1 size-4 animate-spin" /> : <ClipboardCheck className="mr-1 size-4" />} Criar e fazer checklist
            </Button>
            <Button onClick={() => void salvar("os")} disabled={!!salvando} data-testid="os-criar">{salvando === "os" && <Loader2 className="mr-1 size-4 animate-spin" />} Criar OS</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
