// FEAT-IMP-002 — etiquetas Pimaco das peças do estoque (código, descrição, localização; opcionais: marca,
// preço, código de barras Code128 gerado do código interno). Não é NF-e/NFS-e: nada fiscal aqui.
// Configuração lembrada no localStorage (se disponível). Única escrita no banco: logo/nome da empresa
// para etiquetas (config_oficina, só gestão), feita pelo EmpresaEtiquetaConfig.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, Loader2, Printer, Ruler, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { NumericInput } from "@/components/layout/NumericInput";
import { EmpresaEtiquetaConfig } from "@/components/etiquetas/EmpresaEtiquetaConfig";
import { ColarCodigosEtiquetas } from "@/components/etiquetas/ColarCodigosEtiquetas";
import { FolhasEtiquetas } from "@/components/etiquetas/FolhasEtiquetas";
import { DiagramaEtiqueta, numeroCota, type CotaEtiqueta } from "@/components/etiquetas/DiagramaEtiqueta";
import { SeletorModeloEtiqueta } from "@/components/etiquetas/SeletorModeloEtiqueta";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { podeGerirEstoque } from "@/lib/permissoes";
import { ImpressaoEtiquetas } from "@/components/etiquetas/ImpressaoEtiquetas";
import { SelecaoPecasEtiquetas } from "@/components/etiquetas/SelecaoPecasEtiquetas";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { CONFIG_PADRAO, empresaDaConfig, lerConfig, salvarConfig, type ConfigEtiquetas, type PecaEtiqueta } from "@/lib/etiquetas";
import {
  etiquetasPorFolha, folhasNecessarias, FOLHAS, lerModelosSalvos, MODELO_PERSONALIZADO_ID, MODELOS_PIMACO, MODELOS_PRONTOS,
  paraGravar, PREFIXO_SALVO, validarModelo, type ModeloEtiqueta, type TamanhoFolha,
} from "@/lib/pimacoModelos";

export const Route = createFileRoute("/_app/estoque/etiquetas")({
  head: () => ({ meta: [{ title: "Etiquetas de peças | OficinaCalc Pro" }] }),
  component: EtiquetasPage,
});

type Item = { peca: PecaEtiqueta; qtd: number };
const PX_POR_MM = 96 / 25.4;

const personalizadoBase = (): ModeloEtiqueta => ({
  ...MODELOS_PIMACO.find((m) => m.id === "A4256")!,
  id: MODELO_PERSONALIZADO_ID, nome: "Personalizado", equivalentes: "medidas informadas pelo usuário", fonte: "usuário",
});

