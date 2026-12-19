import { useMemo, useState } from "react";
import { fetchAll } from "@/lib/fetchAll";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { maskDocumento, maskPlaca, maskTelefone, onlyDigits } from "@/lib/masks";
import { CATEGORIAS_VEICULO, COMBUSTIVEIS, categoriaVeiculoLabel, detectDieselLeve, isPlacaValida, titleCase } from "@/lib/placa";
import { VeiculoBadge } from "@/components/shared/VeiculoBadge";
import { supabase } from "@/lib/supabase";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { KitSugerido } from "@/components/os/KitSugerido";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { PecaSeletor } from "@/components/pecas/PecaSeletor";
import { proximoNumero } from "@/hooks/useOrcamentos";
import type { CatalogoServico, Cliente, Peca, Veiculo } from "@/types/database";

interface Linha {
  key: string;
  tipo: "servico" | "peca";
  servico_id: string | null;
  nome_servico: string;
  tempo_estimado: number;
  valor_unitario: number;
  quantidade: number;
  fator_aplicado: number;
  // Peças: vínculo com o estoque (baixa ao virar OS) ou código de peça não cadastrada
  peca_id?: string | null;
  codigo_peca?: string | null;
}

const novaLinhaKey = () => Math.random().toString(36).slice(2);

// FEAT-ORC-001: estado dos cadastros rápidos
const CLIENTE_VAZIO = { nome: "", telefone: "", cpf_cnpj: "", tipo: "fisica" as "fisica" | "juridica" };
const VEICULO_VAZIO = { placa: "", marca: "", modelo: "", combustivel: "", categoria: "" };

/** FEAT-ORC-OS-001: orçamento feito a partir de uma OS aberta (diagnóstico) — cliente e veículo vêm da OS */
export interface OrigemOSOrcamento {
  id: string;
  numero: string;
  cliente_id: string;
  veiculo_id: string;
  observacoes: string | null;
}

