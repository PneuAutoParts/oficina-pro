import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Wrench, Package, DollarSign, Plus, Trash2, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { TimerButton } from "@/components/os/TimerButton";
import { STATUS_COLOR, STATUS_LABEL } from "@/components/os/OSCard";
import { useOrdem, useAtualizarStatusOS, faturarOS } from "@/hooks/useOrdens";
import type { OSStatus } from "@/hooks/useOrdens";
import { supabase } from "@/lib/supabase";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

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

// Lock matrix conforme spec — quais status permitem adicionar itens
const PODE_ADICIONAR: OSStatus[] = ["aberta", "em_execucao", "aguardando_peca"];

const PROXIMOS_STATUS: Partial<Record<OSStatus, { status: OSStatus; label: string }[]>> = {
  aberta: [
    { status: "em_execucao", label: "Iniciar OS" },
    { status: "aguardando_peca", label: "Aguardando Peça" },
    { status: "cancelada", label: "Cancelar OS" },
  ],
  em_execucao: [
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

function OSDetalhePage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading } = useOrdem(id);
  const atualizarStatus = useAtualizarStatusOS();

  const [faturando, setFaturando] = useState(false);
  const [servicoAtivoId, setServicoAtivoId] = useState<string | null>(null);
  const [modalServico, setModalServico] = useState(false);
  const [modalPeca, setModalPeca] = useState(false);
  const [servicoOpen, setServicoOpen] = useState(false);

  // Form adicionar serviço
  const [novoServico, setNovoServico] = useState({ servico_id: "", nome_servico: "", tempo_estimado: 0, valor_unitario: 0, quantidade: 1 });
  const [salvandoServico, setSalvandoServico] = useState(false);

  // Form adicionar peça
  const [novaPeca, setNovaPeca] = useState({ nome_peca: "", quantidade: 1, valor_unitario: 0 });
  const [salvandoPeca, setSalvandoPeca] = useState(false);

  // Catálogo para autocomplete
  const catalogo = useQuery({
    queryKey: ["catalogo-select"],
    queryFn: async () => {
      const { data } = await supabase.from("catalogo_servicos").select("id,nome,tempo_padrao,fator_diesel_leve").eq("ativo", true).order("nome").limit(500);
      return data ?? [];
    },
  });

  if (isLoading) return <LoadingSkeleton />;
  if (!data) return <div className="text-center py-20 text-muted-foreground">OS não encontrada.</div>;

  const { os, servicos, pecas } = data;
  const podeEditar = PODE_ADICIONAR.includes(os.status);
  const proximosBotoes = PROXIMOS_STATUS[os.status] ?? [];

  const handleFaturar = async () => {
    setFaturando(true);
    try {
      await faturarOS(id, os);
      await atualizarStatus.mutateAsync({ id, status: "faturada" });
      qc.invalidateQueries({ queryKey: ["ordem", id] });
      toast.success("OS faturada! Título gerado em Contas a Receber.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao faturar");
    } finally { setFaturando(false); }
  };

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

      // Recalcula totais da OS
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

  const handleAdicionarPeca = async () => {
    if (!novaPeca.nome_peca || novaPeca.valor_unitario <= 0) {
      toast.error("Preencha nome e valor da peça.");
      return;
    }
    setSalvandoPeca(true);
    try {
      const subtotal = novaPeca.valor_unitario * novaPeca.quantidade;
      const { error } = await supabase.from("os_pecas").insert({
        os_id: id,
        nome_peca: novaPeca.nome_peca,
        quantidade: novaPeca.quantidade,
        valor_unitario: novaPeca.valor_unitario,
        subtotal,
      } as never);
      if (error) throw new Error(error.message);

      // Recalcula totais
      const novoTotalPecas = os.total_pecas + subtotal;
      await supabase.from("ordens_servico").update({
        total_pecas: novoTotalPecas,
        total_geral: os.total_mao_obra + novoTotalPecas - os.desconto,
      } as never).eq("id", id);

      toast.success("Peça adicionada!");
      setModalPeca(false);
      setNovaPeca({ nome_peca: "", quantidade: 1, valor_unitario: 0 });
      qc.invalidateQueries({ queryKey: ["ordem", id] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao adicionar peça");
    } finally { setSalvandoPeca(false); }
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

  const handleRemoverPeca = async (pecaId: string, subtotal: number) => {
    const { error } = await supabase.from("os_pecas").delete().eq("id", pecaId);
    if (error) { toast.error("Erro ao remover peça"); return; }
    const novoTotalPecas = Math.max(0, os.total_pecas - subtotal);
    await supabase.from("ordens_servico").update({
      total_pecas: novoTotalPecas,
      total_geral: os.total_mao_obra + novoTotalPecas - os.desconto,
    } as never).eq("id", id);
    toast.success("Peça removida.");
    qc.invalidateQueries({ queryKey: ["ordem", id] });
  };

  const selecionarDoCalatogo = (s: { id: string; nome: string; tempo_padrao: number; fator_diesel_leve: number }) => {
    const fator = os.veiculos?.is_diesel_leve ? s.fator_diesel_leve : 1;
    const valor = s.tempo_padrao * 80 * fator;
    setNovoServico({ servico_id: s.id, nome_servico: s.nome, tempo_estimado: s.tempo_padrao * fator, valor_unitario: valor, quantidade: 1 });
    setServicoOpen(false);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title={os.numero}
        breadcrumbs={[{ label: "OS", to: "/os" }, { label: os.numero }]}
        action={
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => navigate({ to: "/os" })}>
              <ArrowLeft className="mr-2 size-4" /> Voltar
            </Button>
            {/* Botões de transição de status */}
            {proximosBotoes.map((btn) => (
              <Button
                key={btn.status}
                variant={btn.status === "cancelada" ? "destructive" : btn.status === "faturada" ? "default" : "outline"}
                className={btn.status === "faturada" ? "bg-emerald-600 hover:bg-emerald-700" : ""}
                onClick={() => handleMudarStatus(btn.status)}
                disabled={atualizarStatus.isPending || faturando}
              >
                {btn.status === "faturada" && <DollarSign className="mr-2 size-4" />}
                {faturando && btn.status === "faturada" ? "Faturando..." : btn.label}
              </Button>
            ))}
          </div>
        }
      />

      {/* Cards de info */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Status", value: <Badge className={`${STATUS_COLOR[os.status]} text-white`}>{STATUS_LABEL[os.status]}</Badge> },
          { label: "Cliente", value: os.clientes?.nome ?? "—" },
          { label: "Veículo", value: os.veiculos ? `${os.veiculos.placa} · ${os.veiculos.marca} ${os.veiculos.modelo}` : "—" },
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
            const temOutroAtivo = !!(servicoAtivoId && servicoAtivoId !== s.id);
            const podRemover = podeEditar && s.status === "pendente";
            return (
              <div key={s.id} className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1">
                  <p className="font-medium text-sm">{s.nome_servico}</p>
                  <p className="text-xs text-muted-foreground">
                    Est: {s.tempo_estimado}h · {s.valor_unitario.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} × {s.quantidade}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <TimerButton servico={s} osId={id} temOutroAtivo={temOutroAtivo} onIniciar={() => setServicoAtivoId(s.id)} />
                  {podRemover && (
                    <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive size-7" onClick={() => handleRemoverServico(s.id, s.subtotal)}>
                      <Trash2 className="size-3" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Peças */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="size-4" /> Peças ({pecas.length})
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
              <span>{p.nome_peca} × {p.quantidade}</span>
              <div className="flex items-center gap-2">
                <span className="font-medium">{p.subtotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
                {podeEditar && (
                  <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive size-7" onClick={() => handleRemoverPeca(p.id, p.subtotal)}>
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
          OS {STATUS_LABEL[os.status].toLowerCase()} — não é possível adicionar itens. Para incluir serviços adicionais, utilize o recurso de Complemento de OS.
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
                          <CommandItem key={s.id} value={s.nome} onSelect={() => selecionarDoCalatogo(s)}>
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
              <span className="text-sm text-muted-foreground">Subtotal: {(novoServico.valor_unitario * novoServico.quantidade).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setModalServico(false)}>Cancelar</Button>
                <Button onClick={handleAdicionarServico} disabled={salvandoServico}>{salvandoServico ? "Salvando..." : "Adicionar"}</Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Adicionar Peça */}
      <Dialog open={modalPeca} onOpenChange={setModalPeca}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Adicionar Peça</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nome da peça *</Label>
              <Input value={novaPeca.nome_peca} onChange={(e) => setNovaPeca((p) => ({ ...p, nome_peca: e.target.value }))} placeholder="Ex: Filtro de óleo Bosch" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Quantidade</Label>
                <Input type="number" min={1} value={novaPeca.quantidade} onChange={(e) => setNovaPeca((p) => ({ ...p, quantidade: Number(e.target.value) }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Valor unitário</Label>
                <Input type="number" min={0} step={0.01} value={novaPeca.valor_unitario} onChange={(e) => setNovaPeca((p) => ({ ...p, valor_unitario: Number(e.target.value) }))} />
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Subtotal: {(novaPeca.valor_unitario * novaPeca.quantidade).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setModalPeca(false)}>Cancelar</Button>
                <Button onClick={handleAdicionarPeca} disabled={salvandoPeca}>{salvandoPeca ? "Salvando..." : "Adicionar"}</Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
