// FEAT-IMP-003 — Configurações > Impressão: personalização da impressão da OS (e do orçamento, se ativado).
// Formulário por seções numeradas (1..7) e prévia A4 ao vivo com os mesmos números (marcadores), com dados de exemplo.
// Salva em config_oficina.impressao_config (migration 045). Gestão (RLS config_update).
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { logoCadastrado, logoOficina } from "@/lib/logoOficina";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { DocumentoImpresso } from "@/components/impressao/DocumentoImpresso";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { FONTES, IMPRESSAO_PADRAO, LIMITES, MODOS_ITENS, lerImpressaoConfig, type DadosDocumento, type ImpressaoConfig } from "@/lib/impressao";

export const Route = createFileRoute("/_app/configuracoes/impressao")({
  head: () => ({ meta: [{ title: "Impressão da OS | OficinaCalc Pro" }] }),
  component: ConfigImpressaoPage,
});

type Secao = keyof Omit<ImpressaoConfig, "versao" | "aplicar_orcamento">;

function Bloco({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-3" data-secao={n}>
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        {n > 0 && <span className="flex size-6 items-center justify-center rounded-full bg-sky-500 text-[11px] font-bold text-white">{String(n).padStart(2, "0")}</span>}
        {titulo}
      </h3>
      {children}
    </section>
  );
}

