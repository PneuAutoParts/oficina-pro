import { useState } from "react";
import { fetchAll } from "@/lib/fetchAll";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus, Trash2, Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/PageHeader";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { criarOS } from "@/hooks/useOrdens";
import { supabase } from "@/lib/supabase";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/os/nova")({
  head: () => ({
    meta: [
      { title: "Nova OS | OficinaCalc Pro" },
      { name: "description", content: "Abertura de ordem de serviço com serviços, peças e totais." },
      { property: "og:title", content: "Nova OS | OficinaCalc Pro" },
      { property: "og:description", content: "Abertura de ordem de serviço com serviços, peças e totais." },
    ],
  }),
  component: NovaOSPage,
});

interface ServicoLinha { nome_servico: string; tempo_estimado: number; valor_unitario: number; quantidade: number; subtotal: number; fator_complexidade: number }
interface PecaLinha { nome_peca: string; quantidade: number; valor_unitario: number; subtotal: number }

function NovaOSPage() {
  const navigate = useNavigate();
  const [clienteId, setClienteId] = useState("");
  const [veiculoId, setVeiculoId] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [clienteOpen, setClienteOpen] = useState(false);
  const [veiculoOpen, setVeiculoOpen] = useState(false);
  const [servicos, setServicos] = useState<ServicoLinha[]>([]);
  const [pecas, setPecas] = useState<PecaLinha[]>([]);
  const { valorHoraBase } = useConfigOficina();

  const clientes = useQuery({
    queryKey: ["clientes-select"],
    queryFn: async () => {
      const data = await fetchAll((de, ate) =>
        supabase.from("clientes").select("id,nome,cpf_cnpj").eq("ativo", true).order("nome").order("id").range(de, ate),
      );
      return data as unknown as Array<{ id: string; nome: string; cpf_cnpj: string | null }>;
    },
  });

  const veiculos = useQuery({
    queryKey: ["veiculos-cliente", clienteId],
    enabled: !!clienteId,
    queryFn: async () => {
      const { data } = await supabase.from("veiculos").select("id,placa,marca,modelo,is_diesel_leve").eq("cliente_id", clienteId).eq("ativo", true);
      return (data ?? []) as unknown as Array<{ id: string; placa: string; marca: string | null; modelo: string | null; is_diesel_leve: boolean }>;
    },
  });

  const catalogo = useQuery({
    queryKey: ["catalogo-select"],
    queryFn: async () => {
      const { data } = await supabase.from("catalogo_servicos").select("id,nome,tempo_padrao,fator_diesel_leve,valor_venda").eq("ativo", true).order("nome").limit(500);
      return (data ?? []) as unknown as Array<{ id: string; nome: string; tempo_padrao: number; fator_diesel_leve: number; valor_venda: number | null }>;
    },
  });

  const addServico = (s: { id: string; nome: string; tempo_padrao: number; fator_diesel_leve: number; valor_venda: number | null }) => {
    const veiculo = (veiculos.data ?? []).find((v) => v.id === veiculoId);
    const fator = veiculo?.is_diesel_leve ? s.fator_diesel_leve : 1;
    // FEAT-CATALOGO-001: valor_venda do catálogo tem prioridade; senão tempo × valor hora × fator
    const valor = s.valor_venda != null && s.valor_venda > 0
      ? s.valor_venda
      : Number((s.tempo_padrao * valorHoraBase * fator).toFixed(2));
    setServicos((prev) => [...prev, { nome_servico: s.nome, tempo_estimado: s.tempo_padrao * fator, valor_unitario: valor, quantidade: 1, subtotal: valor, fator_complexidade: fator }]);
  };

  const removeServico = (i: number) => setServicos((prev) => prev.filter((_, idx) => idx !== i));
  const addPeca = () => setPecas((prev) => [...prev, { nome_peca: "", quantidade: 1, valor_unitario: 0, subtotal: 0 }]);
  const removePeca = (i: number) => setPecas((prev) => prev.filter((_, idx) => idx !== i));
  const updatePeca = (i: number, field: keyof PecaLinha, value: string | number) =>
    setPecas((prev) => prev.map((p, idx) => {
      if (idx !== i) return p;
      const updated = { ...p, [field]: value } as PecaLinha;
      updated.subtotal = updated.quantidade * updated.valor_unitario;
      return updated;
    }));

  const totalMO = servicos.reduce((s, i) => s + i.subtotal, 0);
  const totalPecas = pecas.reduce((s, i) => s + i.subtotal, 0);
  const tempoTotal = servicos.reduce((s, i) => s + i.tempo_estimado, 0);

  const handleSalvar = async () => {
    if (!clienteId || !veiculoId) { toast.error("Selecione cliente e veículo."); return; }
    setSalvando(true);
    try {
      const osId = await criarOS({ cliente_id: clienteId, veiculo_id: veiculoId, observacoes, tempo_total_estimado: tempoTotal, servicos, pecas });
      toast.success("OS criada com sucesso!");
      navigate({ to: "/os/$id", params: { id: osId } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar OS");
    } finally {
      setSalvando(false);
    }
  };

  const clienteSelecionado = (clientes.data ?? []).find((c) => c.id === clienteId);
  const veiculoSelecionado = (veiculos.data ?? []).find((v) => v.id === veiculoId);

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title="Nova OS" breadcrumbs={[{ label: "OS", to: "/os" }, { label: "Nova" }]} />
      <Card><CardContent className="pt-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Cliente *</Label>
            <Popover open={clienteOpen} onOpenChange={setClienteOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
                  {clienteSelecionado?.nome ?? "Selecione o cliente"}
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command><CommandInput placeholder="Buscar cliente..." /><CommandList>
                  <CommandEmpty>Nenhum cliente.</CommandEmpty>
                  <CommandGroup>{(clientes.data ?? []).map((c) => (
                    <CommandItem key={c.id} value={`${c.nome} ${c.cpf_cnpj ?? ""}`} onSelect={() => { setClienteId(c.id); setVeiculoId(""); setClienteOpen(false); }}>
                      <Check className={cn("mr-2 size-4", clienteId === c.id ? "opacity-100" : "opacity-0")} />
                      {c.nome}
                    </CommandItem>
                  ))}</CommandGroup>
                </CommandList></Command>
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-2">
            <Label>Veículo *</Label>
            <Popover open={veiculoOpen} onOpenChange={setVeiculoOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between font-normal" disabled={!clienteId}>
                  {veiculoSelecionado ? `${veiculoSelecionado.placa} · ${veiculoSelecionado.modelo}` : "Selecione o veículo"}
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command><CommandInput placeholder="Buscar veículo..." /><CommandList>
                  <CommandEmpty>Nenhum veículo.</CommandEmpty>
                  <CommandGroup>{(veiculos.data ?? []).map((v) => (
                    <CommandItem key={v.id} value={`${v.placa} ${v.modelo ?? ""}`} onSelect={() => { setVeiculoId(v.id); setVeiculoOpen(false); }}>
                      <Check className={cn("mr-2 size-4", veiculoId === v.id ? "opacity-100" : "opacity-0")} />
                      {v.placa} · {v.marca} {v.modelo} {v.is_diesel_leve ? "🚐" : ""}
                    </CommandItem>
                  ))}</CommandGroup>
                </CommandList></Command>
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <div className="space-y-2">
          <Label>Observações</Label>
          <Textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={2} />
        </div>
      </CardContent></Card>

      <Card><CardContent className="pt-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Serviços</h3>
          <Popover><PopoverTrigger asChild>
            <Button size="sm" variant="outline"><Plus className="mr-1 size-3" /> Adicionar</Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0" align="end">
            <Command><CommandInput placeholder="Buscar serviço..." /><CommandList>
              <CommandEmpty>Nenhum serviço.</CommandEmpty>
              <CommandGroup>{(catalogo.data ?? []).map((s) => (
                <CommandItem key={s.id} value={s.nome} onSelect={() => addServico({ id: s.id, nome: s.nome, tempo_padrao: s.tempo_padrao, fator_diesel_leve: s.fator_diesel_leve, valor_venda: s.valor_venda })}>
                  {s.nome} ({s.tempo_padrao}h)
                </CommandItem>
              ))}</CommandGroup>
            </CommandList></Command>
          </PopoverContent></Popover>
        </div>
        {servicos.length === 0 && <p className="text-sm text-muted-foreground">Nenhum serviço adicionado.</p>}
        {servicos.map((s, i) => (
          <div key={i} className="flex items-center justify-between text-sm border rounded-lg p-2">
            <div><p className="font-medium">{s.nome_servico}</p><p className="text-xs text-muted-foreground">{s.tempo_estimado}h</p></div>
            <div className="flex items-center gap-2">
              <span>{s.subtotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
              <Button size="icon" variant="ghost" onClick={() => removeServico(i)}><Trash2 className="size-3" /></Button>
            </div>
          </div>
        ))}
      </CardContent></Card>

      <Card><CardContent className="pt-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Peças</h3>
          <Button size="sm" variant="outline" onClick={addPeca}><Plus className="mr-1 size-3" /> Adicionar</Button>
        </div>
        {pecas.map((p, i) => (
          <div key={i} className="grid grid-cols-4 gap-2 items-end">
            <div className="col-span-2 space-y-1"><Label className="text-xs">Nome</Label><Input value={p.nome_peca} onChange={(e) => updatePeca(i, "nome_peca", e.target.value)} placeholder="Nome da peça" /></div>
            <div className="space-y-1"><Label className="text-xs">Qtd</Label><Input type="number" min={1} value={p.quantidade} onChange={(e) => updatePeca(i, "quantidade", Number(e.target.value))} /></div>
            <div className="flex gap-1 items-end">
              <div className="flex-1 space-y-1"><Label className="text-xs">Valor</Label><Input type="number" min={0} step={0.01} value={p.valor_unitario} onChange={(e) => updatePeca(i, "valor_unitario", Number(e.target.value))} /></div>
              <Button size="icon" variant="ghost" onClick={() => removePeca(i)}><Trash2 className="size-3" /></Button>
            </div>
          </div>
        ))}
      </CardContent></Card>

      <Card><CardContent className="p-4 flex items-center justify-between flex-wrap gap-4">
        <div className="flex gap-6 text-sm">
          <div><p className="text-muted-foreground">Mão de Obra</p><p className="font-semibold">{totalMO.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p></div>
          <div><p className="text-muted-foreground">Peças</p><p className="font-semibold">{totalPecas.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p></div>
          <div><p className="text-muted-foreground">Total</p><p className="font-semibold text-primary">{(totalMO + totalPecas).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p></div>
          <div><p className="text-muted-foreground">Tempo</p><p className="font-semibold">{tempoTotal.toFixed(1)}h</p></div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate({ to: "/os" })}>Cancelar</Button>
          <Button onClick={handleSalvar} disabled={salvando}>{salvando ? "Salvando..." : "Criar OS"}</Button>
        </div>
      </CardContent></Card>
    </div>
  );
}