export function OrcamentoForm({ origemOS = null }: { origemOS?: OrigemOSOrcamento | null } = {}) {
  const navigate = useNavigate();
  const { config, valorHoraBase } = useConfigOficina();

  const [clienteId, setClienteId] = useState<string | null>(origemOS?.cliente_id ?? null);
  const [veiculoId, setVeiculoId] = useState<string | null>(origemOS?.veiculo_id ?? null);
  const [observacoes, setObservacoes] = useState(origemOS?.observacoes ? `Relato do cliente: ${origemOS.observacoes}` : "");
  const [validade, setValidade] = useState("");
  const [desconto, setDesconto] = useState(0);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [saving, setSaving] = useState(false);
  const [openCliente, setOpenCliente] = useState(false);
  const [openVeiculo, setOpenVeiculo] = useState(false);
  const [openServico, setOpenServico] = useState(false);
  const [openPeca, setOpenPeca] = useState(false);
  const queryClient = useQueryClient();
  const [novoCliente, setNovoCliente] = useState<typeof CLIENTE_VAZIO | null>(null);
  const [novoVeiculo, setNovoVeiculo] = useState<typeof VEICULO_VAZIO | null>(null);
  const [salvandoRapido, setSalvandoRapido] = useState(false);

  // FEAT-ORC-001: cadastro rápido de cliente; seleciona o novo cliente ao salvar
  const salvarClienteRapido = async () => {
    if (!novoCliente) return;
    if (!novoCliente.nome.trim()) { toast.error("Informe o nome do cliente."); return; }
    if (onlyDigits(novoCliente.telefone).length < 10) { toast.error("Informe um telefone com DDD."); return; }
    const obrigatorio = (config as { cpf_cnpj_obrigatorio?: boolean } | null)?.cpf_cnpj_obrigatorio;
    if (obrigatorio && !novoCliente.cpf_cnpj.trim()) { toast.error("CPF/CNPJ é obrigatório."); return; }
    setSalvandoRapido(true);
    try {
      const { data, error } = await supabase
        .from("clientes")
        .insert({
          nome: novoCliente.nome.trim(),
          telefone: novoCliente.telefone,
          tipo_pessoa: novoCliente.tipo,
          cpf_cnpj: novoCliente.cpf_cnpj.trim() || null,
          ativo: true,
        } as never)
        .select("id")
        .single();
      if (error) {
        if (error.code === "23505" || error.message.includes("clientes_cpf_cnpj")) {
          throw new Error("CPF/CNPJ já cadastrado para outro cliente.");
        }
        throw new Error(error.message);
      }
      const id = (data as { id: string }).id;
      await queryClient.invalidateQueries({ queryKey: ["clientes", "select"] });
      setClienteId(id);
      setVeiculoId(null);
      setNovoCliente(null);
      toast.success("Cliente cadastrado e selecionado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao cadastrar cliente.");
    } finally {
      setSalvandoRapido(false);
    }
  };

  // FEAT-ORC-001: cadastro rápido de veículo vinculado ao cliente selecionado
  const salvarVeiculoRapido = async () => {
    if (!novoVeiculo || !clienteId) return;
    const placa = maskPlaca(novoVeiculo.placa);
    if (!isPlacaValida(placa)) { toast.error("Informe uma placa válida."); return; }
    if (!novoVeiculo.marca.trim() || !novoVeiculo.modelo.trim()) { toast.error("Informe marca e modelo."); return; }
    if (!novoVeiculo.combustivel || !novoVeiculo.categoria) { toast.error("Selecione combustível e categoria."); return; }
    setSalvandoRapido(true);
    try {
      const { data, error } = await supabase
        .from("veiculos")
        .insert({
          placa,
          marca: novoVeiculo.marca.trim(),
          modelo: novoVeiculo.modelo.trim(),
          combustivel: novoVeiculo.combustivel,
          categoria: novoVeiculo.categoria,
          is_diesel_leve: detectDieselLeve(novoVeiculo.combustivel, novoVeiculo.modelo),
          cliente_id: clienteId,
          ativo: true,
        } as never)
        .select("id")
        .single();
      if (error) {
        if (error.code === "23505" || error.message.includes("veiculos_placa_key")) {
          throw new Error(`Placa ${placa} já cadastrada.`);
        }
        throw new Error(error.message);
      }
      const id = (data as { id: string }).id;
      await queryClient.invalidateQueries({ queryKey: ["veiculos", "select", clienteId] });
      setVeiculoId(id);
      setNovoVeiculo(null);
      toast.success("Veículo cadastrado e selecionado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao cadastrar veículo.");
    } finally {
      setSalvandoRapido(false);
    }
  };

  const clientes = useQuery({
    queryKey: ["clientes", "select"],
    queryFn: async () => {
      const data = await fetchAll((de, ate) =>
        supabase.from("clientes").select("id,nome,cpf_cnpj").eq("ativo", true).order("nome").order("id").range(de, ate),
      );
      return data as Pick<Cliente, "id" | "nome" | "cpf_cnpj">[];
    },
  });

  const veiculos = useQuery({
    queryKey: ["veiculos", "select", clienteId],
    queryFn: async () => {
      const data = await fetchAll((de, ate) => {
        let query = supabase
          .from("veiculos")
          .select("id,placa,marca,modelo,is_diesel_leve,cliente_id")
          .eq("ativo", true)
          .order("placa")
          .order("id");
        if (clienteId) query = query.eq("cliente_id", clienteId);
        return query.range(de, ate);
      });
      return data as Pick<
        Veiculo,
        "id" | "placa" | "marca" | "modelo" | "is_diesel_leve" | "cliente_id"
      >[];
    },
  });

  const servicos = useQuery({
    queryKey: ["catalogo_servicos", "select"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("catalogo_servicos")
        .select("id,nome,tempo_padrao,fator_diesel_leve,categoria,valor_venda")
        .eq("ativo", true)
        .order("nome");
      if (error) throw new Error(error.message);
      return (data ?? []) as Pick<
        CatalogoServico,
        "id" | "nome" | "tempo_padrao" | "fator_diesel_leve" | "categoria" | "valor_venda"
      >[];
    },
  });

  const veiculo = (veiculos.data ?? []).find((item) => item.id === veiculoId) ?? null;
  const isDiesel = Boolean(veiculo?.is_diesel_leve);

  const adicionarServico = (servico: {
    id: string;
    nome: string;
    tempo_padrao: number;
    fator_diesel_leve: number;
    valor_venda?: number | null;
  }) => {
    const fator = isDiesel ? (servico.fator_diesel_leve || config?.fator_diesel_leve || 1) : 1;
    // FEAT-CATALOGO-001: valor_venda do catálogo tem prioridade sobre o calculado
    const valorCalculado = servico.tempo_padrao * valorHoraBase * fator;
    const valor = servico.valor_venda != null && servico.valor_venda > 0 ? servico.valor_venda : valorCalculado;
    setLinhas((prev) => [
      ...prev,
      {
        key: novaLinhaKey(),
        tipo: "servico",
        servico_id: servico.id,
        nome_servico: servico.nome,
        tempo_estimado: servico.tempo_padrao,
        valor_unitario: Number(valor.toFixed(2)),
        quantidade: 1,
        fator_aplicado: fator,
      },
    ]);
  };

  const adicionarPeca = (peca: { id: string; nome: string; codigo: string | null; valor_venda: number }) => {
    setLinhas((prev) => [
      ...prev,
      {
        key: novaLinhaKey(),
        tipo: "peca",
        servico_id: null,
        nome_servico: peca.nome,
        tempo_estimado: 0,
        valor_unitario: peca.valor_venda,
        quantidade: 1,
        fator_aplicado: 1,
        peca_id: peca.id, // dá baixa no estoque quando o orçamento virar OS
        codigo_peca: peca.codigo,
      },
    ]);
  };

  // Peça que não está no estoque: na conversão em OS vira avulsa ou pode ser cadastrada
  const adicionarPecaAvulsa = () => {
    setLinhas((prev) => [
      ...prev,
      {
        key: novaLinhaKey(),
        tipo: "peca",
        servico_id: null,
        nome_servico: "",
        tempo_estimado: 0,
        valor_unitario: 0,
        quantidade: 1,
        fator_aplicado: 1,
        peca_id: null,
        codigo_peca: "",
      },
    ]);
  };

  const atualizarLinha = (key: string, patch: Partial<Linha>) =>
    setLinhas((prev) => prev.map((linha) => (linha.key === key ? { ...linha, ...patch } : linha)));

  const totais = useMemo(() => {
    const mao = linhas
      .filter((l) => l.tipo === "servico")
      .reduce((acc, l) => acc + l.valor_unitario * l.quantidade, 0);
    const pecasTotal = linhas
      .filter((l) => l.tipo === "peca")
      .reduce((acc, l) => acc + l.valor_unitario * l.quantidade, 0);
    const tempo = linhas.reduce((acc, l) => acc + l.tempo_estimado * l.quantidade, 0);
    const geral = Math.max(0, mao + pecasTotal - desconto);
    return { mao, pecas: pecasTotal, tempo, geral };
  }, [linhas, desconto]);

  const salvar = async (status: "rascunho" | "enviado") => {
    if (!clienteId) { toast.error("Selecione o cliente."); return; }
    if (!veiculoId) { toast.error("Selecione o veículo."); return; }
    if (linhas.length === 0) { toast.error("Adicione ao menos um serviço ou peça."); return; }
    if (linhas.some((l) => !l.nome_servico.trim())) { toast.error("Preencha a descrição de todos os itens."); return; }

    setSaving(true);
    try {
      const numero = await proximoNumero("orcamentos", "OR");
      const { data, error } = await supabase
        .from("orcamentos")
        .insert({
          numero,
          cliente_id: clienteId,
          veiculo_id: veiculoId,
          status,
          total_mao_obra: totais.mao,
          total_pecas: totais.pecas,
          desconto,
          total_geral: totais.geral,
          tempo_total_estimado: totais.tempo,
          observacoes: observacoes || null,
          data_validade: validade || null,
          os_id: origemOS?.id ?? null,
        } as never)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      const orcamentoId = (data as { id: string }).id;

      const itens = linhas.map((linha, index) => ({
        orcamento_id: orcamentoId,
        tipo: linha.tipo,
        servico_id: linha.servico_id,
        nome_servico: linha.nome_servico,
        tempo_estimado: linha.tempo_estimado,
        valor_unitario: linha.valor_unitario,
        quantidade: linha.quantidade,
        subtotal: Number((linha.valor_unitario * linha.quantidade).toFixed(2)),
        fator_aplicado: linha.fator_aplicado,
        peca_id: linha.tipo === "peca" ? (linha.peca_id ?? null) : null,
        codigo_peca: linha.tipo === "peca" ? (linha.codigo_peca?.trim() || null) : null,
        ordem: index,
      }));
      const { error: errItens } = await supabase
        .from("orcamento_itens")
        .insert(itens as never);
      if (errItens) throw new Error(errItens.message);

      toast.success(`Orçamento ${numero} criado.`);
      await navigate({ to: "/orcamentos/$id", params: { id: orcamentoId } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar orçamento.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cliente e veículo{origemOS && <span className="ml-2 text-sm font-normal text-muted-foreground">da {origemOS.numero} (não muda)</span>}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Cliente</Label>
              <Button type="button" size="sm" variant="ghost" className="h-7 px-2" disabled={!!origemOS} onClick={() => setNovoCliente({ ...CLIENTE_VAZIO })}>
                <Plus className="mr-1 size-4" /> Novo cliente
              </Button>
            </div>
            <Popover open={openCliente} onOpenChange={setOpenCliente}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between font-normal" disabled={!!origemOS}>
                  {(clientes.data ?? []).find((c) => c.id === clienteId)?.nome ?? "Selecione o cliente"}
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command>
                  <CommandInput placeholder="Buscar por nome ou CPF..." />
                  <CommandList>
                    <CommandEmpty>Nenhum cliente encontrado.</CommandEmpty>
                    <CommandGroup>
                      {(clientes.data ?? []).map((cliente) => (
                        <CommandItem
                          key={cliente.id}
                          value={`${cliente.nome} ${cliente.cpf_cnpj ?? ""}`}
                          onSelect={() => {
                            setClienteId(cliente.id);
                            setVeiculoId(null);
                            setOpenCliente(false);
                          }}
                        >
                          <Check className={cn("mr-2 size-4", clienteId === cliente.id ? "opacity-100" : "opacity-0")} />
                          {cliente.nome}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Veículo</Label>
              <Button type="button" size="sm" variant="ghost" className="h-7 px-2" disabled={!clienteId || !!origemOS}
                title={clienteId ? undefined : "Selecione o cliente primeiro"}
                onClick={() => setNovoVeiculo({ ...VEICULO_VAZIO })}>
                <Plus className="mr-1 size-4" /> Novo veículo
              </Button>
            </div>
            <Popover open={openVeiculo} onOpenChange={setOpenVeiculo}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between font-normal" disabled={!!origemOS}>
                  {veiculo ? [veiculo.placa, veiculo.modelo].filter(Boolean).join(" · ") : "Selecione o veículo"}
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command>
                  <CommandInput placeholder="Buscar por placa ou modelo..." />
                  <CommandList>
                    <CommandEmpty>Nenhum veículo encontrado.</CommandEmpty>
                    <CommandGroup>
                      {(veiculos.data ?? []).map((item) => (
                        <CommandItem
                          key={item.id}
                          value={`${item.placa} ${item.marca ?? ""} ${item.modelo ?? ""}`}
                          onSelect={() => {
                            setVeiculoId(item.id);
                            setOpenVeiculo(false);
                          }}
                        >
                          <Check className={cn("mr-2 size-4", veiculoId === item.id ? "opacity-100" : "opacity-0")} />
                          <span className="mr-2">{item.placa}</span>
                          <span className="text-xs text-muted-foreground">
                            {[item.marca, item.modelo].filter(Boolean).join(" ")}
                          </span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            {veiculo && <VeiculoBadge tipo={veiculo.is_diesel_leve ? "diesel_leve" : "linha_leve"} />}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Itens</CardTitle>
          <div className="flex gap-2">
            <Popover open={openServico} onOpenChange={setOpenServico}>
              <PopoverTrigger asChild>
                <Button size="sm" variant="outline">
                  <Plus className="mr-1 size-4" /> Serviço
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-0" align="end">
                <Command>
                  <CommandInput placeholder="Buscar serviço..." />
                  <CommandList>
                    <CommandEmpty>Nenhum serviço encontrado.</CommandEmpty>
                    <CommandGroup>
                      {(servicos.data ?? []).map((servico) => (
                        <CommandItem
                          key={servico.id}
                          value={`${servico.nome} ${servico.categoria ?? ""}`}
                          onSelect={() => {
                            adicionarServico(servico);
                            setOpenServico(false);
                          }}
                        >
                          <div>
                            <p className="text-sm">{servico.nome}</p>
                            <p className="text-xs text-muted-foreground">{servico.tempo_padrao}h padrão</p>
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            <Popover open={openPeca} onOpenChange={setOpenPeca}>
              <PopoverTrigger asChild>
                <Button size="sm" variant="outline">
                  <Plus className="mr-1 size-4" /> Peça
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[min(92vw,26rem)] p-0" align="end">
                {/* FEAT-BUSCA-001: busca no banco com a regra da planilha */}
                <PecaSeletor
                  onAvulsa={() => { adicionarPecaAvulsa(); setOpenPeca(false); }}
                  onSelecionar={(peca) => {
                    adicionarPeca({ id: peca.id, nome: peca.nome, codigo: peca.codigo, valor_venda: peca.valor_venda ?? 0 });
                    setOpenPeca(false);
                  }}
                />
              </PopoverContent>
            </Popover>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {linhas.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum item adicionado ainda.
            </p>
          )}
          {linhas.map((linha) => (
            <div
              key={linha.key}
              className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[1fr_90px_130px_120px_40px] sm:items-end"
            >
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">
                  {linha.tipo === "servico" ? "Serviço" : linha.peca_id ? `Peça do estoque${linha.codigo_peca ? ` · ${linha.codigo_peca}` : ""}` : "Peça não cadastrada"}
                </Label>
                <Input
                  value={linha.nome_servico}
                  placeholder={linha.tipo === "peca" && !linha.peca_id ? "Descrição da peça" : undefined}
                  onChange={(e) => atualizarLinha(linha.key, { nome_servico: e.target.value })}
                />
                {linha.tipo === "peca" && !linha.peca_id && (
                  <Input
                    className="h-8 text-xs"
                    placeholder="Código (opcional — se existir no estoque, dá baixa na OS)"
                    value={linha.codigo_peca ?? ""}
                    onChange={(e) => atualizarLinha(linha.key, { codigo_peca: e.target.value })}
                  />
                )}
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Qtd</Label>
                <Input
                  type="number"
                  min={1}
                  value={linha.quantidade}
                  onChange={(e) => atualizarLinha(linha.key, { quantidade: Number(e.target.value) || 1 })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Valor unitário</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={linha.valor_unitario}
                  onChange={(e) => atualizarLinha(linha.key, { valor_unitario: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="text-sm sm:pb-2">
                <span className="text-muted-foreground sm:hidden">Subtotal: </span>
                {formatCurrency(linha.valor_unitario * linha.quantidade)}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setLinhas((prev) => prev.filter((item) => item.key !== linha.key))}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* FEAT-OS-KIT-001: peças que costumam acompanhar os serviços (histórico do veículo / modelo) */}
      <KitSugerido
        servicos={linhas.filter((l) => l.tipo === "servico").map((l) => ({ servico_id: l.servico_id, nome: l.nome_servico }))}
        veiculoId={veiculoId}
        pecasJaIncluidas={linhas.filter((l) => l.peca_id).map((l) => l.peca_id!)}
        onAdicionar={(itens) => {
          setLinhas((prev) => [...prev, ...itens.map((p) => ({
            key: novaLinhaKey(), tipo: "peca" as const, servico_id: null, nome_servico: p.nome, tempo_estimado: 0,
            valor_unitario: p.valor_venda, quantidade: p.quantidade, fator_aplicado: 1, peca_id: p.peca_id, codigo_peca: p.codigo,
          }))]);
          toast.success(`${itens.length} peça(s) incluída(s) no orçamento.`);
        }}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Totais</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="desconto">Desconto (R$)</Label>
            <Input
              id="desconto"
              type="number"
              step="0.01"
              value={desconto}
              onChange={(e) => setDesconto(Number(e.target.value) || 0)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="validade">Validade</Label>
            <Input
              id="validade"
              type="date"
              value={validade}
              onChange={(e) => setValidade(e.target.value)}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="obs">Observações</Label>
            <Textarea
              id="obs"
              rows={3}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
            />
          </div>
          <div className="space-y-1 text-sm sm:col-span-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Mão de obra</span>
              <span>{formatCurrency(totais.mao)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Peças</span>
              <span>{formatCurrency(totais.pecas)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Desconto</span>
              <span>-{formatCurrency(desconto)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
              <span>Total</span>
              <span>{formatCurrency(totais.geral)}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Tempo estimado: {totais.tempo.toFixed(2)}h
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button disabled={saving} onClick={() => void salvar("enviado")}>
          {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
          Salvar e enviar
        </Button>
        <Button variant="outline" disabled={saving} onClick={() => void salvar("rascunho")}>
          Salvar rascunho
        </Button>
        <Button variant="ghost" type="button" onClick={() => navigate({ to: "/orcamentos" })}>
          Cancelar
        </Button>
      </div>

      {/* FEAT-ORC-001: cadastro rápido de cliente */}
      <Dialog open={Boolean(novoCliente)} onOpenChange={(open) => !open && setNovoCliente(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Novo cliente</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input value={novoCliente?.nome ?? ""} onChange={(e) => setNovoCliente((p) => p && { ...p, nome: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Telefone *</Label>
              <Input inputMode="tel" placeholder="(11) 99999-9999" value={novoCliente?.telefone ?? ""}
                onChange={(e) => setNovoCliente((p) => p && { ...p, telefone: maskTelefone(e.target.value) })} />
            </div>
            <div className="grid grid-cols-[8rem_1fr] gap-2">
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select value={novoCliente?.tipo ?? "fisica"}
                  onValueChange={(v) => setNovoCliente((p) => p && { ...p, tipo: v as "fisica" | "juridica", cpf_cnpj: "" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fisica">Física</SelectItem>
                    <SelectItem value="juridica">Jurídica</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{novoCliente?.tipo === "juridica" ? "CNPJ" : "CPF"}</Label>
                <Input inputMode="numeric" value={novoCliente?.cpf_cnpj ?? ""}
                  onChange={(e) => setNovoCliente((p) => p && { ...p, cpf_cnpj: maskDocumento(e.target.value, p.tipo) })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNovoCliente(null)}>Cancelar</Button>
            <Button onClick={() => void salvarClienteRapido()} disabled={salvandoRapido}>
              {salvandoRapido && <Loader2 className="mr-2 size-4 animate-spin" />} Salvar e selecionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* FEAT-ORC-001: cadastro rápido de veículo */}
      <Dialog open={Boolean(novoVeiculo)} onOpenChange={(open) => !open && setNovoVeiculo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Novo veículo</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">
            Vinculado a: {(clientes.data ?? []).find((c) => c.id === clienteId)?.nome ?? "—"}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label>Placa *</Label>
              <Input placeholder="ABC1D23" value={novoVeiculo?.placa ?? ""}
                onChange={(e) => setNovoVeiculo((p) => p && { ...p, placa: maskPlaca(e.target.value) })} />
            </div>
            <div className="space-y-2">
              <Label>Marca *</Label>
              <Input value={novoVeiculo?.marca ?? ""} onChange={(e) => setNovoVeiculo((p) => p && { ...p, marca: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Modelo *</Label>
              <Input value={novoVeiculo?.modelo ?? ""} onChange={(e) => setNovoVeiculo((p) => p && { ...p, modelo: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Combustível *</Label>
              <Select value={novoVeiculo?.combustivel ?? ""} onValueChange={(v) => setNovoVeiculo((p) => p && { ...p, combustivel: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {COMBUSTIVEIS.map((item) => <SelectItem key={item} value={item}>{titleCase(item)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Categoria *</Label>
              <Select value={novoVeiculo?.categoria ?? ""} onValueChange={(v) => setNovoVeiculo((p) => p && { ...p, categoria: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {CATEGORIAS_VEICULO.map((item) => <SelectItem key={item} value={item}>{categoriaVeiculoLabel(item)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {novoVeiculo && detectDieselLeve(novoVeiculo.combustivel, novoVeiculo.modelo) && (
              <div className="sm:col-span-2"><VeiculoBadge tipo="diesel_leve" /></div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNovoVeiculo(null)}>Cancelar</Button>
            <Button onClick={() => void salvarVeiculoRapido()} disabled={salvandoRapido}>
              {salvandoRapido && <Loader2 className="mr-2 size-4 animate-spin" />} Salvar e selecionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
