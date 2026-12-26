import { useState, useEffect } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { precoServico, type ConfigPreco } from "@/lib/precoServico";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft, Wrench, Package, DollarSign, Plus, Trash2,
  ChevronDown, AlertTriangle, Search, PackagePlus, Printer, MoreHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { TimerButton } from "@/components/os/TimerButton";
import { TempoRapido, semTempo } from "@/components/os/TempoRapido";
import { SemAcessoOS } from "@/components/os/SemAcessoOS";
import { STATUS_COLOR, STATUS_LABEL } from "@/components/os/OSCard";
import {
  useOrdem, useAtualizarStatusOS,
  usePecasEstoque, adicionarPecaOS, cadastrarPecaEAdicionarOS, removerPecaOS,
} from "@/hooks/useOrdens";
import type { OSStatus, PecaEstoque } from "@/hooks/useOrdens";
import { supabase } from "@/lib/supabase";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DadosEntradaOS } from "@/components/os/DadosEntradaOS";
import { ModalFaturar } from "@/components/os/ModalFaturar";
import { ResponsaveisOS } from "@/components/os/ResponsaveisOS";
import { EtapaStatus } from "@/components/os/EtapaStatus";
import { KitSugerido } from "@/components/os/KitSugerido";
import { HistoricoOS } from "@/components/os/HistoricoOS";
import { OrcamentosDaOS } from "@/components/os/OrcamentosDaOS";
import { ImpressaoOS } from "@/components/os/ImpressaoOS";
import { ChecklistDaOS } from "@/components/os/ChecklistDaOS";
import { PesquisaDaOS } from "@/components/os/PesquisaDaOS";
import { EnviarDocumento } from "@/components/impressao/EnviarDocumento";
import { useAuth } from "@/context/AuthContext";
import { podeAcessar } from "@/lib/permissoes";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PecaBuscaInput, Destaque } from "@/components/pecas/PecaBuscaInput";
import { MSG_BUSCA_VAZIA } from "@/lib/buscaPecas";

export const Route = createFileRoute("/_app/os/$id")({
  head: () => ({
    meta: [
      { title: "Ordem de Serviço | OficinaCalc Pro" },
      { name: "description", content: "Serviços, peças, cronômetro de execução e faturamento da OS." },
      { property: "og:title", content: "Ordem de Serviço | OficinaCalc Pro" },
      { property: "og:description", content: "Serviços, peças, cronômetro de execução e faturamento da OS." },
    ],
  }),
  component: OSDetalhePage,
});

const PODE_ADICIONAR: OSStatus[] = ["aberta", "aguardando_aprovacao", "em_execucao", "aguardando_peca"];

const PROXIMOS_STATUS: Partial<Record<OSStatus, { status: OSStatus; label: string }[]>> = {
  aberta: [
    { status: "em_execucao", label: "Iniciar OS" },
    { status: "aguardando_aprovacao", label: "Aguardando Aprovação" },
    { status: "aguardando_peca", label: "Aguardando Peça" },
    { status: "cancelada", label: "Cancelar OS" },
  ],
  // FEAT-OS-STATUS-001: fase que já existia no banco e agora aparece no fluxo
  aguardando_aprovacao: [
    { status: "em_execucao", label: "Aprovado: iniciar" },
    { status: "cancelada", label: "Cancelar OS" },
  ],
  em_execucao: [
    { status: "aguardando_aprovacao", label: "Aguardando Aprovação" },
    { status: "aguardando_peca", label: "Aguardando Peça" },
    { status: "concluida", label: "Concluir OS" },
  ],
  aguardando_peca: [
    { status: "em_execucao", label: "Retomar Execução" },
  ],
  concluida: [
    { status: "faturada", label: "Faturar OS" },
  ],
};

// ─── Modal de Adicionar Peça ─────────────────────────────────────────────────
interface ModalPecaProps {
  open: boolean;
  onClose: () => void;
  osId: string;
  os: import("@/hooks/useOrdens").OSRow;
  onSucesso: () => void;
}

