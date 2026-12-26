import { useEffect, useState } from "react";
import { diferencaPercentual, precoServico, type ConfigPreco } from "@/lib/precoServico";
import { TIPOS_VEICULO, fatorDoTipo } from "@/lib/tipoVeiculo";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/lib/supabase";
import { searchMulti } from "@/lib/search"; // FIX BUG-BUSCA-001
import { formatCurrency } from "@/lib/format";
import { NumericInput } from "@/components/layout/NumericInput";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useAuth } from "@/context/AuthContext";
import { AplicarPrecoSugerido, type ServicoParaPreco } from "@/components/catalogo/AplicarPrecoSugerido";
import { AplicarTempoSugerido, type ServicoParaTempo } from "@/components/catalogo/AplicarTempoSugerido";
import { ORIGEM_TEMPO, tempoSugerido, useServicosEstatisticas } from "@/lib/tempoServico";
import { CATEGORIAS_SERVICO, CATEGORIA_SERVICO_CLASS, COMPLEXIDADES, titleCase } from "@/lib/placa";
import type { CatalogoServico } from "@/types/database";

export const Route = createFileRoute("/_app/catalogo/servicos")({
  head: () => ({
    meta: [
      { title: "Catálogo de serviços | OficinaCalc Pro" },
      { name: "description", content: "Serviços padronizados com tempo e valor sugerido." },
      { property: "og:title", content: "Catálogo de serviços | OficinaCalc Pro" },
      { property: "og:description", content: "Serviços padronizados com tempo e valor sugerido." },
    ],
  }),
  component: ServicosPage,
});

const PAGE_SIZE = 20;
type Values = Partial<CatalogoServico>;