function EtiquetasPage() {
  const [cfg, setCfg] = useState<ConfigEtiquetas>(CONFIG_PADRAO);
  useEffect(() => { setCfg(lerConfig()); }, []);
  const set = (patch: Partial<ConfigEtiquetas>) => setCfg((c) => { const n = { ...c, ...patch }; salvarConfig(n); return n; });

  const [itens, setItens] = useState<Record<string, Item>>({});
  const [qtdTodos, setQtdTodos] = useState("1");
  const [usarSaldo, setUsarSaldo] = useState(false);
  const [calibrar, setCalibrar] = useState(false);
  const [imprimindo, setImprimindo] = useState(false);
  const { config, update } = useConfigOficina();
  const { role } = useAuth();
  const gestao = podeGerirEstoque(role);
  const salvos = useMemo(() => lerModelosSalvos(config?.etiqueta_modelos_salvos), [config?.etiqueta_modelos_salvos]);
  const [campoAtivo, setCampoAtivo] = useState<CotaEtiqueta | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [confirmarExcluir, setConfirmarExcluir] = useState(false);
  const empresa = useMemo(() => empresaDaConfig(config, cfg.campos.logoFormato), [config, cfg.campos.logoFormato]);

  const modelo: ModeloEtiqueta = cfg.modeloId === MODELO_PERSONALIZADO_ID
    ? (cfg.personalizado ?? personalizadoBase())
    : (salvos.find((m) => m.id === cfg.modeloId) ?? MODELOS_PRONTOS.find((m) => m.id === cfg.modeloId) ?? MODELOS_PIMACO.find((m) => m.id === "A4251")!);
  const ehPersonalizado = cfg.modeloId === MODELO_PERSONALIZADO_ID;
  const ehSalvo = cfg.modeloId.startsWith(PREFIXO_SALVO);
  const errosModelo = cfg.modeloId === MODELO_PERSONALIZADO_ID ? validarModelo(modelo) : [];
  const porFolha = etiquetasPorFolha(modelo);
  const posicao = Math.min(Math.max(1, cfg.posicaoInicial), porFolha);

  const alternar = (p: PecaEtiqueta) => setItens((s) => {
    const n = { ...s };
    if (n[p.id]) delete n[p.id]; else n[p.id] = { peca: p, qtd: 1 };
    return n;
  });
  const adicionar = (ps: PecaEtiqueta[]) => setItens((s) => {
    const n = { ...s };
    for (const p of ps) if (!n[p.id]) n[p.id] = { peca: p, qtd: 1 };
    return n;
  });
  const lista = Object.values(itens);
  const qtdDe = (i: Item) => (usarSaldo ? Math.max(0, i.peca.quantidade_estoque ?? 0) : i.qtd);
  const semLocal = lista.filter((i) => !i.peca.localizacao?.trim());
  const locZeros = lista.filter((i) => i.peca.localizacao?.trim() === "00.00.00.00.00");

  const etiquetas = useMemo(() => {
    const out: PecaEtiqueta[] = [];
    for (const i of lista) {
      if (!cfg.incluirSemLocalizacao && !i.peca.localizacao?.trim()) continue;
      for (let k = 0; k < qtdDe(i); k++) out.push(i.peca);
    }
    return out;
  }, [itens, usarSaldo, cfg.incluirSemLocalizacao]); // eslint-disable-line react-hooks/exhaustive-deps
  const folhas = folhasNecessarias(modelo, etiquetas.length, posicao);

  // prévia em escala
  const caixa = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0.5);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setEscala(Math.min(1, (el.clientWidth - 2) / (modelo.folhaLargura * PX_POR_MM))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [modelo.folhaLargura]);

  useEffect(() => {
    if (!imprimindo) return;
    let cancelado = false;
    const t = setTimeout(async () => {
      // espera o logo decodificar em todas as etiquetas antes de abrir a impressão
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("#etiquetas-print img"));
      await Promise.all(imgs.map((i) => i.decode().catch(() => undefined)));
      if (cancelado) return;
      window.print(); setImprimindo(false); setCalibrar(false);
    }, 300);
    return () => { cancelado = true; clearTimeout(t); };
  }, [imprimindo]);

  const imprimir = (calib: boolean) => {
    if (errosModelo.length) { toast.error(errosModelo[0]!); return; }
    if (!calib && !etiquetas.length) { toast.error("Selecione peças para imprimir."); return; }
    setCalibrar(calib);
    setImprimindo(true);
  };

  const p = modelo;
  const setPers = (patch: Partial<ModeloEtiqueta>) => {
    const base = cfg.personalizado ?? personalizadoBase();
    const n = { ...base, ...patch } as ModeloEtiqueta;
    if (n.folha === "Rolo") {
      if (base.folha !== "Rolo" && patch.folha === "Rolo") {
        // rolo: página do tamanho do conjunto de etiquetas (normalmente 1 por página)
        n.folhaLargura = Math.round((n.margemEsquerda * 2 + (n.colunas - 1) * n.passoHorizontal + n.largura) * 10) / 10;
        n.folhaAltura = Math.round((n.margemSuperior * 2 + (n.linhas - 1) * n.passoVertical + n.altura) * 10) / 10;
      }
    } else {
      n.folhaLargura = FOLHAS[n.folha].largura;
      n.folhaAltura = FOLHAS[n.folha].altura;
    }
    set({ personalizado: n });
  };
  /** copia o modelo atual para o editor (para ajustar ou salvar com outro nome) */
  const personalizarDe = (m: ModeloEtiqueta) => {
    const { grupo: _g, observacao: _o, ...medidas } = m;
    const salvo = m.id.startsWith(PREFIXO_SALVO);
    set({
      modeloId: MODELO_PERSONALIZADO_ID, posicaoInicial: 1,
      personalizado: {
        ...medidas, id: salvo ? m.id : MODELO_PERSONALIZADO_ID, nome: salvo ? m.nome : `${m.id} ajustado`,
        equivalentes: "medidas informadas pelo usuário", fonte: "usuário",
      },
    });
  };
  const salvarModelo = async (comoNovo: boolean) => {
    const atual = cfg.personalizado ?? personalizadoBase();
    const nome = (atual.nome ?? "").trim();
    if (!nome || nome === "Personalizado") { toast.error("Dê um nome ao modelo antes de salvar."); return; }
    if (errosModelo.length) { toast.error(errosModelo[0]!); return; }
    const sobrescrever = !comoNovo && atual.id.startsWith(PREFIXO_SALVO) && salvos.some((m) => m.id === atual.id);
    if (!sobrescrever && salvos.some((m) => m.nome.toLowerCase() === nome.toLowerCase())) { toast.error("Já existe um modelo salvo com esse nome."); return; }
    if (!sobrescrever && salvos.length >= 50) { toast.error("Limite de 50 modelos salvos."); return; }
    const id = sobrescrever ? atual.id : `${PREFIXO_SALVO}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const novo = { ...atual, id, nome };
    const lista = sobrescrever ? salvos.map((m) => (m.id === id ? novo : m)) : [...salvos, novo];
    setSalvando(true);
    try {
      await update({ etiqueta_modelos_salvos: lista.map(paraGravar) });
      set({ modeloId: id, personalizado: novo });
      toast.success(sobrescrever ? `Modelo “${nome}” atualizado.` : `Modelo “${nome}” salvo. Ele aparece em “Modelos salvos da oficina”.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar o modelo.");
    } finally {
      setSalvando(false);
    }
  };
  const excluirModelo = async () => {
    const alvo = salvos.find((m) => m.id === cfg.modeloId);
    if (!alvo) return;
    setSalvando(true);
    try {
      await update({ etiqueta_modelos_salvos: salvos.filter((m) => m.id !== alvo.id).map(paraGravar) });
      set({ modeloId: "A4251", posicaoInicial: 1 });
      toast.success(`Modelo “${alvo.nome}” removido da lista.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível remover o modelo.");
    } finally {
      setSalvando(false);
    }
  };
  const campoNum = (rot: string, k: keyof ModeloEtiqueta, cota: CotaEtiqueta, step = 0.1) => (
    <div className="space-y-1">
      <Label className="flex items-center gap-1 text-xs">
        <span className={`inline-flex size-4 items-center justify-center rounded-full text-[10px] font-bold ${campoAtivo === cota ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{numeroCota(cota)}</span>
        {rot}
      </Label>
      <NumericInput step={step} min={0} value={String(p[k] ?? "")} aria-label={rot}
        onFocus={() => setCampoAtivo(cota)} onBlur={() => setCampoAtivo((c) => (c === cota ? null : c))}
        onChange={(e) => setPers({ [k]: Number(e.target.value) } as Partial<ModeloEtiqueta>)} />
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Etiquetas de peças"
        description="Selecione peças e imprima etiquetas Pimaco com código, descrição e localização."
        breadcrumbs={[{ label: "Estoque" }, { label: "Etiquetas" }]}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* ---------------------------------------------------------------- seleção */}
        <section className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
          <h2 className="font-semibold">1. Escolher peças</h2>
          <Tabs defaultValue="filtro">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="filtro">Buscar e filtrar</TabsTrigger>
              <TabsTrigger value="codigos">Colar códigos</TabsTrigger>
            </TabsList>
            <TabsContent value="filtro" className="pt-3">
              <SelecaoPecasEtiquetas selecionados={itens} onAlternar={alternar} onAdicionar={adicionar} limite={cfg.limiteSelecao} />
            </TabsContent>
            <TabsContent value="codigos" className="pt-3">
              <ColarCodigosEtiquetas onAdicionar={adicionar} />
            </TabsContent>
          </Tabs>
        </section>

        {/* ---------------------------------------------------------------- para imprimir */}
        <section className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">2. Para imprimir</h2>
            <span className="text-sm" data-testid="contador-selecao">{lista.length} selecionada(s) · {etiquetas.length} etiqueta(s) · {folhas} folha(s)</span>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Qtd. para todos</Label>
              <NumericInput aria-label="Quantidade para todos" min={1} step={1} className="h-9 w-20" value={qtdTodos} onChange={(e) => setQtdTodos(e.target.value)} />
            </div>
            <Button size="sm" variant="outline" disabled={usarSaldo || !(Number(qtdTodos) >= 1)}
              onClick={() => setItens((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { ...v, qtd: Math.floor(Number(qtdTodos)) }])))}>
              Aplicar a todos
            </Button>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={usarSaldo} onCheckedChange={(v) => setUsarSaldo(v === true)} /> Usar saldo em estoque como quantidade</label>
            <Button size="sm" variant="ghost" className="ml-auto text-destructive" disabled={!lista.length} onClick={() => setItens({})}>
              <Trash2 className="mr-1 size-4" /> Limpar seleção
            </Button>
          </div>
          <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {!lista.length && <li className="p-6 text-center text-sm text-muted-foreground">Nenhuma peça selecionada.</li>}
            {lista.map((i) => (
              <li key={i.peca.id} className="flex items-center gap-2 p-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{i.peca.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono">{i.peca.codigo}</span> · {i.peca.localizacao?.trim() || <span className="text-amber-400">sem localização</span>}
                  </p>
                </div>
                <NumericInput min={0} step={1} className="h-8 w-16" aria-label={`Quantidade ${i.peca.codigo}`} disabled={usarSaldo}
                  value={String(qtdDe(i))} onChange={(e) => setItens((s) => ({ ...s, [i.peca.id]: { ...i, qtd: Math.max(0, Math.floor(Number(e.target.value) || 0)) } }))} />
                <Button size="icon" variant="ghost" aria-label={`Remover ${i.peca.codigo}`} onClick={() => alternar(i.peca)}><X className="size-4" /></Button>
              </li>
            ))}
          </ul>
          {(semLocal.length > 0 || locZeros.length > 0) && (
            <div className="space-y-1 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-xs" data-testid="aviso-localizacao">
              {semLocal.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span>{semLocal.length} item(ns) sem localização — a linha de localização sai em branco.</span>
                  <label className="flex items-center gap-1"><Checkbox checked={cfg.incluirSemLocalizacao} onCheckedChange={(v) => set({ incluirSemLocalizacao: v === true })} /> incluir mesmo assim</label>
                </div>
              )}
              {locZeros.length > 0 && <p>{locZeros.length} item(ns) com localização 00.00.00.00.00 (impressa como está).</p>}
            </div>
          )}
        </section>
      </div>

      {/* ---------------------------------------------------------------- modelo e campos */}
      <section className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
        <h2 className="font-semibold">3. Modelo e campos</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Modelo da etiqueta</Label>
            <SeletorModeloEtiqueta valor={cfg.modeloId} salvos={salvos}
              nomeAtual={ehPersonalizado ? `Personalizado${p.nome && p.nome !== "Personalizado" ? ` — ${p.nome}` : ""}` : modelo.nome}
              onEscolher={(v) => (v === MODELO_PERSONALIZADO_ID && !cfg.personalizado ? personalizarDe(modelo) : set({ modeloId: v, posicaoInicial: 1 }))} />
            <p className="text-[11px] text-muted-foreground">
              {modelo.equivalentes} · {modelo.folha === "Rolo" ? `rolo ${modelo.folhaLargura} × ${modelo.folhaAltura} mm` : `folha ${modelo.folha}`} · {modelo.colunas} × {modelo.linhas} = {porFolha} por {modelo.folha === "Rolo" ? "página" : "folha"}
            </p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Começar na etiqueta nº (folha já usada)</Label>
            <NumericInput min={1} max={porFolha} step={1} value={String(posicao)} aria-label="Posição inicial"
              onChange={(e) => set({ posicaoInicial: Math.max(1, Math.min(porFolha, Math.floor(Number(e.target.value) || 1))) })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Fonte mínima da descrição (pt)</Label>
            <NumericInput aria-label="Fonte mínima da descrição (pt)" min={4} max={10} step={0.5} value={String(cfg.fonteMinimaPt)}
              onChange={(e) => set({ fonteMinimaPt: Math.max(4, Math.min(10, Number(e.target.value) || 5)) })} />
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 rounded-lg border border-border p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" data-testid="editor-modelo">
          <div className="space-y-3">
            {ehPersonalizado ? (
              <>
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs" htmlFor="etq-nome-modelo">Nome do modelo</Label>
                    <Input id="etq-nome-modelo" maxLength={60} value={p.nome === "Personalizado" ? "" : p.nome} placeholder="ex.: Prateleira 70×30 (Elgin)"
                      onChange={(e) => setPers({ nome: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label className="flex items-center gap-1 text-xs">
                      <span className={`inline-flex size-4 items-center justify-center rounded-full text-[10px] font-bold ${campoAtivo === "folha" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{numeroCota("folha")}</span>
                      Folha
                    </Label>
                    <Select value={p.folha} onValueChange={(v) => setPers({ folha: v as TamanhoFolha })} onOpenChange={(o) => setCampoAtivo(o ? "folha" : null)}>
                      <SelectTrigger aria-label="Folha"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A4">A4 (210 × 297 mm)</SelectItem>
                        <SelectItem value="Carta">Carta (215,9 × 279,4 mm)</SelectItem>
                        <SelectItem value="Rolo">Rolo / térmica (tamanho da página)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {p.folha === "Rolo" && campoNum("Largura da página (mm)", "folhaLargura", "folha")}
                  {p.folha === "Rolo" && campoNum("Altura da página (mm)", "folhaAltura", "folha")}
                  {campoNum("Margem superior (mm)", "margemSuperior", "margemSuperior")}
                  {campoNum("Margem esquerda (mm)", "margemEsquerda", "margemEsquerda")}
                  {campoNum("Largura (mm)", "largura", "largura")}
                  {campoNum("Altura (mm)", "altura", "altura")}
                  {campoNum("Passo horizontal (mm)", "passoHorizontal", "passoHorizontal")}
                  {campoNum("Passo vertical (mm)", "passoVertical", "passoVertical")}
                  {campoNum("Colunas", "colunas", "grade", 1)}
                  {campoNum("Linhas", "linhas", "grade", 1)}
                </div>
                {errosModelo.length > 0 && <p className="text-xs text-destructive" data-testid="erros-modelo">{errosModelo.join(" ")}</p>}
                <p className="text-[11px] text-muted-foreground">
                  As medidas ficam na caixa da folha de etiquetas (ou no site do fabricante). Passo = largura (ou altura) + o espaço até a próxima etiqueta.
                  Na térmica de rolo use “Rolo” com a página do tamanho da etiqueta e margens 0.
                </p>
                {gestao ? (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" disabled={salvando} onClick={() => void salvarModelo(false)}>
                      {salvando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Save className="mr-1 size-4" />}
                      {p.id.startsWith(PREFIXO_SALVO) && salvos.some((m) => m.id === p.id) ? "Salvar alterações" : "Salvar modelo"}
                    </Button>
                    {p.id.startsWith(PREFIXO_SALVO) && salvos.some((m) => m.id === p.id) && (
                      <Button type="button" size="sm" variant="outline" disabled={salvando} onClick={() => void salvarModelo(true)}>Salvar como novo</Button>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground">Só a gestão salva modelos para a oficina. Estas medidas ficam guardadas só neste navegador.</p>
                )}
              </>
            ) : (
              <div className="space-y-2 text-sm">
                <p className="font-medium">{modelo.nome}</p>
                <p className="text-xs text-muted-foreground">
                  {ehSalvo ? "Modelo salvo pela oficina." : modelo.grupo === "Marketplace"
                    ? `${modelo.observacao ?? ""}. ${modelo.folha === "Rolo" ? "Impressora térmica: configure no driver a etiqueta de 100 × 150 mm (sem margem)." : "Folha Pimaco oficial, para impressora jato de tinta/laser."}`
                    : "Medidas da tabela oficial da Pimaco (Parâmetros de Impressão InkJet+Laser)."}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => personalizarDe(modelo)}>
                    <Copy className="mr-1 size-4" /> {ehSalvo ? "Editar medidas" : "Ajustar medidas (copiar para personalizado)"}
                  </Button>
                  {ehSalvo && gestao && (
                    <Button type="button" size="sm" variant="ghost" className="text-destructive" disabled={salvando} onClick={() => setConfirmarExcluir(true)}>
                      <Trash2 className="mr-1 size-4" /> Remover da lista
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
          <DiagramaEtiqueta m={modelo} ativo={campoAtivo} />
        </div>
        <ConfirmDialog open={confirmarExcluir} onOpenChange={setConfirmarExcluir} destructive
          title="Remover modelo salvo?" confirmLabel="Remover"
          description={`O modelo “${modelo.nome}” sai da lista da oficina. As etiquetas já impressas não mudam.`}
          onConfirm={() => { setConfirmarExcluir(false); void excluirModelo(); }} />
        <div className="flex flex-wrap gap-4 text-sm">
          <span className="text-muted-foreground">Sempre: código, descrição e localização.</span>
          <label className="flex items-center gap-2"><Checkbox checked={cfg.campos.marca} onCheckedChange={(v) => set({ campos: { ...cfg.campos, marca: v === true } })} /> Marca</label>
          <label className="flex items-center gap-2"><Checkbox checked={cfg.campos.preco} onCheckedChange={(v) => set({ campos: { ...cfg.campos, preco: v === true } })} /> Preço de venda</label>
          <label className="flex items-center gap-2"><Checkbox checked={cfg.campos.barras} onCheckedChange={(v) => set({ campos: { ...cfg.campos, barras: v === true } })} /> Código de barras (Code128 do código)</label>
          <label className="flex items-center gap-2"><Checkbox checked={cfg.bordas} onCheckedChange={(v) => set({ bordas: v === true })} /> Mostrar bordas (teste)</label>
        </div>
        <EmpresaEtiquetaConfig campos={cfg.campos} onCampos={(patch) => set({ campos: { ...cfg.campos, ...patch } })} />
      </section>

      {/* ---------------------------------------------------------------- prévia e impressão */}
      <section className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">4. Prévia e impressão</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => imprimir(true)}><Ruler className="mr-2 size-4" /> Página de calibração</Button>
            <Button onClick={() => imprimir(false)} disabled={!etiquetas.length}><Printer className="mr-2 size-4" /> Imprimir {folhas} folha(s)</Button>
          </div>
        </div>
        <p className="rounded-lg bg-muted/50 p-2 text-xs text-muted-foreground">
          Na janela de impressão escolha o papel <strong>{modelo.folha === "Rolo" ? `${modelo.folhaLargura} × ${modelo.folhaAltura} mm (tamanho da etiqueta do rolo)` : modelo.folha}</strong>, escala <strong>100% / tamanho real</strong> (desligue “Ajustar à página”),
          margens <strong>nenhuma/padrão do documento</strong> e sem cabeçalho/rodapé. Para PDF, escolha “Salvar como PDF”.
          Antes da primeira folha de etiquetas, imprima a página de calibração em papel comum e sobreponha a uma folha Pimaco contra a luz.
        </p>
        <div ref={caixa} className="overflow-hidden rounded-lg bg-muted/30 p-1" data-testid="previa">
          {etiquetas.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Selecione peças para ver a prévia.</p>
          ) : (
            <div style={{ width: modelo.folhaLargura * PX_POR_MM * escala, height: Math.min(folhas, 3) * (modelo.folhaAltura * PX_POR_MM + 12) * escala }}>
              <div style={{ transform: `scale(${escala})`, transformOrigin: "top left", display: "flex", flexDirection: "column", gap: 12 }}>
                <FolhasEtiquetas modelo={modelo} etiquetas={etiquetas} campos={cfg.campos} posicaoInicial={posicao}
                  bordas={cfg.bordas} fonteMinimaPt={cfg.fonteMinimaPt} maxFolhas={3} empresa={empresa} />
              </div>
            </div>
          )}
          {folhas > 3 && <p className="p-2 text-center text-xs text-muted-foreground">Prévia das 3 primeiras de {folhas} folhas.</p>}
        </div>
      </section>

      {imprimindo && (
        <ImpressaoEtiquetas modelo={modelo} etiquetas={etiquetas} campos={cfg.campos} posicaoInicial={posicao}
          bordas={cfg.bordas} fonteMinimaPt={cfg.fonteMinimaPt} calibracao={calibrar} empresa={empresa} />
      )}
    </div>
  );
}
