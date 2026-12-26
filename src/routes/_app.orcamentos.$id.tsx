import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { logoOficina } from "@/lib/logoOficina";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, Check, Loader2, Package, Plus, Printer, Trash2, Wrench, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { VeiculoBadge } from "@/components/shared/VeiculoBadge";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { converterEmOS, itemEntraNaOS, lancarAprovadosNaOS, useOrcamento } from "@/hooks/useOrcamentos";
import type { DecisaoPeca, OrcamentoItemRow, OrcamentoRow } from "@/hooks/useOrcamentos";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ConfigOficina } from "@/types/database";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { PecaSeletor } from "@/components/pecas/PecaSeletor";
import { KitSugerido } from "@/components/os/KitSugerido";
import { DocumentoImpresso } from "@/components/impressao/DocumentoImpresso";
import { EnviarDocumento } from "@/components/impressao/EnviarDocumento";
import { LinkAprovacao } from "@/components/orcamentos/LinkAprovacao";
import { lerImpressaoConfig } from "@/lib/impressao";
import { supabase } from "@/lib/supabase";
import { formatCurrency, formatDate } from "@/lib/format";

// FEAT-ORC-002: status em que o orçamento não pode mais ser editado
const STATUS_BLOQUEADOS = ["aprovado", "convertido"];

// FEAT-ORC-002: recalcula os totais a partir dos itens gravados (mesma regra do OrcamentoForm)
async function recalcularTotaisOrcamento(orcamentoId: string, desconto: number) {
  const { data, error } = await supabase
    .from("orcamento_itens")
    .select("tipo,valor_unitario,quantidade,tempo_estimado")
    .eq("orcamento_id", orcamentoId);
  if (error) throw new Error(error.message);
  const itens = (data ?? []) as unknown as Array<{ tipo: string | null; valor_unitario: number; quantidade: number; tempo_estimado: number }>;
  const soma = (tipo: string) => itens
    .filter((i) => (i.tipo ?? "servico") === tipo)
    .reduce((acc, i) => acc + Number(i.valor_unitario) * Number(i.quantidade ?? 1), 0);
  const mao = Number(soma("servico").toFixed(2));
  const pecas = Number(soma("peca").toFixed(2));
  const tempo = itens.reduce((acc, i) => acc + Number(i.tempo_estimado ?? 0) * Number(i.quantidade ?? 1), 0);
  const { error: errUpd } = await supabase
    .from("orcamentos")
    .update({
      total_mao_obra: mao,
      total_pecas: pecas,
      total_geral: Number(Math.max(0, mao + pecas - desconto).toFixed(2)),
      tempo_total_estimado: Number(tempo.toFixed(2)),
    } as never)
    .eq("id", orcamentoId);
  if (errUpd) throw new Error(errUpd.message);
}