function ModalAdicionarPeca({ open, onClose, osId, os, onSucesso }: ModalPecaProps) {
  const [tab, setTab] = useState<"estoque" | "novo" | "avulso">("estoque");
  const [busca, setBusca] = useState("");
  const [buscaDebounced, setBuscaDebounced] = useState("");
  const [pecaSelecionada, setPecaSelecionada] = useState<PecaEstoque | null>(null);
  const [quantidade, setQuantidade] = useState(1);
  const [valorOverride, setValorOverride] = useState<number | null>(null);
  const [salvando, setSalvando] = useState(false);

  // Cadastro rápido
  const [novoCodigo, setNovoCodigo] = useState("");
  const [novoNome, setNovoNome] = useState("");
  const [novoCusto, setNovoCusto] = useState(0);
  const [novoVenda, setNovoVenda] = useState(0);
  const [novoQtdInicial, setNovoQtdInicial] = useState(1);
  const [novoQtdOS, setNovoQtdOS] = useState(1);

  // Avulso
  const [avulsoNome, setAvulsoNome] = useState("");
  const [avulsoQtd, setAvulsoQtd] = useState(1);
  const [avulsoValor, setAvulsoValor] = useState(0);

  const { data: pecas = [], isLoading: buscando } = usePecasEstoque(buscaDebounced);

  const resetar = () => {
    setBusca(""); setBuscaDebounced(""); setPecaSelecionada(null);
    setQuantidade(1); setValorOverride(null);
    setNovoCodigo(""); setNovoNome(""); setNovoCusto(0); setNovoVenda(0);
    setNovoQtdInicial(1); setNovoQtdOS(1);
    setAvulsoNome(""); setAvulsoQtd(1); setAvulsoValor(0);
    setTab("estoque");
  };

  const handleFechar = () => { resetar(); onClose(); };

  const handleAdicionarDoEstoque = async () => {
    if (!pecaSelecionada) { toast.error("Selecione uma peça do estoque."); return; }
    if (quantidade <= 0) { toast.error("Quantidade inválida."); return; }
    setSalvando(true);
    try {
      await adicionarPecaOS({
        osId, os,
        pecaId: pecaSelecionada.id,
        nomePeca: pecaSelecionada.nome,
        quantidade,
        valorUnitario: valorOverride ?? pecaSelecionada.valor_venda,
        avulso: false,
      });
      toast.success(`${pecaSelecionada.nome} adicionada à OS.`);
      handleFechar();
      onSucesso();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao adicionar peça");
    } finally { setSalvando(false); }
  };

  const handleCadastrarENovo = async () => {
    if (!novoCodigo.trim() || !novoNome.trim()) { toast.error("Código e nome são obrigatórios."); return; }
    if (novoVenda <= 0) { toast.error("Informe o valor de venda."); return; }
    if (novoQtdOS <= 0) { toast.error("Quantidade para OS inválida."); return; }
    setSalvando(true);
    try {
      await cadastrarPecaEAdicionarOS({
        osId, os,
        codigo: novoCodigo.trim(),
        nome: novoNome.trim(),
        valorCusto: novoCusto,
        valorVenda: novoVenda,
        quantidadeInicial: novoQtdInicial,
        quantidadeOS: novoQtdOS,
      });
      toast.success(`${novoNome} cadastrada no estoque e adicionada à OS.`);
      handleFechar();
      onSucesso();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao cadastrar peça");
    } finally { setSalvando(false); }
  };

  const handleAdicionarAvulso = async () => {
    if (!avulsoNome.trim()) { toast.error("Informe o nome da peça."); return; }
    if (avulsoValor <= 0) { toast.error("Informe o valor unitário."); return; }
    setSalvando(true);
    try {
      await adicionarPecaOS({
        osId, os,
        pecaId: null,
        nomePeca: avulsoNome.trim(),
        quantidade: avulsoQtd,
        valorUnitario: avulsoValor,
        avulso: true,
      });
      toast.warning(`Peça "${avulsoNome}" adicionada como avulsa. Lembre de cadastrá-la no estoque.`);
      handleFechar();
      onSucesso();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao adicionar peça avulsa");
    } finally { setSalvando(false); }
  };

  const valorFinal = valorOverride ?? pecaSelecionada?.valor_venda ?? 0;
  const subtotalEstoque = valorFinal * quantidade;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleFechar()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="size-4" /> Adicionar Peça
          </DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="w-full">
            <TabsTrigger value="estoque" className="flex-1">
              <Search className="mr-1 size-3" /> Do Estoque
            </TabsTrigger>
            <TabsTrigger value="novo" className="flex-1">
              <PackagePlus className="mr-1 size-3" /> Cadastrar Nova
            </TabsTrigger>
            <TabsTrigger value="avulso" className="flex-1">
              <AlertTriangle className="mr-1 size-3" /> Avulsa
            </TabsTrigger>
          </TabsList>

          {/* ABA: Do Estoque */}
          <TabsContent value="estoque" className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Buscar no estoque</Label>
              {/* FEAT-BUSCA-001: debounce dentro do componente */}
              <PecaBuscaInput autoFocus carregando={buscando}
                onBuscar={(t) => { setBusca(t); setBuscaDebounced(t); }} />
            </div>

            <div className="max-h-48 overflow-y-auto rounded-lg border border-border divide-y divide-border">
              {buscando && (
                <p className="text-xs text-muted-foreground text-center py-4">Buscando...</p>
              )}
              {!buscando && pecas.length === 0 && (
                <div className="text-center py-6 space-y-2">
                  <p className="text-sm text-muted-foreground">{buscaDebounced.trim() ? MSG_BUSCA_VAZIA : "Nenhuma peça encontrada."}</p>
                  <Button size="sm" variant="outline" onClick={() => setTab("novo")}>
                    <PackagePlus className="mr-1 size-3" /> Cadastrar nova peça
                  </Button>
                </div>
              )}
              {pecas.map((p) => {
                const semEstoque = p.quantidade_estoque <= 0;
                const estoquebaixo = p.quantidade_estoque > 0 && p.quantidade_estoque <= p.quantidade_minima;
                return (
                  <div
                    key={p.id}
                    onClick={() => !semEstoque && setPecaSelecionada(p)}
                    className={cn(
                      "flex items-center justify-between px-3 py-2 text-sm cursor-pointer transition-colors",
                      pecaSelecionada?.id === p.id ? "bg-primary/10" : "hover:bg-muted/50",
                      semEstoque && "opacity-40 cursor-not-allowed"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="font-medium"><Destaque texto={p.nome} termo={buscaDebounced} /></p>
                      <p className="text-xs text-muted-foreground">
                        <Destaque texto={[p.codigo, p.referencia_fabricante].filter(Boolean).join(" · ")} termo={buscaDebounced} />
                        {p.marca ? <> · <Destaque texto={p.marca} termo={buscaDebounced} /></> : null}
                        {p.localizacao ? ` · ${p.localizacao}` : ""}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-semibold">{p.valor_venda.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
                      <p className={cn("text-xs", semEstoque ? "text-destructive" : estoquebaixo ? "text-warning" : "text-success")}>
                        {semEstoque ? "Sem estoque" : `${p.quantidade_estoque} un.${estoquebaixo ? " ⚠️" : ""}`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {pecaSelecionada && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-3">
                <p className="text-sm font-medium">{pecaSelecionada.nome}</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Quantidade *</Label>
                    <Input
                      type="number" min={1} max={pecaSelecionada.quantidade_estoque}
                      value={quantidade}
                      onChange={(e) => setQuantidade(Number(e.target.value))}
                    />
                    <p className="text-xs text-muted-foreground">Máx: {pecaSelecionada.quantidade_estoque}</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Valor unitário</Label>
                    <Input
                      type="number" min={0} step={0.01}
                      value={valorOverride ?? pecaSelecionada.valor_venda}
                      onChange={(e) => setValorOverride(Number(e.target.value))}
                    />
                    <p className="text-xs text-muted-foreground">Tabela: {pecaSelecionada.valor_venda.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
                  </div>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="text-sm text-muted-foreground">
                    Subtotal: <strong>{subtotalEstoque.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong>
                  </span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPecaSelecionada(null)}>Cancelar</Button>
                    <Button size="sm" onClick={handleAdicionarDoEstoque} disabled={salvando}>
                      {salvando ? "Adicionando..." : "Confirmar"}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </TabsContent>

          {/* ABA: Cadastrar Nova */}
          <TabsContent value="novo" className="space-y-3 pt-2">
            <div className="rounded-lg border border-warning-strong/30 bg-warning-strong/5 px-3 py-2">
              <p className="text-xs text-warning">
                A peça será cadastrada no estoque e adicionada à OS automaticamente.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Código *</Label>
                <Input value={novoCodigo} onChange={(e) => setNovoCodigo(e.target.value)} placeholder="Ex: FLT-001" />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs">Nome *</Label>
                <Input value={novoNome} onChange={(e) => setNovoNome(e.target.value)} placeholder="Ex: Filtro de combustível Bosch" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Valor de custo</Label>
                <Input type="number" min={0} step={0.01} value={novoCusto} onChange={(e) => setNovoCusto(Number(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Valor de venda *</Label>
                <Input type="number" min={0} step={0.01} value={novoVenda} onChange={(e) => setNovoVenda(Number(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Qtd. inicial estoque</Label>
                <Input type="number" min={0} value={novoQtdInicial} onChange={(e) => setNovoQtdInicial(Number(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Qtd. para esta OS *</Label>
                <Input type="number" min={1} value={novoQtdOS} onChange={(e) => setNovoQtdOS(Number(e.target.value))} />
              </div>
            </div>
            <div className="flex justify-between items-center pt-1">
              <span className="text-sm text-muted-foreground">
                Subtotal OS: <strong>{(novoVenda * novoQtdOS).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong>
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleFechar}>Cancelar</Button>
                <Button size="sm" onClick={handleCadastrarENovo} disabled={salvando}>
                  {salvando ? "Salvando..." : "Cadastrar e Adicionar"}
                </Button>
              </div>
            </div>
          </TabsContent>

          {/* ABA: Avulso (emergência) */}
          <TabsContent value="avulso" className="space-y-3 pt-2">
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 space-y-1">
              <p className="text-xs font-medium text-destructive flex items-center gap-1">
                <AlertTriangle className="size-3" /> Uso para emergências apenas
              </p>
              <p className="text-xs text-muted-foreground">
                Peças avulsas não decrementam o estoque e aparecem como pendência no relatório.
                Prefira buscar no estoque ou cadastrar a peça.
              </p>
            </div>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Nome da peça *</Label>
                <Input value={avulsoNome} onChange={(e) => setAvulsoNome(e.target.value)} placeholder="Ex: Parafuso M8 x 30" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Quantidade</Label>
                  <Input type="number" min={1} value={avulsoQtd} onChange={(e) => setAvulsoQtd(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Valor unitário *</Label>
                  <Input type="number" min={0} step={0.01} value={avulsoValor} onChange={(e) => setAvulsoValor(Number(e.target.value))} />
                </div>
              </div>
            </div>
            <div className="flex justify-between items-center pt-1">
              <span className="text-sm text-muted-foreground">
                Subtotal: <strong>{(avulsoValor * avulsoQtd).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong>
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleFechar}>Cancelar</Button>
                <Button size="sm" variant="destructive" onClick={handleAdicionarAvulso} disabled={salvando}>
                  {salvando ? "Salvando..." : "Adicionar Avulsa"}
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

// ─── Página Principal ─────────────────────────────────────────────────────────
function OSDetalhePage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading } = useOrdem(id);
  const { role } = useAuth();
  const { config: oficinaCfg } = useConfigOficina();
  const atualizarStatus = useAtualizarStatusOS();

  const [faturando, setFaturando] = useState(false);
  const [servicoAtivoId, setServicoAtivoId] = useState<string | null>(null);
  const [modalServico, setModalServico] = useState(false);
  const [modalPeca, setModalPeca] = useState(false);
  const [servicoOpen, setServicoOpen] = useState(false);
  const [novoServico, setNovoServico] = useState({ servico_id: "", nome_servico: "", tempo_estimado: 0, valor_unitario: 0, quantidade: 1 });
  const [salvandoServico, setSalvandoServico] = useState(false);
  const { valorHoraBase } = useConfigOficina();

  const catalogo = useQuery({
    queryKey: ["catalogo-select"],
    queryFn: async () => {
      const { data } = await supabase.from("catalogo_servicos").select("id,nome,tempo_padrao,fator_diesel_leve,fatores_tipo,complexidade,valor_venda").eq("ativo", true).order("nome").limit(500);
      return data ?? [];
    },
  });

  if (isLoading) return <LoadingSkeleton />;
  if (!data) return <SemAcessoOS id={id} />; // OS-ACESSO-001

  const { os, servicos, pecas } = data;
  const podeEditar = PODE_ADICIONAR.includes(os.status);
  const podeOrcar = podeAcessar("/orcamentos", role);
  const proximosBotoes = PROXIMOS_STATUS[os.status] ?? [];
  // VISUAL-V2: a ação que faz a OS andar (faturar > concluir > iniciar/retomar) fica em destaque
  const principal = ["faturada", "concluida", "em_execucao"].map((st) => proximosBotoes.find((b) => b.status === st)).find(Boolean) ?? null;
  const outros = proximosBotoes.filter((b) => b !== principal);

  // F5: abre a janela de faturamento (forma de pagamento, parcelas, recebido agora) — os_faturar no banco
  const handleFaturar = async () => { setFaturando(true); };

  const handleMudarStatus = async (status: OSStatus) => {
    if (status === "faturada") { await handleFaturar(); return; }
    await atualizarStatus.mutateAsync({ id, status });
    qc.invalidateQueries({ queryKey: ["ordem", id] });
  };

  const handleAdicionarServico = async () => {
    if (!novoServico.nome_servico || novoServico.valor_unitario <= 0) {
      toast.error("Preencha nome e valor do serviço.");
      return;
    }
    setSalvandoServico(true);
    try {
      const subtotal = novoServico.valor_unitario * novoServico.quantidade;
      const { error } = await supabase.from("os_servicos").insert({
        os_id: id,
        servico_id: novoServico.servico_id || null,
        nome_servico: novoServico.nome_servico,
        tempo_estimado: novoServico.tempo_estimado,
        valor_unitario: novoServico.valor_unitario,
        quantidade: novoServico.quantidade,
        subtotal,
        status: "pendente",
        fator_complexidade: 1,
        tempo_real: 0,
        tempo_acumulado_segundos: 0,
        ordem: servicos.length,
      } as never);
      if (error) throw new Error(error.message);
      const novoTotalMO = os.total_mao_obra + subtotal;
      await supabase.from("ordens_servico").update({
        total_mao_obra: novoTotalMO,
        total_geral: novoTotalMO + os.total_pecas - os.desconto,
        tempo_total_estimado: os.tempo_total_estimado + novoServico.tempo_estimado,
      } as never).eq("id", id);
      toast.success("Serviço adicionado!");
      setModalServico(false);
      setNovoServico({ servico_id: "", nome_servico: "", tempo_estimado: 0, valor_unitario: 0, quantidade: 1 });
      qc.invalidateQueries({ queryKey: ["ordem", id] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao adicionar serviço");
    } finally { setSalvandoServico(false); }
  };

  const handleRemoverServico = async (servicoId: string, subtotal: number) => {
    const { error } = await supabase.from("os_servicos").delete().eq("id", servicoId);
    if (error) { toast.error("Erro ao remover serviço"); return; }
    const novoTotalMO = Math.max(0, os.total_mao_obra - subtotal);
    await supabase.from("ordens_servico").update({
      total_mao_obra: novoTotalMO,
      total_geral: novoTotalMO + os.total_pecas - os.desconto,
    } as never).eq("id", id);
    toast.success("Serviço removido.");
    qc.invalidateQueries({ queryKey: ["ordem", id] });
  };

  const handleRemoverPeca = async (osPecaId: string, pecaId: string | null, avulso: boolean, quantidade: number, subtotal: number) => {
    try {
      await removerPecaOS({ osPecaId, pecaId, avulso, quantidade, subtotal, osId: id, os });
      toast.success("Peça removida e estoque restaurado.");
      qc.invalidateQueries({ queryKey: ["ordem", id] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao remover peça");
    }
  };

  const selecionarDoCatalogo = (s: { id: string; nome: string; tempo_padrao: number; fator_diesel_leve: number | null; valor_venda?: number | null; fatores_tipo?: unknown; complexidade?: string | null }) => {
    // PRECO-001: preço sugerido pelo custo (tempo × hora × complexidade × tipo) ou fixo, conforme a oficina
    const pr = precoServico(s, os.veiculos?.tipo_veiculo, valorHoraBase, oficinaCfg as ConfigPreco | null);
    setNovoServico({ servico_id: s.id, nome_servico: s.nome, tempo_estimado: pr.tempo, valor_unitario: pr.aplicado, quantidade: 1 });
    setServicoOpen(false);
  };

  const pecasAvulsas = pecas.filter((p) => p.avulso);

  return (
    <>
    {/* FEAT-IMP-003: folha de impressão (só no imprimir/PDF), modelo de Configurações > Impressão */}
    <ImpressaoOS os={os} servicos={servicos} pecas={pecas} oficina={oficinaCfg} />
    <div className="space-y-6 max-w-4xl print:hidden">
      <PageHeader
        title={os.numero}
        breadcrumbs={[{ label: "OS", to: "/os" }, { label: os.numero }]}
        action={
          // VISUAL-V2: ação principal em destaque; no celular as outras vão para "Mais"
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {principal && (
              <Button
                className={`order-first h-11 w-full text-base sm:order-last sm:h-9 sm:w-auto sm:text-sm ${principal.status === "faturada" ? "bg-success-solid hover:bg-emerald-700" : ""}`}
                onClick={() => handleMudarStatus(principal.status)}
                disabled={atualizarStatus.isPending}
                data-testid="os-acao-principal"
              >
                {principal.status === "faturada" && <DollarSign className="mr-2 size-4" />}
                {principal.label}
              </Button>
            )}
            <Button variant="outline" className="h-11 sm:h-9" onClick={() => navigate({ to: "/os" })}>
              <ArrowLeft className="mr-2 size-4" /> Voltar
            </Button>
            <Button variant="outline" className="hidden sm:inline-flex" onClick={() => window.print()} data-testid="btn-imprimir-os">
              <Printer className="mr-2 size-4" /> Imprimir
            </Button>
            {/* FEAT-ENVIO-DOC-001: OS formatada em PDF/imagem para o cliente */}
            <EnviarDocumento
              alvo={() => document.querySelector<HTMLElement>('[data-testid="impressao-os"]')}
              titulo={`Ordem de serviço ${os.numero}`}
              telefone={os.clientes?.telefone}
              clienteNome={os.clientes?.nome}
              oficinaNome={oficinaCfg?.nome_oficina}
              margemMm={0}
              size="default"
              className="h-11 sm:h-9"
            />
            {outros.map((btn) => (
              <Button
                key={btn.status}
                variant={btn.status === "cancelada" ? "destructive" : "outline"}
                className="hidden sm:inline-flex"
                onClick={() => handleMudarStatus(btn.status)}
                disabled={atualizarStatus.isPending}
              >
                {btn.label}
              </Button>
            ))}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-11 sm:hidden" data-testid="os-mais-acoes"><MoreHorizontal className="mr-2 size-4" /> Mais</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem className="h-11" onSelect={() => window.print()}><Printer className="mr-2 size-4" /> Imprimir</DropdownMenuItem>
                {outros.length > 0 && <DropdownMenuSeparator />}
                {outros.map((btn) => (
                  <DropdownMenuItem key={btn.status} className={`h-11 ${btn.status === "cancelada" ? "text-destructive" : ""}`}
                    disabled={atualizarStatus.isPending} onSelect={() => handleMudarStatus(btn.status)}>
                    {btn.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      />

      {/* OS importada do sistema antigo */}
      {os.origem === "historico" && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            os.conferir_importacao ? "border-warning-strong/30 bg-warning-strong/10" : "border-border bg-muted/40"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">Histórico importado</Badge>
            {os.numero_origem && <span className="text-muted-foreground">OS nº {os.numero_origem} no sistema antigo</span>}
            {os.tipo_atendimento && <span className="text-muted-foreground">· {os.tipo_atendimento}</span>}
            {os.conferir_importacao && (
              <Badge className="bg-warning-strong/20 text-warning-strong border-warning-strong/30">Conferir importação</Badge>
            )}
          </div>
          {os.obs_importacao && <p className="mt-1 text-muted-foreground">{os.obs_importacao}</p>}
        </div>
      )}

      {/* Alerta de peças avulsas */}
      {pecasAvulsas.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-warning-strong/30 bg-warning-strong/10 px-4 py-3">
          <AlertTriangle className="size-4 text-warning shrink-0 mt-0.5" />
          <p className="text-sm text-warning">
            <strong>{pecasAvulsas.length} peça(s) avulsa(s)</strong> nesta OS não estão vinculadas ao estoque.
            Cadastre-as no catálogo de peças para manter a integridade dos relatórios.
          </p>
        </div>
      )}

      {/* Cards de info */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Status", value: <EtapaStatus tipo="os" id={os.id} fase={os.status} statusConfigId={os.status_config_id} podeEditar={!["faturada", "cancelada"].includes(os.status)} invalidar={[["ordem", id], ["ordens-kanban"]]} /> },
          { label: "Cliente", value: os.clientes?.nome ?? "—" },
          { label: "Veículo", value: os.veiculos ? [os.veiculos.placa, [os.veiculos.marca, os.veiculos.modelo].filter(Boolean).join(" ")].filter(Boolean).join(" · ") : "—" },
          { label: "Abertura", value: new Date(os.data_abertura).toLocaleDateString("pt-BR") },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="p-3">
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <div className="mt-0.5 text-sm font-medium">{item.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {faturando && (
        <ModalFaturar os={{ id: os.id, numero: os.numero, total_geral: Number(os.total_geral ?? 0), clientes: os.clientes ?? null }}
          onClose={() => setFaturando(false)}
          onFaturada={() => { setFaturando(false); void qc.invalidateQueries({ queryKey: ["ordem", id] }); void qc.invalidateQueries({ queryKey: ["contas-receber"] }); }} />
      )}
      {/* FEAT-OS-ENTRADA-001: KM, previsão, urgência e relato do cliente */}
      {os.origem !== "historico" && <DadosEntradaOS os={os} podeEditar={podeEditar} />}
      {/* FEAT-COM-001: consultor, mecânicos de cada serviço e quem vendeu cada peça (rateio) — base da comissão */}
      {os.origem !== "historico" && <ResponsaveisOS osId={os.id} status={os.status} servicos={servicos} pecas={pecas} />}
      {/* FEAT-OS-CHECKLIST-001: vistoria na chegada (combustível, avarias, fotos, ciência do cliente) */}
      {os.origem !== "historico" && <ChecklistDaOS osId={os.id} podePreencher={!["faturada", "cancelada"].includes(os.status)} />}
      {/* FEAT-MKT-001: pesquisa de satisfação pós-serviço */}
      {os.origem !== "historico" && <PesquisaDaOS os={{ id: os.id, cliente_id: os.cliente_id, status: os.status }} />}
      {/* FEAT-ORC-OS-001: orçamento do diagnóstico, aprovação por item e recusados */}
      {os.origem !== "historico" && (
        <OrcamentosDaOS osId={os.id} podeCriar={podeOrcar && ["aberta", "aguardando_aprovacao", "em_execucao", "aguardando_peca"].includes(os.status)} />
      )}
      {/* FE-009: quem mudou o quê, quando e quanto (registrado pelo banco) */}
      {os.origem !== "historico" && <HistoricoOS osId={os.id} />}

      {/* Serviços */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Wrench className="size-4" /> Serviços ({servicos.length})
            </CardTitle>
            {podeEditar && (
              <Button size="sm" variant="outline" onClick={() => setModalServico(true)}>
                <Plus className="mr-1 size-3" /> Adicionar
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {servicos.length === 0 && <p className="text-sm text-muted-foreground py-4">Nenhum serviço adicionado.</p>}
          {servicos.map((s) => {
            // FEAT-OS-001: considera também o serviço já em execução no banco (ex.: OS criada com execução iniciada)
            const ativoId = servicoAtivoId ?? servicos.find((x) => x.status === "em_execucao")?.id ?? null;
            const temOutroAtivo = !!(ativoId && ativoId !== s.id);
            const podeRemover = podeEditar && s.status === "pendente";
            return (
              <div key={s.id} className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-sm">{s.nome_servico}
                    <EtapaStatus tipo="servico" id={s.id} fase={s.status} statusConfigId={s.status_config_id} tamanho="sm"
                      podeEditar={!["faturada", "cancelada"].includes(os.status)} invalidar={[["ordem", id], ["os-servicos", id]]} />
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Est: {s.tempo_estimado}h · {s.valor_unitario.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} × {s.quantidade}
                  </p>
                  {/* TEMPO-002: serviço concluído sem tempo → um toque opcional (não aparece em OS importada/cancelada) */}
                  {semTempo(s) && os.origem !== "historico" && os.status !== "cancelada" && (
                    <div className="mt-2 max-w-md">
                      <TempoRapido compacto servicoId={s.id} onSalvo={() => { void qc.invalidateQueries({ queryKey: ["servicos_estatisticas"] }); }} />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <TimerButton  servico={s}  osId={id}  osStatus={os.status}  temOutroAtivo={temOutroAtivo}  onIniciar={() => setServicoAtivoId(s.id)}/>
                  {podeRemover && (
                    <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive size-7" aria-label={`Remover ${s.nome_servico}`} onClick={() => handleRemoverServico(s.id, s.subtotal)}>
                      <Trash2 className="size-3" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* FEAT-OS-KIT-001: peças que costumam acompanhar os serviços desta OS (com baixa de estoque ao adicionar) */}
      {podeEditar && os.origem !== "historico" && servicos.length > 0 && (
        <KitSugerido
          servicos={servicos.filter((s) => (s.status as string) !== "cancelado").map((s) => ({ servico_id: s.servico_id, nome: s.nome_servico }))}
          veiculoId={os.veiculo_id}
          pecasJaIncluidas={pecas.filter((p) => p.peca_id).map((p) => p.peca_id!)}
          onAdicionar={async (lista) => {
            const falhas: string[] = [];
            for (const p of lista) {
              try {
                await adicionarPecaOS({ osId: id, os, pecaId: p.peca_id, nomePeca: p.nome, quantidade: p.quantidade, valorUnitario: p.valor_venda, avulso: false });
              } catch (err) {
                falhas.push(`${p.nome}: ${err instanceof Error ? err.message : "erro"}`);
              }
            }
            await qc.invalidateQueries({ queryKey: ["ordem", id] });
            const ok = lista.length - falhas.length;
            if (ok) toast.success(`${ok} peça(s) adicionada(s) com baixa no estoque.`);
            if (falhas.length) toast.error(`Não adicionadas: ${falhas.join("; ")}`);
          }}
        />
      )}

      {/* Peças */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="size-4" /> Peças ({pecas.length})
              {pecasAvulsas.length > 0 && (
                <Badge variant="outline" className="text-warning border-warning text-xs">
                  {pecasAvulsas.length} avulsa(s)
                </Badge>
              )}
            </CardTitle>
            {podeEditar && (
              <Button size="sm" variant="outline" onClick={() => setModalPeca(true)}>
                <Plus className="mr-1 size-3" /> Adicionar
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {pecas.length === 0 && <p className="text-sm text-muted-foreground py-3">Nenhuma peça adicionada.</p>}
          {pecas.map((p) => (
            <div key={p.id} className="py-2 flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span>{p.nome_peca} × {p.quantidade}</span>
                {p.avulso && (
                  <Badge variant="outline" className="text-warning border-warning text-xs">avulsa</Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-medium">{p.subtotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
                {podeEditar && (
                  <Button
                    size="icon" variant="ghost"
                    className="text-destructive hover:text-destructive size-7"
                    onClick={() => handleRemoverPeca(p.id, p.peca_id, p.avulso, p.quantidade, p.subtotal)}
                  >
                    <Trash2 className="size-3" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Totais */}
      <Card>
        <CardContent className="p-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Mão de Obra", value: os.total_mao_obra },
            { label: "Peças", value: os.total_pecas },
            { label: "Desconto", value: -os.desconto },
            { label: "Total Geral", value: os.total_geral },
          ].map((item) => (
            <div key={item.label}>
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className="text-sm font-semibold">{item.value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {!podeEditar && os.status !== "faturada" && (
        <p className="text-xs text-muted-foreground text-center">
          OS {STATUS_LABEL[os.status].toLowerCase()} — não é possível adicionar itens. Para serviços adicionais, utilize o recurso de Complemento de OS.
        </p>
      )}

      {/* Modal Adicionar Serviço */}
      <Dialog open={modalServico} onOpenChange={setModalServico}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Adicionar Serviço</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Selecionar do catálogo (opcional)</Label>
              <Popover open={servicoOpen} onOpenChange={setServicoOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {novoServico.nome_servico || "Buscar no catálogo..."}
                    <ChevronDown className="ml-2 size-4 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Buscar serviço..." />
                    <CommandList>
                      <CommandEmpty>Nenhum serviço encontrado.</CommandEmpty>
                      <CommandGroup>
                        {(catalogo.data ?? []).map((s) => (
                          <CommandItem key={s.id} value={s.nome} onSelect={() => selecionarDoCatalogo(s)}>
                            {s.nome} ({s.tempo_padrao}h)
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-1.5">
              <Label>Nome do serviço *</Label>
              <Input value={novoServico.nome_servico} onChange={(e) => setNovoServico((p) => ({ ...p, nome_servico: e.target.value }))} placeholder="Ex: Troca de velas" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Tempo (h)</Label>
                <Input type="number" min={0} step={0.25} value={novoServico.tempo_estimado} onChange={(e) => setNovoServico((p) => ({ ...p, tempo_estimado: Number(e.target.value) }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Valor unit.</Label>
                <Input type="number" min={0} step={0.01} value={novoServico.valor_unitario} onChange={(e) => setNovoServico((p) => ({ ...p, valor_unitario: Number(e.target.value) }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Qtd</Label>
                <Input type="number" min={1} value={novoServico.quantidade} onChange={(e) => setNovoServico((p) => ({ ...p, quantidade: Number(e.target.value) }))} />
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">
                Subtotal: {(novoServico.valor_unitario * novoServico.quantidade).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setModalServico(false)}>Cancelar</Button>
                <Button onClick={handleAdicionarServico} disabled={salvandoServico}>
                  {salvandoServico ? "Salvando..." : "Adicionar"}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Adicionar Peça — com integridade de estoque */}
      <ModalAdicionarPeca
        open={modalPeca}
        onClose={() => setModalPeca(false)}
        osId={id}
        os={os}
        onSucesso={() => qc.invalidateQueries({ queryKey: ["ordem", id] })}
      />
    </div>
    </>
  );
}