function ServicosPage() {
  const queryClient = useQueryClient();
  const { precificacao, config } = useConfigOficina();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Values | null>(null);
  const [target, setTarget] = useState<CatalogoServico | null>(null);
  const [saving, setSaving] = useState(false);

  const valorHora = precificacao?.valor_venda_base ?? 0;
  const fatorPadrao = config?.fator_diesel_leve ?? 1; // legado (fator_diesel_leve continua gravado por compatibilidade)
  const fatoresOficina = (config as { fatores_tipo?: Record<string, number> | null } | null)?.fatores_tipo ?? null; // VEI-TIPO-001
  const cfgPreco = config as ConfigPreco | null; // PRECO-001
  const { role } = useAuth();
  const estat = useServicosEstatisticas(); // TEMPO-001
  const podeAjustarPreco = role === "super_admin" || role === "gerencial" || role === "gestor"; // PRECO-002: mesma regra de quem edita o catálogo
  // PRECO-001: comparação de todo o catálogo (cobrado × sugerido pelo custo), para o resumo
  const resumoPrecos = useQuery({
    queryKey: ["catalogo_precos_resumo", valorHora, cfgPreco?.fatores_complexidade, fatoresOficina],
    enabled: valorHora > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("catalogo_servicos").select("id,nome,codigo,tempo_padrao,tempo_origem,complexidade,valor_venda,fatores_tipo").eq("ativo", true).limit(5000);
      if (error) throw new Error(error.message);
      let abaixo = 0, acima = 0, ok = 0, semFixo = 0, semTempo = 0;
      for (const sv of data ?? []) {
        const p = precoServico(sv as never, "carro", valorHora, cfgPreco);
        if (!(Number(sv.tempo_padrao) > 0)) { semTempo++; continue; } // sem tempo não dá para sugerir
        if (p.fixo == null) { semFixo++; continue; }
        const d = diferencaPercentual(p.fixo, p.sugerido) ?? 0;
        if (d <= -10) abaixo++; else if (d >= 10) acima++; else ok++;
      }
      return { abaixo, acima, ok, semFixo, semTempo, total: (data ?? []).length, servicos: (data ?? []) as unknown as ServicoParaPreco[] };
    },
  });

  useEffect(() => {
    const id = setTimeout(() => { setTerm(search); setPage(0); }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const query = useQuery({
    queryKey: ["catalogo_servicos", term, categoria, page],
    queryFn: async () => {
      let request = supabase
        .from("catalogo_servicos")
        .select("*", { count: "exact" })
        .order("nome");
      if (categoria !== "todas") request = request.eq("categoria", categoria);
      if (term.trim()) {
        // FIX BUG-BUSCA-001: busca com e sem acento
        request = request.or(searchMulti(["nome", "codigo"], term));
      }
      const { data, error, count } = await request.range(
        page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1,
      );
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as CatalogoServico[], count: count ?? 0 };
    },
  });

  const salvar = async () => {
    if (!editing) return;
    if (!editing.nome?.trim()) { toast.error("Informe o nome do serviço."); return; }
    setSaving(true);
    try {
      const payload = {
        codigo: editing.codigo ?? null,
        nome: editing.nome.trim(),
        descricao: editing.descricao ?? null,
        categoria: editing.categoria ?? null,
        tempo_padrao: Number(editing.tempo_padrao ?? 0),
        // TEMPO-001: tempo mudado à mão vira 'informado'; sem mudança mantém a origem
        // TEMPO-001: só vira 'informado' se a pessoa mexeu no tempo; senão mantém a origem (o 1 h padrão do formulário não conta)
        tempo_origem: !(Number(editing.tempo_padrao ?? 0) > 0) ? null
          : (editing as { _tempoTocado?: boolean })._tempoTocado ? "informado" : (editing.tempo_origem ?? null),
        complexidade: editing.complexidade ?? null,
        fator_diesel_leve: Number(editing.fatores_tipo?.["van"] ?? editing.fator_diesel_leve ?? fatorPadrao),
        // VEI-TIPO-001: ajuste próprio por tipo (só os preenchidos; vazio = usa o da oficina)
        fatores_tipo: (() => { const f = Object.fromEntries(Object.entries(editing.fatores_tipo ?? {}).filter(([, v]) => Number(v) > 0)); return Object.keys(f).length ? f : null; })(),
        // FEAT-CATALOGO-001: valor real cobrado (null = usa o calculado)
        valor_venda: editing.valor_venda != null && Number(editing.valor_venda) > 0 ? Number(editing.valor_venda) : null,
        ativo: editing.ativo ?? true,
      } as never;
      if (editing.id) {
        const { error } = await supabase.from("catalogo_servicos").update(payload).eq("id", editing.id);
        if (error) throw new Error(error.message);
        toast.success("Serviço atualizado.");
      } else {
        const { error } = await supabase.from("catalogo_servicos").insert(payload);
        if (error) throw new Error(error.message);
        toast.success("Serviço cadastrado.");
      }
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ["catalogo_servicos"] });
      void queryClient.invalidateQueries({ queryKey: ["catalogo_precos_resumo"] }); // as janelas de sugestão leem daqui
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar serviço.");
    } finally {
      setSaving(false);
    }
  };

  const inativar = useMutation({
    mutationFn: async (servico: CatalogoServico) => {
      const { error } = await supabase.from("catalogo_servicos").update({ ativo: false } as never).eq("id", servico.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Serviço inativado.");
      setTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["catalogo_servicos"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const toggleAtivo = useMutation({
    mutationFn: async (servico: CatalogoServico) => {
      const { error } = await supabase.from("catalogo_servicos").update({ ativo: !servico.ativo } as never).eq("id", servico.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["catalogo_servicos"] }); },
    onError: (error: Error) => toast.error(error.message),
  });

  const totalPages = Math.max(1, Math.ceil((query.data?.count ?? 0) / PAGE_SIZE));
  const previewTipos = TIPOS_VEICULO.map((t) => ({ t, valor: precoServico({ tempo_padrao: Number(editing?.tempo_padrao ?? 0), complexidade: editing?.complexidade ?? null, valor_venda: null, fatores_tipo: editing?.fatores_tipo }, t.id, valorHora, cfgPreco).sugerido }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Catálogo de serviços"
        description="Serviços com tempo, preço cobrado e o preço sugerido pelo custo da sua oficina."
        breadcrumbs={[{ label: "Início", to: "/dashboard" }, { label: "Serviços" }]}
        action={
          <Button onClick={() => setEditing({ tempo_padrao: 1, fator_diesel_leve: fatorPadrao, ativo: true })}>
            <Plus className="mr-2 size-4" /> Novo serviço
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou código"
            className="pl-9"
          />
        </div>
        <Select value={categoria} onValueChange={(value) => { setCategoria(value); setPage(0); }}>
          <SelectTrigger className="sm:w-56" aria-label="Filtrar por categoria"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as categorias</SelectItem>
            {CATEGORIAS_SERVICO.map((item) => (
              <SelectItem key={item} value={item}>{titleCase(item)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {resumoPrecos.data && resumoPrecos.data.total > 0 && (
        <div className="grid gap-3 sm:grid-cols-4" data-testid="resumo-precos">
          <div className="rounded-xl border border-danger-strong/30 bg-danger-strong/5 p-3"><p className="text-xs text-muted-foreground">Abaixo do sugerido (10% ou mais)</p><p className="text-2xl font-semibold text-danger">{resumoPrecos.data.abaixo}</p></div>
          <div className="rounded-xl border border-success-solid/30 bg-success-solid/5 p-3"><p className="text-xs text-muted-foreground">Perto do sugerido</p><p className="text-2xl font-semibold text-success">{resumoPrecos.data.ok}</p></div>
          <div className="rounded-xl border border-info-strong/30 bg-info-strong/5 p-3"><p className="text-xs text-muted-foreground">Acima do sugerido (10% ou mais)</p><p className="text-2xl font-semibold text-info">{resumoPrecos.data.acima}</p></div>
          <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Sem preço fixo (usam o sugerido)</p><p className="text-2xl font-semibold">{resumoPrecos.data.semFixo}</p></div>
          {resumoPrecos.data.semTempo > 0 && (
            <p className="rounded-lg border border-warning-strong/40 bg-warning-strong/10 p-2 text-xs text-warning-soft sm:col-span-4" data-testid="aviso-sem-tempo">
              {resumoPrecos.data.semTempo} serviço(s) estão sem o tempo padrão. Sem o tempo não dá para calcular o preço sugerido nem comparar.
              {" "}Use "Aplicar o tempo sugerido" para preencher pelo que a oficina já fez, ou edite o serviço e informe o tempo.
            </p>
          )}
          {podeAjustarPreco && (
            <div className="flex flex-wrap items-center gap-2 sm:col-span-4">
              <AplicarTempoSugerido servicos={resumoPrecos.data.servicos as unknown as ServicoParaTempo[]} estat={estat.data} valorHora={valorHora} cfg={cfgPreco} />
              <AplicarPrecoSugerido servicos={resumoPrecos.data.servicos} valorHora={valorHora} cfg={cfgPreco} />
            </div>
          )}
          <p className="text-[11px] text-muted-foreground sm:col-span-4">Sugerido = tempo × valor da hora da sua oficina ({formatCurrency(valorHora)}) × complexidade, para carro. Os ajustes ficam em Configurações → Precificação. Passe o mouse no preço para ver por tipo de veículo.</p>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Código</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Tempo</TableHead>
              <TableHead>Complexidade</TableHead>
              <TableHead title="Preço fixo do catálogo (o que a oficina cobra)">Preço cobrado</TableHead>
              <TableHead title="Tempo × valor da hora da oficina × complexidade (carro)">Sugerido pelo custo</TableHead>
              <TableHead>Diferença</TableHead>
              <TableHead>Ativo</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isLoading && (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell>
              </TableRow>
            )}
            {!query.isLoading && (query.data?.rows.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                  Nenhum serviço encontrado.
                </TableCell>
              </TableRow>
            )}
            {query.data?.rows.map((servico) => (
              <TableRow key={servico.id}>
                <TableCell className="font-mono text-xs">{servico.codigo ?? "—"}</TableCell>
                <TableCell className="font-medium">{servico.nome}</TableCell>
                <TableCell>
                  {servico.categoria ? (
                    <Badge variant="outline" className={CATEGORIA_SERVICO_CLASS[servico.categoria] ?? ""}>
                      {titleCase(servico.categoria)}
                    </Badge>
                  ) : "—"}
                </TableCell>
                <TableCell data-testid="tempo-celula">{(() => { // TEMPO-001: tempo + origem; sem tempo → sugestão
                  if (Number(servico.tempo_padrao) > 0) return <>{servico.tempo_padrao}h{servico.tempo_origem && servico.tempo_origem !== "informado" ? <span className="block text-[10px] text-muted-foreground">{ORIGEM_TEMPO[servico.tempo_origem]}</span> : null}</>;
                  const sug = tempoSugerido(servico, estat.data, valorHora, cfgPreco);
                  return sug ? <span className="text-xs text-warning" title={sug.detalhe}>≈ {sug.horas}h sugerido</span> : <span className="text-xs text-muted-foreground">—</span>;
                })()}</TableCell>
                <TableCell>{servico.complexidade ? titleCase(servico.complexidade) : "—"}</TableCell>
                {(() => { // PRECO-001: cobrado × sugerido (carro); passa o mouse para ver os outros tipos
                  const p = precoServico(servico, "carro", valorHora, cfgPreco);
                  const d = p.fixo != null ? diferencaPercentual(p.fixo, p.sugerido) : null;
                  const porTipo = TIPOS_VEICULO.map((t) => `${t.curto}: ${formatCurrency(precoServico(servico, t.id, valorHora, cfgPreco).aplicado)}`).join(" · ");
                  return <>
                    <TableCell className="font-medium" title={porTipo}>{p.fixo != null ? formatCurrency(p.fixo) : <span className="text-xs text-muted-foreground">usa o sugerido</span>}</TableCell>
                    <TableCell title={porTipo}>{Number(servico.tempo_padrao) > 0 ? formatCurrency(p.sugerido) : <span className="text-xs text-warning">informe o tempo</span>}</TableCell>
                    <TableCell data-testid="preco-diferenca">{d == null ? "—" : (
                      <Badge variant="outline" className={d <= -10 ? "border-danger-strong/50 text-danger" : d >= 10 ? "border-info-strong/50 text-info" : "border-success-solid/50 text-success"}>
                        {d === 0 ? "igual" : d < 0 ? `${Math.abs(d)}% abaixo` : `${d}% acima`}
                      </Badge>)}
                    </TableCell>
                  </>;
                })()}
                <TableCell>
                  <Switch checked={servico.ativo} onCheckedChange={() => toggleAtivo.mutate(servico)} aria-label={`${servico.nome} ativo`} />
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" aria-label={`Editar ${servico.nome}`} onClick={() => setEditing(servico)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Excluir ${servico.nome}`} onClick={() => setTarget(servico)}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{query.data?.count ?? 0} serviços</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
          <span>{page + 1} / {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
        </div>
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar serviço" : "Novo serviço"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Código</Label>
              <Input value={editing?.codigo ?? ""} onChange={(e) => setEditing((p) => ({ ...p, codigo: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input value={editing?.nome ?? ""} onChange={(e) => setEditing((p) => ({ ...p, nome: e.target.value }))} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Descrição</Label>
              <Textarea value={editing?.descricao ?? ""} onChange={(e) => setEditing((p) => ({ ...p, descricao: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={editing?.categoria ?? ""} onValueChange={(v) => setEditing((p) => ({ ...p, categoria: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {CATEGORIAS_SERVICO.map((item) => <SelectItem key={item} value={item}>{titleCase(item)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Complexidade</Label>
              <Select value={editing?.complexidade ?? ""} onValueChange={(v) => setEditing((p) => ({ ...p, complexidade: v as CatalogoServico["complexidade"] }))}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {COMPLEXIDADES.map((item) => <SelectItem key={item} value={item}>{titleCase(item)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tempo padrão (h)</Label>
              <Input type="number" step="0.25" min="0" value={editing?.tempo_padrao ?? 0}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setEditing((p) => ({ ...p, tempo_padrao: Number(e.target.value), _tempoTocado: true }) as Values)} />
            </div>
            <div className="space-y-2 sm:col-span-2" data-testid="servico-fatores">
              <Label>Ajuste próprio por tipo de veículo (opcional)</Label>
              <div className="grid grid-cols-5 gap-2">
                {TIPOS_VEICULO.map((t) => (
                  <label key={t.id} className="space-y-1 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1"><t.icone className={`size-3 ${t.cor}`} />{t.curto}</span>
                    <Input type="number" step="0.05" min="0.5" className="h-8 text-xs" placeholder={String(fatorDoTipo(t.id, null, fatoresOficina))}
                      value={editing?.fatores_tipo?.[t.id] ?? ""} onFocus={(e) => e.target.select()} data-testid={`servico-fator-${t.id}`}
                      onChange={(e) => setEditing((p) => ({ ...p, fatores_tipo: { ...(p?.fatores_tipo ?? {}), [t.id]: e.target.value === "" ? 0 : Number(e.target.value) } }))} />
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Vazio = usa o ajuste da oficina (Configurações → Precificação). Ex.: 1,30 = 30% a mais no tempo e no preço para esse tipo.</p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Valor de venda (valor real cobrado)</Label>
              <NumericInput step="0.01" min="0" placeholder="Deixe vazio para usar o valor calculado"
                value={editing?.valor_venda ?? ""}
                onChange={(e) => setEditing((p) => ({ ...p, valor_venda: e.target.value === "" ? null : Number(e.target.value) }))} />
              <p className="text-xs text-muted-foreground">Se preenchido, é usado no orçamento e na OS no lugar de tempo × valor hora × fator.</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm sm:col-span-2">
              <p className="text-muted-foreground">Valor hora: <strong>{formatCurrency(valorHora)}</strong></p>
              <p className="text-xs text-muted-foreground">Sugerido pelo custo (tempo × hora × complexidade × tipo):</p>
              <p className="flex flex-wrap gap-x-3">{previewTipos.map(({ t, valor }) => <span key={t.id}>{t.curto}: <strong>{formatCurrency(valor)}</strong></span>)}</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={() => void salvar()} disabled={saving}>
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => !open && setTarget(null)}
        title="Inativar serviço"
        description={`O serviço "${target?.nome ?? ""}" deixará de aparecer no catálogo ativo.`}
        confirmLabel="Inativar"
        destructive
        onConfirm={() => target && inativar.mutate(target)}
      />
    </div>
  );
}