export const Route = createFileRoute("/_app/orcamentos/$id")({
  head: () => ({
    meta: [
      { title: "Orçamento | OficinaCalc Pro" },
      { name: "description", content: "Visualização detalhada do orçamento." },
      { property: "og:title", content: "Orçamento | OficinaCalc Pro" },
      { property: "og:description", content: "Visualização detalhada do orçamento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OrcamentoDetalhe,
});

function OrcamentoDetalhe() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useOrcamento(id);
  const [acao, setAcao] = useState<string | null>(null);
  const [openServico, setOpenServico] = useState(false);
  const [openPeca, setOpenPeca] = useState(false);
  const [confirmarConversao, setConfirmarConversao] = useState(false);
  // Decisão de cada peça na conversão (chave = id do item do orçamento)
  const [decisoes, setDecisoes] = useState<Record<string, DecisaoPeca>>({});
  const [pecaAvulsa, setPecaAvulsa] = useState<{ nome: string; codigo: string; quantidade: number; valor: number } | null>(null);

  // Peças do estoque ligadas ao orçamento (por vínculo ou pelo mesmo código), lidas ao abrir a conversão
  // FEAT-ORC-OS-001: só entram as peças aprovadas (orçamento da OS) ou não recusadas (orçamento avulso)
  const daOS = Boolean(data?.orcamento.os_id);
  // regra da oficina: lançar na OS só aprovados, ou todos os não recusados (padrão)
  const { config: configOrc } = useConfigOficina();
  const somenteAprovados = Boolean(configOrc?.orcamento_somente_aprovados);
  const itensPeca = (data?.itens ?? []).filter((i) => i.tipo === "peca" && itemEntraNaOS(i, daOS, somenteAprovados));
  const osOrigem = useQuery({
    queryKey: ["orcamento-os-origem", data?.orcamento.os_id],
    enabled: daOS,
    queryFn: async () => {
      const { data: r } = await supabase.from("ordens_servico").select("id,numero,status").eq("id", data!.orcamento.os_id!).maybeSingle();
      return r as unknown as { id: string; numero: string; status: string } | null;
    },
  });
  const estoqueConversao = useQuery({
    queryKey: ["orcamento-conversao-estoque", id, itensPeca.map((i) => `${i.id}:${i.peca_id ?? ""}:${i.codigo_peca ?? ""}`).join("|")],
    enabled: confirmarConversao && itensPeca.length > 0,
    queryFn: async () => {
      const ids = itensPeca.map((i) => i.peca_id).filter((v): v is string => Boolean(v));
      const codigos = itensPeca.map((i) => i.codigo_peca?.trim()).filter((v): v is string => Boolean(v));
      // itens antigos (sem vínculo nem código) são procurados pelo nome exato
      const nomes = itensPeca.filter((i) => !i.peca_id && !i.codigo_peca?.trim()).map((i) => i.nome_servico.trim()).filter(Boolean);
      const q = (v: string) => `"${v.replace(/["\\%_*]/g, "")}"`; // valor entre aspas no filtro .or() do PostgREST
      const filtros = [
        ids.length ? `id.in.(${ids.join(",")})` : "",
        ...codigos.map((c) => `codigo.ilike.${q(c)}`),
        ...nomes.map((n) => `nome.ilike.${q(n)}`),
      ].filter(Boolean);
      if (!filtros.length) return [];
      const { data: rows, error: err } = await supabase
        .from("pecas")
        .select("id,codigo,nome,quantidade_estoque,ativo")
        .or(filtros.join(","));
      if (err) throw new Error(err.message);
      return (rows ?? []) as unknown as Array<{ id: string; codigo: string; nome: string; quantidade_estoque: number; ativo: boolean }>;
    },
  });

  // Ao carregar o estoque, define a decisão padrão: estoque quando há vínculo/código igual, senão avulsa
  const estoquePorItem = (item: OrcamentoItemRow) => {
    const lista = estoqueConversao.data ?? [];
    const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
    if (item.peca_id) return lista.find((p) => p.id === item.peca_id);
    if (item.codigo_peca?.trim()) return lista.find((p) => p.ativo && igual(p.codigo, item.codigo_peca!));
    const pelosNomes = lista.filter((p) => p.ativo && igual(p.nome, item.nome_servico));
    return pelosNomes.length === 1 ? pelosNomes[0] : undefined; // só se o nome for inequívoco
  };
  const achadaPeloNome = (item: OrcamentoItemRow) => !item.peca_id && !item.codigo_peca?.trim() && Boolean(estoquePorItem(item));
  const { config, valorHoraBase } = useConfigOficina();
  const editavel = Boolean(data) && !STATUS_BLOQUEADOS.includes(data?.orcamento.status ?? "");

  // FEAT-ORC-002: catálogos só são carregados quando o orçamento pode ser editado
  const catalogoServicos = useQuery({
    queryKey: ["catalogo_servicos", "select-orc-edit"],
    enabled: editavel,
    queryFn: async () => {
      const { data: rows, error: err } = await supabase
        .from("catalogo_servicos")
        .select("id,nome,tempo_padrao,fator_diesel_leve,valor_venda,categoria")
        .eq("ativo", true)
        .order("nome");
      if (err) throw new Error(err.message);
      return (rows ?? []) as unknown as Array<{ id: string; nome: string; tempo_padrao: number; fator_diesel_leve: number; valor_venda: number | null; categoria: string | null }>;
    },
  });

  if (isLoading) return <LoadingSkeleton cards={3} />;
  if (error || !data) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : "Orçamento não encontrado."}
      </p>
    );
  }

  const { orcamento, itens } = data;

  const mudarStatus = async (status: string) => {
    setAcao(status);
    try {
      const { error: errUpd } = await supabase
        .from("orcamentos")
        .update({ status } as never)
        .eq("id", id);
      if (errUpd) throw new Error(errUpd.message);
      await queryClient.invalidateQueries({ queryKey: ["orcamento", id] });
      await queryClient.invalidateQueries({ queryKey: ["orcamentos"] });
      toast.success("Status atualizado.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar status.");
    } finally {
      setAcao(null);
    }
  };

  // FEAT-ORC-002: adiciona um item e recalcula os totais
  const adicionarItem = async (item: { tipo: "servico" | "peca"; servico_id: string | null; nome: string; tempo: number; valor: number; fator: number; quantidade?: number; peca_id?: string | null; codigo_peca?: string | null }) => {
    setAcao("item");
    try {
      const proximaOrdem = itens.reduce((max, i) => Math.max(max, i.ordem ?? 0), -1) + 1;
      const { error: errIns } = await supabase.from("orcamento_itens").insert({
        orcamento_id: id,
        tipo: item.tipo,
        servico_id: item.servico_id,
        nome_servico: item.nome,
        tempo_estimado: item.tempo,
        valor_unitario: Number(item.valor.toFixed(2)),
        quantidade: item.quantidade ?? 1,
        subtotal: Number((item.valor * (item.quantidade ?? 1)).toFixed(2)),
        fator_aplicado: item.fator,
        peca_id: item.peca_id ?? null,
        codigo_peca: item.codigo_peca ?? null,
        ordem: proximaOrdem,
      } as never);
      if (errIns) throw new Error(errIns.message);
      await recalcularTotaisOrcamento(id, Number(orcamento.desconto ?? 0));
      await queryClient.invalidateQueries({ queryKey: ["orcamento", id] });
      await queryClient.invalidateQueries({ queryKey: ["orcamentos"] });
      toast.success("Item adicionado.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao adicionar item.");
    } finally {
      setAcao(null);
    }
  };

  const adicionarServico = (s: { id: string; nome: string; tempo_padrao: number; fator_diesel_leve: number; valor_venda: number | null }) => {
    const isDiesel = Boolean(orcamento.veiculos?.is_diesel_leve);
    const fator = isDiesel ? (s.fator_diesel_leve || config?.fator_diesel_leve || 1) : 1;
    // valor_venda do catálogo tem prioridade (FEAT-CATALOGO-001)
    const valor = s.valor_venda != null && s.valor_venda > 0 ? s.valor_venda : s.tempo_padrao * valorHoraBase * fator;
    setOpenServico(false);
    void adicionarItem({ tipo: "servico", servico_id: s.id, nome: s.nome, tempo: s.tempo_padrao, valor, fator });
  };

  const adicionarPeca = (p: { id: string; nome: string; codigo: string | null; valor_venda: number }) => {
    setOpenPeca(false);
    // vínculo com o estoque: dá baixa quando o orçamento virar OS
    void adicionarItem({ tipo: "peca", servico_id: null, nome: p.nome, tempo: 0, valor: Number(p.valor_venda ?? 0), fator: 1, peca_id: p.id, codigo_peca: p.codigo });
  };

  // FEAT-ORC-002: remove a linha do orçamento (linha de rascunho, sem coluna ativo) e recalcula
  const removerItem = async (itemId: string) => {
    setAcao(`remover-${itemId}`);
    try {
      const { error: errDel } = await supabase.from("orcamento_itens").delete().eq("id", itemId).eq("orcamento_id", id);
      if (errDel) throw new Error(errDel.message);
      await recalcularTotaisOrcamento(id, Number(orcamento.desconto ?? 0));
      await queryClient.invalidateQueries({ queryKey: ["orcamento", id] });
      await queryClient.invalidateQueries({ queryKey: ["orcamentos"] });
      toast.success("Item removido.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao remover item.");
    } finally {
      setAcao(null);
    }
  };

  // FEAT-ORC-OS-001: decisão do cliente por item
  const podeDecidir = !STATUS_BLOQUEADOS.includes(orcamento.status);
  const decidir = async (ids: string[], decisao: "aprovado" | "recusado" | "pendente") => {
    if (!ids.length) return;
    setAcao(`decidir-${ids.length === 1 ? ids[0] : "todos"}`);
    try {
      const { error: errD } = await supabase.from("orcamento_itens")
        .update({ decisao, decidido_em: decisao === "pendente" ? null : new Date().toISOString() } as never)
        .in("id", ids).eq("orcamento_id", id);
      if (errD) throw new Error(errD.message);
      await queryClient.invalidateQueries({ queryKey: ["orcamento", id] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao registrar a decisão.");
    } finally {
      setAcao(null);
    }
  };
  const pendentes = itens.filter((i) => !i.decisao || i.decisao === "pendente");
  const aprovados = itens.filter((i) => i.decisao === "aprovado");
  const recusados = itens.filter((i) => i.decisao === "recusado");
  const soma = (l: OrcamentoItemRow[]) => l.reduce((t, i) => t + Number(i.subtotal ?? 0), 0);
  const houveDecisao = aprovados.length + recusados.length > 0;
  const vaoParaOS = itens.filter((i) => itemEntraNaOS(i, daOS, somenteAprovados));

  const lancarNaOS = async () => {
    const pecas: Record<string, DecisaoPeca> = {};
    for (const item of itensPeca) pecas[item.id] = decisaoDe(item);
    setConfirmarConversao(false);
    setAcao("converter");
    try {
      const osId = await lancarAprovadosNaOS(id, pecas);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orcamento", id] }),
        queryClient.invalidateQueries({ queryKey: ["orcamentos"] }),
        queryClient.invalidateQueries({ queryKey: ["ordem", osId] }),
        queryClient.invalidateQueries({ queryKey: ["patio"] }),
      ]);
      toast.success(`${vaoParaOS.length} item(ns) lançado(s) na ${osOrigem.data?.numero ?? "OS"}.`);
      await navigate({ to: "/os/$id", params: { id: osId } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao lançar na OS.");
    } finally {
      setAcao(null);
    }
  };

  // FEAT-OS-001: pergunta se a execução já começa ao converter
  const abrirConversao = () => {
    setDecisoes({});
    setConfirmarConversao(true);
  };

  // decisão efetiva de cada peça: a escolhida pelo usuário ou o padrão (estoque se achou, senão avulsa)
  const decisaoDe = (item: OrcamentoItemRow): DecisaoPeca => {
    const escolhida = decisoes[item.id];
    if (escolhida) return escolhida;
    const p = estoquePorItem(item);
    return p ? { acao: "estoque", peca_id: p.id } : { acao: "avulsa" };
  };
  const semSaldo = (item: OrcamentoItemRow) => {
    const d = decisaoDe(item);
    if (d.acao !== "estoque") return false;
    const p = estoquePorItem(item);
    return !p || !p.ativo || p.quantidade_estoque < Number(item.quantidade ?? 1);
  };
  const faltaCodigo = (item: OrcamentoItemRow) => {
    const d = decisaoDe(item);
    return d.acao === "cadastrar" && !d.codigo.trim();
  };
  const conversaoBloqueada = itensPeca.some((i) => semSaldo(i) || faltaCodigo(i)) || estoqueConversao.isLoading;

  const converter = async (iniciarExecucao: boolean) => {
    const pecas: Record<string, DecisaoPeca> = {};
    for (const item of itensPeca) pecas[item.id] = decisaoDe(item);
    setConfirmarConversao(false);
    setAcao("converter");
    try {
      const osId = await converterEmOS(id, { iniciarExecucao, pecas });
      await queryClient.invalidateQueries({ queryKey: ["orcamento", id] });
      await queryClient.invalidateQueries({ queryKey: ["orcamentos"] });
      toast.success(iniciarExecucao ? "OS criada e execução iniciada." : "Ordem de serviço criada.");
      await navigate({ to: "/os/$id", params: { id: osId } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao converter em OS.");
    } finally {
      setAcao(null);
    }
  };

  return (
    <>
    {/* FEAT-ORC-003: layout exclusivo de impressão/PDF */}
    {/* FEAT-IMP-003: modelo personalizado (Configurações > Impressão) se "aplicar ao orçamento" estiver ligado */}
    {lerImpressaoConfig(config?.impressao_config).aplicar_orcamento ? (
      <div className="hidden bg-white print:block" data-testid="impressao-orcamento-personalizada">
        <DocumentoImpresso cfg={lerImpressaoConfig(config?.impressao_config)} d={{
          tipo: "orcamento", numero: orcamento.numero, emissao: orcamento.created_at, validade: orcamento.data_validade ?? null,
          observacoes: orcamento.observacoes,
          oficina: { nome: config?.nome_oficina ?? "Oficina", cnpj: config?.cnpj ?? null, endereco: config?.endereco ?? null, telefone: config?.telefone ?? null, email: config?.email ?? null, logo: logoOficina(config as never) },
          cliente: orcamento.clientes ? { nome: orcamento.clientes.nome, documento: orcamento.clientes.cpf_cnpj, telefone: orcamento.clientes.telefone } : null,
          veiculo: orcamento.veiculos ? { placa: orcamento.veiculos.placa, marca: orcamento.veiculos.marca, modelo: orcamento.veiculos.modelo, diesel: orcamento.veiculos.is_diesel_leve } : null,
          servicos: itens.filter((i) => i.tipo !== "peca").map((i) => ({ descricao: i.nome_servico, quantidade: Number(i.quantidade ?? 1), unitario: Number(i.valor_unitario ?? 0), subtotal: Number(i.subtotal ?? 0), tempo: i.tempo_estimado })),
          pecas: itens.filter((i) => i.tipo === "peca").map((i) => ({ descricao: i.nome_servico, codigo: i.codigo_peca, quantidade: Number(i.quantidade ?? 1), unitario: Number(i.valor_unitario ?? 0), subtotal: Number(i.subtotal ?? 0) })),
          totais: { mao_obra: Number(orcamento.total_mao_obra ?? 0), pecas: Number(orcamento.total_pecas ?? 0), desconto: Number(orcamento.desconto ?? 0), total: Number(orcamento.total_geral ?? 0) },
        }} />
      </div>
    ) : (
      <ImpressaoOrcamento orcamento={orcamento} itens={itens} oficina={config} />
    )}
    <div className="space-y-6 print:hidden">
      <PageHeader
        title={`Orçamento ${orcamento.numero}`}
        description={`Criado em ${formatDate(orcamento.created_at)}${osOrigem.data ? ` · feito a partir da ${osOrigem.data.numero}` : ""}`}
        breadcrumbs={[{ label: "Orçamentos", to: "/orcamentos" }, { label: orcamento.numero }]}
        action={<StatusBadge status={orcamento.status} />}
      />

      <div className="flex flex-wrap gap-2">
        {/* FEAT-ENVIO-DOC-001: envia o orçamento formatado (PDF/imagem), não mais em texto */}
        <EnviarDocumento
          alvo={() => document.querySelector<HTMLElement>('[data-testid="impressao-orcamento-personalizada"], [data-testid="impressao-orcamento-simples"]')}
          titulo={`Orçamento ${orcamento.numero}`}
          telefone={orcamento.clientes?.telefone}
          clienteNome={orcamento.clientes?.nome}
          oficinaNome={config?.nome_oficina}
          margemMm={lerImpressaoConfig(config?.impressao_config).aplicar_orcamento ? 0 : 12}
        />
        {/* FEAT-ORC-OS-001 4b: o cliente aprova/recusa cada item pelo link, no celular */}
        {!STATUS_BLOQUEADOS.includes(orcamento.status) && itens.length > 0 && (
          <LinkAprovacao orcamentoId={orcamento.id} numero={orcamento.numero} clienteNome={orcamento.clientes?.nome} telefone={orcamento.clientes?.telefone} />
        )}
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="mr-1 size-4" /> Imprimir
        </Button>
        {osOrigem.data && (
          <Button asChild variant="outline" size="sm"><Link to="/os/$id" params={{ id: osOrigem.data.id }}>Ver {osOrigem.data.numero}</Link></Button>
        )}
        {!STATUS_BLOQUEADOS.includes(orcamento.status) && (
          <Button size="sm" disabled={acao !== null || (itens.length > 0 && vaoParaOS.length === 0)}
            onClick={abrirConversao} data-testid="btn-converter"
            title={daOS && somenteAprovados && aprovados.length === 0 ? "A oficina lança somente itens aprovados: marque o que o cliente aprovou" : undefined}>
            {acao === "converter" ? (
              <Loader2 className="mr-1 size-4 animate-spin" />
            ) : (
              <ArrowRightLeft className="mr-1 size-4" />
            )}
            {daOS ? `Lançar ${somenteAprovados ? "aprovados " : ""}na ${osOrigem.data?.numero ?? "OS"}` : "Converter em OS"}
          </Button>
        )}
        {orcamento.status === "rascunho" && (
          <Button variant="outline" size="sm" disabled={acao !== null} onClick={() => void mudarStatus("enviado")}>
            Marcar como enviado
          </Button>
        )}
        {orcamento.status !== "reprovado" && !STATUS_BLOQUEADOS.includes(orcamento.status) && (
          <Button
            variant="outline"
            size="sm"
            disabled={acao !== null}
            onClick={() => void mudarStatus("reprovado")}
          >
            Recusar
          </Button>
        )}
      </div>

      <Dialog open={confirmarConversao} onOpenChange={setConfirmarConversao}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{daOS ? `Lançar ${vaoParaOS.length} item(ns) na ${osOrigem.data?.numero ?? "OS"}` : "Converter em OS"}</DialogTitle>
            <DialogDescription>
              Peças do estoque têm baixa automática. Peças não cadastradas entram como avulsas, ou você pode cadastrá-las agora.
            </DialogDescription>
          </DialogHeader>

          {itensPeca.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Peças ({itensPeca.length})</p>
              {estoqueConversao.isLoading && <Loader2 className="size-4 animate-spin" />}
              {itensPeca.map((item) => {
                const d = decisaoDe(item);
                const p = estoquePorItem(item);
                const qtd = Number(item.quantidade ?? 1);
                return (
                  <div key={item.id} className="space-y-2 rounded-lg border border-border p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{item.nome_servico} <span className="text-muted-foreground">× {qtd}</span></span>
                      {p ? (
                        <span className={semSaldo(item) ? "text-destructive" : "text-leve"}>
                          {semSaldo(item)
                            ? `Estoque insuficiente (${p.codigo}: saldo ${p.quantidade_estoque})`
                            : `Baixa no estoque: ${p.codigo} · saldo ${p.quantidade_estoque} → ${p.quantidade_estoque - qtd}`}
                          {achadaPeloNome(item) ? " (encontrada pelo nome)" : ""}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Não cadastrada no estoque</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {p && (
                        <Button type="button" size="sm" variant={d.acao === "estoque" ? "default" : "outline"}
                          onClick={() => setDecisoes((prev) => ({ ...prev, [item.id]: { acao: "estoque", peca_id: p.id } }))}>
                          Baixar do estoque
                        </Button>
                      )}
                      <Button type="button" size="sm" variant={d.acao === "avulsa" ? "default" : "outline"}
                        onClick={() => setDecisoes((prev) => ({ ...prev, [item.id]: { acao: "avulsa" } }))}>
                        Avulsa (sem cadastro)
                      </Button>
                      {!p && (
                        <Button type="button" size="sm" variant={d.acao === "cadastrar" ? "default" : "outline"}
                          onClick={() => setDecisoes((prev) => ({ ...prev, [item.id]: { acao: "cadastrar", codigo: item.codigo_peca ?? "", valor_custo: 0 } }))}>
                          Cadastrar no estoque
                        </Button>
                      )}
                    </div>
                    {d.acao === "cadastrar" && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Código *</Label>
                          <Input value={d.codigo} onChange={(e) => setDecisoes((prev) => ({ ...prev, [item.id]: { ...d, codigo: e.target.value } }))} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Custo unitário (opcional)</Label>
                          <Input type="number" min={0} step="0.01" value={d.valor_custo ?? 0} onFocus={(e) => e.target.select()}
                            onChange={(e) => setDecisoes((prev) => ({ ...prev, [item.id]: { ...d, valor_custo: Number(e.target.value) || 0 } }))} />
                        </div>
                        <p className="text-xs text-muted-foreground sm:col-span-2">
                          Entra no estoque com {qtd} un. e sai nesta OS (saldo final 0). Preço de venda: {formatCurrency(item.valor_unitario ?? 0)}.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {daOS ? (
            <>
              <p className="text-sm text-muted-foreground">
                {somenteAprovados
                  ? `Entram só os itens aprovados (${formatCurrency(soma(aprovados))}). `
                  : `Entram ${vaoParaOS.length} item(ns) (${formatCurrency(soma(vaoParaOS))})${pendentes.length ? `; os ${pendentes.length} pendente(s) ficam aprovados agora` : ""}. `}
                {recusados.length > 0 && `Os ${recusados.length} recusado(s) ficam fora, registrados como oportunidade de retorno. `}
                Se a OS estiver “Aguardando aprovação”, ela volta para “Aberta”.
              </p>
              <DialogFooter className="gap-2">
                <Button disabled={conversaoBloqueada} onClick={() => void lancarNaOS()} data-testid="btn-lancar-os">Lançar na OS</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              {recusados.length > 0 && <p className="text-sm text-muted-foreground">Os {recusados.length} item(ns) recusado(s) ficam fora da OS.</p>}
              <p className="text-sm text-muted-foreground">
                Iniciar a execução agora? A OS fica "Em execução" e o timer do primeiro serviço começa a contar.
              </p>
              <DialogFooter className="gap-2">
                <Button variant="outline" disabled={conversaoBloqueada} onClick={() => void converter(false)}>Só converter</Button>
                <Button disabled={conversaoBloqueada} onClick={() => void converter(true)}>Converter e iniciar</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Peça não cadastrada adicionada na edição do orçamento */}
      <Dialog open={Boolean(pecaAvulsa)} onOpenChange={(open) => !open && setPecaAvulsa(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Peça não cadastrada</DialogTitle></DialogHeader>
          {pecaAvulsa && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label>Descrição *</Label>
                <Input value={pecaAvulsa.nome} onChange={(e) => setPecaAvulsa((p) => p && { ...p, nome: e.target.value })} />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Código (opcional)</Label>
                <Input placeholder="Se existir no estoque, dá baixa na OS" value={pecaAvulsa.codigo} onChange={(e) => setPecaAvulsa((p) => p && { ...p, codigo: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Quantidade</Label>
                <Input type="number" min={1} value={pecaAvulsa.quantidade} onFocus={(e) => e.target.select()}
                  onChange={(e) => setPecaAvulsa((p) => p && { ...p, quantidade: Math.max(1, Number(e.target.value) || 1) })} />
              </div>
              <div className="space-y-1">
                <Label>Valor unitário</Label>
                <Input type="number" min={0} step="0.01" value={pecaAvulsa.valor} onFocus={(e) => e.target.select()}
                  onChange={(e) => setPecaAvulsa((p) => p && { ...p, valor: Number(e.target.value) || 0 })} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPecaAvulsa(null)}>Cancelar</Button>
            <Button onClick={() => {
              if (!pecaAvulsa?.nome.trim()) { toast.error("Informe a descrição."); return; }
              const p = pecaAvulsa;
              setPecaAvulsa(null);
              void adicionarItem({ tipo: "peca", servico_id: null, nome: p.nome.trim(), tempo: 0, valor: p.valor, fator: 1,
                quantidade: p.quantidade, peca_id: null, codigo_peca: p.codigo.trim() || null });
            }}>Adicionar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cliente</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-medium">{orcamento.clientes?.nome ?? "—"}</p>
            <p className="text-muted-foreground">{orcamento.clientes?.telefone ?? "Sem telefone"}</p>
            {orcamento.cliente_id && (
              <Link
                to="/clientes/$id"
                params={{ id: orcamento.cliente_id }}
                className="text-primary hover:underline"
              >
                Ver ficha do cliente
              </Link>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Veículo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="font-medium">{orcamento.veiculos?.placa ?? "—"}</p>
            <p className="text-muted-foreground">
              {[orcamento.veiculos?.marca, orcamento.veiculos?.modelo].filter(Boolean).join(" ") || "—"}
            </p>
            {orcamento.veiculos && (
              <VeiculoBadge tipo={orcamento.veiculos.tipo_veiculo} />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Itens</CardTitle>
          {editavel ? (
            <div className="flex gap-2 print:hidden">
              <Popover open={openServico} onOpenChange={setOpenServico}>
                <PopoverTrigger asChild>
                  <Button size="sm" variant="outline" disabled={acao !== null}>
                    <Wrench className="mr-1 size-4" /> <Plus className="size-3" /> Serviço
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-0" align="end">
                  <Command>
                    <CommandInput placeholder="Buscar serviço..." />
                    <CommandList>
                      <CommandEmpty>Nenhum serviço encontrado.</CommandEmpty>
                      <CommandGroup>
                        {(catalogoServicos.data ?? []).map((s) => (
                          <CommandItem key={s.id} value={`${s.nome} ${s.categoria ?? ""}`} onSelect={() => adicionarServico(s)}>
                            <div>
                              <p className="text-sm">{s.nome}</p>
                              <p className="text-xs text-muted-foreground">
                                {s.tempo_padrao}h padrão{s.valor_venda ? ` · ${formatCurrency(s.valor_venda)}` : ""}
                              </p>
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
                  <Button size="sm" variant="outline" disabled={acao !== null}>
                    <Package className="mr-1 size-4" /> <Plus className="size-3" /> Peça
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[min(92vw,26rem)] p-0" align="end">
                  {/* FEAT-BUSCA-001: busca no banco com a regra da planilha */}
                  <PecaSeletor
                    onAvulsa={() => { setOpenPeca(false); setPecaAvulsa({ nome: "", codigo: "", quantidade: 1, valor: 0 }); }}
                    onSelecionar={(p) => adicionarPeca({ id: p.id, nome: p.nome, codigo: p.codigo, valor_venda: p.valor_venda ?? 0 })}
                  />
                </PopoverContent>
              </Popover>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground print:hidden">Orçamento {orcamento.status}: itens bloqueados para edição.</span>
          )}
        </CardHeader>
        <CardContent className="overflow-x-auto p-0 sm:p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Descrição</TableHead>
                <TableHead>Tempo</TableHead>
                <TableHead>Qtd</TableHead>
                <TableHead>Unitário</TableHead>
                <TableHead>Subtotal</TableHead>
                <TableHead className="print:hidden">Cliente</TableHead>
                {editavel && <TableHead className="w-10 print:hidden" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {itens.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={editavel ? 7 : 6} className="py-8 text-center text-sm text-muted-foreground">
                    Nenhum item neste orçamento.
                  </TableCell>
                </TableRow>
              ) : (
                itens.map((item) => (
                  <TableRow key={item.id} data-item={item.nome_servico} data-decisao={item.decisao ?? "pendente"}
                    className={item.decisao === "recusado" ? "text-muted-foreground [&_td:first-child]:line-through" : ""}>
                    <TableCell>
                      {item.nome_servico}
                      {item.tipo === "peca" && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          {item.peca_id ? "· estoque" : item.codigo_peca ? `· cód. ${item.codigo_peca} (não vinculado)` : "· não cadastrada"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{item.tempo_estimado ? `${item.tempo_estimado}h` : "—"}</TableCell>
                    <TableCell>{item.quantidade}</TableCell>
                    <TableCell>{formatCurrency(item.valor_unitario ?? 0)}</TableCell>
                    <TableCell>{formatCurrency(item.subtotal ?? 0)}</TableCell>
                    <TableCell className="print:hidden">
                      {podeDecidir ? (
                        <div className="flex gap-1">
                          <Button size="sm" variant={item.decisao === "aprovado" ? "default" : "outline"} className={`h-7 px-2 ${item.decisao === "aprovado" ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}
                            disabled={acao !== null} onClick={() => void decidir([item.id], item.decisao === "aprovado" ? "pendente" : "aprovado")} aria-label={`Aprovar ${item.nome_servico}`}>
                            <Check className="size-3.5" />
                          </Button>
                          <Button size="sm" variant={item.decisao === "recusado" ? "destructive" : "outline"} className="h-7 px-2"
                            disabled={acao !== null} onClick={() => void decidir([item.id], item.decisao === "recusado" ? "pendente" : "recusado")} aria-label={`Recusar ${item.nome_servico}`}>
                            <X className="size-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs">{item.decisao === "aprovado" ? "aprovado" : item.decisao === "recusado" ? "recusado" : "—"}</span>
                      )}
                    </TableCell>
                    {editavel && (
                      <TableCell className="print:hidden">
                        <Button variant="ghost" size="icon" disabled={acao !== null} onClick={() => void removerItem(item.id)} aria-label="Remover item">
                          {acao === `remover-${item.id}` ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4 text-destructive" />}
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* FEAT-OS-KIT-001: peças que costumam acompanhar os serviços */}
      {editavel && (
        <div className="print:hidden">
          <KitSugerido
            servicos={itens.filter((i) => i.tipo !== "peca").map((i) => ({ servico_id: i.servico_id, nome: i.nome_servico }))}
            veiculoId={orcamento.veiculo_id ?? null}
            pecasJaIncluidas={itens.filter((i) => i.peca_id).map((i) => i.peca_id!)}
            onAdicionar={async (lista) => {
              for (const p of lista) {
                await adicionarItem({ tipo: "peca", servico_id: null, nome: p.nome, tempo: 0, valor: p.valor_venda, fator: 1, quantidade: p.quantidade, peca_id: p.peca_id, codigo_peca: p.codigo });
              }
            }}
          />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resumo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Mão de obra</span>
            <span>{formatCurrency(orcamento.total_mao_obra ?? 0)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Peças</span>
            <span>{formatCurrency(orcamento.total_pecas ?? 0)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Desconto</span>
            <span>-{formatCurrency(orcamento.desconto ?? 0)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
            <span>Total</span>
            <span>{formatCurrency(orcamento.total_geral ?? 0)}</span>
          </div>
          {/* FEAT-ORC-OS-001: resposta do cliente */}
          <div className="mt-2 space-y-1 rounded-lg border border-border p-2 print:hidden" data-testid="resposta-cliente">
            <p className="text-xs font-medium">Resposta do cliente</p>
            {orcamento.aprovacao_respondida_em && (
              <p className="text-[11px] text-info" data-testid="resposta-pelo-link">
                Respondido pelo cliente no link em {new Date(orcamento.aprovacao_respondida_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                {orcamento.aprovacao_nome ? ` por ${orcamento.aprovacao_nome}` : ""}.
                {orcamento.aprovacao_comentario ? ` Recado: "${orcamento.aprovacao_comentario}"` : ""}
              </p>
            )}
            {!orcamento.aprovacao_respondida_em && orcamento.aprovacao_token && (
              <p className="text-[11px] text-muted-foreground" data-testid="aguardando-link">Link enviado: aguardando a resposta do cliente.</p>
            )}
            <div className="flex justify-between text-emerald-600"><span>Aprovado ({aprovados.length})</span><span>{formatCurrency(soma(aprovados))}</span></div>
            <div className="flex justify-between text-destructive"><span>Recusado ({recusados.length})</span><span>{formatCurrency(soma(recusados))}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Pendente ({pendentes.length})</span><span>{formatCurrency(soma(pendentes))}</span></div>
            {podeDecidir && pendentes.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                <Button size="sm" variant="outline" disabled={acao !== null} onClick={() => void decidir(pendentes.map((i) => i.id), "aprovado")}>Aprovar pendentes</Button>
                <Button size="sm" variant="outline" disabled={acao !== null} onClick={() => void decidir(pendentes.map((i) => i.id), "recusado")}>Recusar pendentes</Button>
              </div>
            )}
            {!houveDecisao && (
              <p className="text-[11px] text-muted-foreground">
                Marque ✓ ou ✕ em cada item conforme o cliente responder (opcional).{" "}
                {daOS && somenteAprovados ? "Regra da oficina: só os aprovados entram na OS." : "Os recusados ficam fora; os demais entram na OS."}
              </p>
            )}
          </div>
          {orcamento.data_validade && (
            <p className="pt-2 text-xs text-muted-foreground">
              Válido até {formatDate(orcamento.data_validade)}
            </p>
          )}
          {orcamento.observacoes && (
            <p className="pt-2 text-sm text-muted-foreground">{orcamento.observacoes}</p>
          )}
        </CardContent>
      </Card>
    </div>
    </>
  );
}

// FEAT-ORC-003: folha de impressão do orçamento (só aparece no window.print / salvar como PDF)
function ImpressaoOrcamento({
  orcamento,
  itens,
  oficina,
}: {
  orcamento: OrcamentoRow;
  itens: OrcamentoItemRow[];
  oficina: ConfigOficina | null;
}) {
  const servicos = itens.filter((i) => i.tipo !== "peca");
  const pecas = itens.filter((i) => i.tipo === "peca");
  const contato = [oficina?.telefone, oficina?.email].filter(Boolean).join(" · ");
  const veiculo = [orcamento.veiculos?.marca, orcamento.veiculos?.modelo].filter(Boolean).join(" ");

  const tabela = (titulo: string, linhas: OrcamentoItemRow[]) =>
    linhas.length === 0 ? null : (
      <div className="mb-4 break-inside-avoid">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-600">{titulo}</p>
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="border-b border-neutral-400 text-left">
              <th className="py-1 pr-2 font-semibold">Descrição</th>
              <th className="w-12 py-1 pr-2 text-right font-semibold">Qtd</th>
              <th className="w-24 py-1 pr-2 text-right font-semibold">Unitário</th>
              <th className="w-24 py-1 text-right font-semibold">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((item) => (
              <tr key={item.id} className="border-b border-neutral-200">
                <td className="py-1 pr-2">{item.nome_servico}</td>
                <td className="py-1 pr-2 text-right">{item.quantidade}</td>
                <td className="py-1 pr-2 text-right">{formatCurrency(item.valor_unitario ?? 0)}</td>
                <td className="py-1 text-right">{formatCurrency(item.subtotal ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  return (
    <div className="hidden bg-white font-sans text-black print:block" data-testid="impressao-orcamento-simples">
      <header className="mb-4 flex items-start justify-between gap-4 border-b-2 border-neutral-800 pb-3">
        <div className="flex items-start gap-3">
          {logoOficina(oficina as never) && (
            <img src={logoOficina(oficina as never)!} alt="" className="h-14 w-auto object-contain" />
          )}
          <div className="text-[11px] leading-snug">
            {!logoOficina(oficina as never) && <p className="text-base font-bold">{oficina?.nome_oficina ?? "Oficina"}</p>}
            {oficina?.cnpj && <p>CNPJ: {oficina.cnpj}</p>}
            {oficina?.endereco && <p>{oficina.endereco}</p>}
            {contato && <p>{contato}</p>}
          </div>
        </div>
        <div className="text-right text-[11px] leading-snug">
          <p className="text-lg font-bold">ORÇAMENTO</p>
          <p className="font-semibold">Nº {orcamento.numero}</p>
          <p>Emissão: {formatDate(orcamento.created_at)}</p>
          {orcamento.data_validade && <p>Válido até: {formatDate(orcamento.data_validade)}</p>}
        </div>
      </header>

      <section className="mb-4 grid grid-cols-2 gap-4 text-[12px]">
        <div className="rounded border border-neutral-300 p-2">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-600">Cliente</p>
          <p className="font-semibold">{orcamento.clientes?.nome ?? "—"}</p>
          {orcamento.clientes?.cpf_cnpj && <p>CPF/CNPJ: {orcamento.clientes.cpf_cnpj}</p>}
          {orcamento.clientes?.telefone && <p>Telefone: {orcamento.clientes.telefone}</p>}
        </div>
        <div className="rounded border border-neutral-300 p-2">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-600">Veículo</p>
          <p className="font-semibold">{orcamento.veiculos?.placa ?? "—"}</p>
          {veiculo && <p>{veiculo}</p>}
          {orcamento.veiculos?.is_diesel_leve && <p>Linha diesel leve</p>}
        </div>
      </section>

      {tabela("Serviços (mão de obra)", servicos)}
      {tabela("Peças", pecas)}

      <section className="mb-4 ml-auto w-64 break-inside-avoid text-[12px]">
        <div className="flex justify-between py-0.5"><span>Mão de obra</span><span>{formatCurrency(orcamento.total_mao_obra ?? 0)}</span></div>
        <div className="flex justify-between py-0.5"><span>Peças</span><span>{formatCurrency(orcamento.total_pecas ?? 0)}</span></div>
        {Number(orcamento.desconto ?? 0) > 0 && (
          <div className="flex justify-between py-0.5"><span>Desconto</span><span>-{formatCurrency(orcamento.desconto ?? 0)}</span></div>
        )}
        <div className="mt-1 flex justify-between border-t-2 border-neutral-800 pt-1 text-sm font-bold">
          <span>TOTAL</span><span>{formatCurrency(orcamento.total_geral ?? 0)}</span>
        </div>
      </section>

      {orcamento.observacoes && (
        <section className="mb-4 break-inside-avoid text-[12px]">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-600">Observações</p>
          <p className="whitespace-pre-line">{orcamento.observacoes}</p>
        </section>
      )}

      <section className="mt-10 grid grid-cols-2 gap-10 break-inside-avoid text-center text-[11px]">
        <div className="border-t border-neutral-600 pt-1">Assinatura do cliente (aprovação)</div>
        <div className="border-t border-neutral-600 pt-1">{oficina?.nome_oficina ?? "Responsável"}</div>
      </section>

      {orcamento.data_validade && (
        <p className="mt-6 text-center text-[10px] text-neutral-500">
          Orçamento válido até {formatDate(orcamento.data_validade)}.
        </p>
      )}
    </div>
  );
}