function ConfigImpressaoPage() {
  const { config, update } = useConfigOficina();
  const [cfg, setCfg] = useState<ImpressaoConfig>(IMPRESSAO_PADRAO);
  const [salvando, setSalvando] = useState(false);
  const [previaTipo, setPreviaTipo] = useState<"os" | "orcamento">("os");
  const carregado = useRef(false);
  useEffect(() => {
    if (!config || carregado.current) return;
    carregado.current = true;
    setCfg(lerImpressaoConfig(config.impressao_config));
  }, [config]);

  const set = <S extends Secao>(s: S, patch: Partial<ImpressaoConfig[S]>) => setCfg((c) => ({ ...c, [s]: { ...c[s], ...patch } }));
  const salvo = useMemo(() => JSON.stringify(lerImpressaoConfig(config?.impressao_config)), [config?.impressao_config]);
  const alterado = JSON.stringify(cfg) !== salvo;

  const salvar = async () => {
    setSalvando(true);
    try {
      await update({ impressao_config: cfg as unknown as Record<string, unknown> });
      toast.success("Modelo de impressão salvo.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  };

  // dados de exemplo (marcados como exemplo na prévia)
  const exemplo: DadosDocumento = useMemo(() => ({
    tipo: previaTipo, numero: previaTipo === "os" ? "OS-0000-EXEMPLO" : "OR-0000-EXEMPLO",
    emissao: new Date().toISOString(), validade: previaTipo === "orcamento" ? new Date(Date.now() + 7 * 864e5).toISOString() : null,
    abertura: new Date().toISOString(), previsao: new Date(Date.now() + 864e5).toISOString(), conclusao: null,
    status: "em_execucao", prioridade: "urgente", relato: "Barulho na suspensão dianteira e revisão dos 60 mil km.",
    observacoes: "Cliente aguarda na loja.",
    oficina: { nome: config?.nome_oficina ?? "Sua oficina", cnpj: config?.cnpj ?? null, endereco: config?.endereco ?? null, telefone: config?.telefone ?? null, email: config?.email ?? null, logo: logoOficina(config as never) },
    cliente: { nome: "CLIENTE DE EXEMPLO", documento: "000.000.000-00", telefone: "(11) 90000-0000", email: "cliente@exemplo.com", endereco: "Rua Exemplo, 100 — Centro" },
    veiculo: { placa: "ABC1D23", marca: "FIAT", modelo: "DUCATO CARGO", ano: 2019, cor: "BRANCO", km: 123456, chassi: "9BD000000000000", diesel: true, tipo: "van" },
    servicos: [
      { descricao: "TROCA DE OLEO COMPLETA", quantidade: 1, unitario: 120, subtotal: 120, tempo: 1 },
      { descricao: "ALINHAMENTO UTILITARIOS", quantidade: 1, unitario: 110, subtotal: 110, tempo: 0.8 },
    ],
    pecas: [
      { descricao: "FILTRO OLEO DUCATO 2.3 OC1222 MAHLE", codigo: "48323", quantidade: 1, unitario: 32.25, subtotal: 32.25 },
      { descricao: "OLEO 5W30 DIESEL 1L", codigo: "50300", quantidade: 6, unitario: 58, subtotal: 348 },
    ],
    totais: { mao_obra: 230, pecas: 380.25, desconto: 0, total: 610.25 },
  }), [config, previaTipo]);

  // escala da prévia A4 (210 mm) para a largura da coluna
  const caixa = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0.6);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setEscala(Math.min(1, el.clientWidth / 794)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fonteSel = (valor: string, onChange: (v: string) => void, rotulo: string, semScript = false) => (
    <Select value={valor} onValueChange={onChange}>
      <SelectTrigger aria-label={rotulo}><SelectValue /></SelectTrigger>
      <SelectContent>{FONTES.filter((f) => !semScript || f.id !== "script").map((f) => <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>)}</SelectContent>
    </Select>
  );
  const chave = (rotulo: string, checked: boolean, onChange: (v: boolean) => void) => (
    <label className="flex items-center justify-between gap-2 rounded-md border border-border px-2 py-1.5 text-sm">
      {rotulo}<Switch checked={checked} onCheckedChange={onChange} aria-label={rotulo} />
    </label>
  );
  const numero = (rotulo: string, valor: number, [min, max]: readonly [number, number], onChange: (v: number) => void) => (
    <div className="space-y-1">
      <Label className="text-xs">{rotulo}</Label>
      <Input type="number" min={min} max={max} value={valor} aria-label={rotulo}
        onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))} />
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Impressão da OS e do orçamento" description="Cada empresa configura como quiser o que sai impresso na OS e no orçamento. A prévia ao lado mostra cada número no lugar que ele controla."
        breadcrumbs={[{ label: "Configurações" }, { label: "Impressão" }]}
        action={(
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setCfg(IMPRESSAO_PADRAO)}><RotateCcw className="mr-1 size-4" /> Padrão</Button>
            <Button onClick={() => void salvar()} disabled={salvando || !alterado} data-testid="btn-salvar-impressao">
              {salvando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Save className="mr-1 size-4" />} Salvar
            </Button>
          </div>
        )} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          {chave("Usar este modelo também no orçamento (desligado: orçamento sai no modelo simples)", cfg.aplicar_orcamento, (v) => setCfg((c) => ({ ...c, aplicar_orcamento: v })))}
          <Bloco n={1} titulo="Cabeçalho">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Posição do logotipo</Label>
                <Select value={cfg.cabecalho.logo} onValueChange={(v) => set("cabecalho", { logo: v as ImpressaoConfig["cabecalho"]["logo"] })}>
                  <SelectTrigger aria-label="Posição do logotipo"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="esquerda">Esquerda</SelectItem><SelectItem value="centro">Centro</SelectItem>
                    <SelectItem value="direita">Direita</SelectItem><SelectItem value="nenhum">Sem logotipo</SelectItem>
                  </SelectContent>
                </Select>
                {!logoOficina(config as never) && <p className="text-[11px] text-muted-foreground">{logoCadastrado(config as never) ? "A oficina está configurada para aparecer só pelo nome." : "Nenhum logotipo cadastrado."} Mude em <a href="/configuracoes/identidade" className="underline">Configurações → Logo e identidade</a>.</p>}
              </div>
              <div className="space-y-1">
                <Label className="text-xs" htmlFor="imp-titulo">Título (máx. {LIMITES.titulo})</Label>
                <Input id="imp-titulo" maxLength={LIMITES.titulo} value={cfg.cabecalho.titulo} placeholder={config?.nome_oficina ?? "Nome da oficina"}
                  onChange={(e) => set("cabecalho", { titulo: e.target.value })} />
              </div>
              <div className="space-y-1"><Label className="text-xs">Fonte do título</Label>{fonteSel(cfg.cabecalho.fonte_titulo, (v) => set("cabecalho", { fonte_titulo: v }), "Fonte do título")}</div>
              {numero("Tamanho do título", cfg.cabecalho.tamanho_titulo, LIMITES.tamanho_titulo, (v) => set("cabecalho", { tamanho_titulo: v }))}
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs" htmlFor="imp-subtitulo">Subtítulo (até 3 linhas, máx. {LIMITES.subtitulo})</Label>
                <Textarea id="imp-subtitulo" rows={3} maxLength={LIMITES.subtitulo} value={cfg.cabecalho.subtitulo} placeholder="ex.: Especialista em vans e utilitários · Seg a sex 8h–18h"
                  onChange={(e) => set("cabecalho", { subtitulo: e.target.value.split("\n").slice(0, 3).join("\n") })} />
              </div>
              <div className="space-y-1"><Label className="text-xs">Fonte do subtítulo</Label>{fonteSel(cfg.cabecalho.fonte_subtitulo, (v) => set("cabecalho", { fonte_subtitulo: v }), "Fonte do subtítulo", true)}</div>
              {numero("Tamanho do subtítulo", cfg.cabecalho.tamanho_subtitulo, LIMITES.tamanho_subtitulo, (v) => set("cabecalho", { tamanho_subtitulo: v }))}
              <div className="sm:col-span-2">{chave("Mostrar CNPJ, endereço e contato da oficina", cfg.cabecalho.dados_oficina, (v) => set("cabecalho", { dados_oficina: v }))}</div>
            </div>
          </Bloco>
          <Bloco n={2} titulo="Dados do cliente">
            <div className="grid gap-2 sm:grid-cols-2">
              {chave("CPF / CNPJ", cfg.cliente.documento, (v) => set("cliente", { documento: v }))}
              {chave("Telefone", cfg.cliente.telefone, (v) => set("cliente", { telefone: v }))}
              {chave("E-mail", cfg.cliente.email, (v) => set("cliente", { email: v }))}
              {chave("Endereço", cfg.cliente.endereco, (v) => set("cliente", { endereco: v }))}
            </div>
          </Bloco>
          <Bloco n={3} titulo="Dados do veículo">
            <div className="grid gap-2 sm:grid-cols-2">
              {chave("Marca e modelo", cfg.veiculo.marca_modelo, (v) => set("veiculo", { marca_modelo: v }))}
              {chave("Ano", cfg.veiculo.ano, (v) => set("veiculo", { ano: v }))}
              {chave("Cor", cfg.veiculo.cor, (v) => set("veiculo", { cor: v }))}
              {chave("KM", cfg.veiculo.km, (v) => set("veiculo", { km: v }))}
              {chave("Chassi", cfg.veiculo.chassi, (v) => set("veiculo", { chassi: v }))}
              {chave("Mostrar o tipo de veículo", cfg.veiculo.linha, (v) => set("veiculo", { linha: v }))}
            </div>
          </Bloco>
          <Bloco n={4} titulo="Dados da OS (só na OS)">
            <div className="grid gap-2 sm:grid-cols-2">
              {chave("Data/hora de abertura", cfg.os.abertura, (v) => set("os", { abertura: v }))}
              {chave("Previsão de entrega", cfg.os.previsao, (v) => set("os", { previsao: v }))}
              {chave("Data/hora de conclusão", cfg.os.conclusao, (v) => set("os", { conclusao: v }))}
              {chave("Relato do cliente", cfg.os.relato, (v) => set("os", { relato: v }))}
              {chave("Prioridade (urgente)", cfg.os.prioridade, (v) => set("os", { prioridade: v }))}
              {chave("Status", cfg.os.status, (v) => set("os", { status: v }))}
            </div>
          </Bloco>
          <Bloco n={5} titulo="Serviços e peças">
            <div role="radiogroup" aria-label="Como mostrar serviços e peças" className="mb-3 grid gap-2 sm:grid-cols-3">
              {MODOS_ITENS.map((m) => {
                const ativo = cfg.itens.modo === m.id;
                return (
                  <button key={m.id} type="button" role="radio" aria-checked={ativo} data-testid={`imp-modo-${m.id}`}
                    onClick={() => set("itens", { modo: m.id, separar: m.id === "separado" })}
                    className={`rounded-md border p-2 text-left text-sm transition-colors ${ativo ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border hover:bg-muted"}`}>
                    <span className="block font-medium">{m.nome}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{m.descricao}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {chave("Código da peça", cfg.itens.codigo_peca, (v) => set("itens", { codigo_peca: v }))}
              {chave("Tempo do serviço", cfg.itens.tempo, (v) => set("itens", { tempo: v }))}
              {chave("Valor unitário", cfg.itens.unitario, (v) => set("itens", { unitario: v }))}
            </div>
          </Bloco>
          <Bloco n={6} titulo="Observações">
            {chave("Mostrar observações", cfg.observacoes.mostrar, (v) => set("observacoes", { mostrar: v }))}
            <div className="space-y-1">
              <Label className="text-xs" htmlFor="imp-obs">Texto padrão (sai em toda impressão)</Label>
              <Textarea id="imp-obs" rows={3} maxLength={LIMITES.texto_padrao} value={cfg.observacoes.texto_padrao} placeholder="ex.: Garantia de 90 dias para serviços. Peças com garantia do fabricante."
                onChange={(e) => set("observacoes", { texto_padrao: e.target.value })} />
            </div>
            {numero("Linhas em branco para anotar", cfg.observacoes.linhas, LIMITES.linhas, (v) => set("observacoes", { linhas: v }))}
          </Bloco>
          <Bloco n={7} titulo="Rodapé">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs" htmlFor="imp-rodape">Texto do rodapé (máx. {LIMITES.rodape})</Label>
                <Textarea id="imp-rodape" rows={2} maxLength={LIMITES.rodape} value={cfg.rodape.texto} onChange={(e) => set("rodape", { texto: e.target.value })} />
              </div>
              <div className="space-y-1"><Label className="text-xs">Fonte do rodapé</Label>{fonteSel(cfg.rodape.fonte, (v) => set("rodape", { fonte: v }), "Fonte do rodapé", true)}</div>
              {numero("Tamanho do rodapé", cfg.rodape.tamanho, LIMITES.rodape_tam, (v) => set("rodape", { tamanho: v }))}
              {chave("Data/hora da impressão", cfg.rodape.data_impressao, (v) => set("rodape", { data_impressao: v }))}
              {chave("Linhas de assinatura", cfg.rodape.assinaturas, (v) => set("rodape", { assinaturas: v }))}
            </div>
          </Bloco>
          <Bloco n={0} titulo="Texto geral">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1"><Label className="text-xs">Fonte do corpo</Label>{fonteSel(cfg.corpo.fonte, (v) => set("corpo", { fonte: v }), "Fonte do corpo", true)}</div>
              {numero("Tamanho do texto", cfg.corpo.tamanho, LIMITES.corpo, (v) => set("corpo", { tamanho: v }))}
            </div>
          </Bloco>
        </div>

        <div className="space-y-2 xl:sticky xl:top-4 xl:self-start">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Prévia (dados de exemplo)</p>
            <Select value={previaTipo} onValueChange={(v) => setPreviaTipo(v as "os" | "orcamento")}>
              <SelectTrigger className="w-44" aria-label="Prévia de"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="os">Ordem de serviço</SelectItem><SelectItem value="orcamento">Orçamento</SelectItem></SelectContent>
            </Select>
          </div>
          {previaTipo === "orcamento" && !cfg.aplicar_orcamento && (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs">“Usar este modelo também no orçamento” está desligado: o orçamento sai no modelo simples.</p>
          )}
          <div ref={caixa} className="overflow-hidden rounded-lg border border-border bg-neutral-200 p-0" data-testid="previa-impressao">
            <div style={{ width: 794 * escala, height: 1123 * escala }}>
              <div style={{ width: 794, minHeight: 1123, transform: `scale(${escala})`, transformOrigin: "top left" }} className="bg-white shadow">
                <DocumentoImpresso cfg={cfg} d={exemplo} marcadores />
              </div>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">Os números azuis só aparecem aqui; na impressão não saem. O conteúdo pode passar de uma página quando houver muitos itens.</p>
        </div>
      </div>
    </div>
  );
}
