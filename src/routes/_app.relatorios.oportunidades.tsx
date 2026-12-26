// FEAT-REL-OS-002 — Oportunidades de retorno:
// 1) serviço vencido: veículos cuja última vez do serviço (ex.: troca de óleo) foi há mais de N meses
//    (RPC relatorio_oportunidades_servico, migration 044), com cliente e telefone para contato;
// 2) itens recusados em orçamentos (FEAT-ORC-OS-001).
// O contato hoje abre o WhatsApp do próprio usuário (wa.me); disparo automático fica para o CRM (FEAT-CRM-001).
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Download, MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrency } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { ddiEmpresa, telefoneWhatsapp } from "@/lib/compartilhar";
import { lerMarketingConfig, nomeSaudacao } from "@/lib/marketing";
import { useConfigOficina } from "@/hooks/useConfigOficina";

export const Route = createFileRoute("/_app/relatorios/oportunidades")({
  head: () => ({ meta: [{ title: "Oportunidades de retorno | OficinaCalc Pro" }] }),
  component: OportunidadesPage,
});

interface Vencido {
  veiculo_id: string; placa: string; veiculo: string; cliente_id: string | null; cliente: string | null; telefone: string | null;
  ultima_vez: string; km_ultima: number | null; dias: number; vezes: number; ultima_visita: string | null;
}
interface Recusado {
  id: string; nome_servico: string; subtotal: number | null; decidido_em: string | null;
  orcamentos: { id: string; numero: string; created_at: string; clientes: { nome: string; telefone: string | null } | null; veiculos: { placa: string; modelo: string | null } | null } | null;
}

const data = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString("pt-BR") : "—");
const linkWa = (tel: string | null, texto: string, ddi: string) => {
  const d = telefoneWhatsapp(tel, ddi); // código do país da empresa (Configurações > Oficina)
  return d ? `https://wa.me/${d}?text=${encodeURIComponent(texto)}` : null;
};
function baixarCSV(nome: string, cab: string[], linhas: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [cab.map(esc).join(";"), ...linhas.map((l) => l.map(esc).join(";"))].join("\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a"); a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url);
}

function OportunidadesPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Oportunidades de retorno" description="Clientes para chamar de volta: serviço vencido (ex.: troca de óleo) e itens recusados em orçamentos."
        breadcrumbs={[{ label: "Relatórios" }, { label: "Oportunidades de retorno" }]} />
      <Tabs defaultValue="vencidos">
        <TabsList>
          <TabsTrigger value="vencidos">Serviço vencido</TabsTrigger>
          <TabsTrigger value="recusados">Recusados em orçamentos</TabsTrigger>
        </TabsList>
        <TabsContent value="vencidos"><Vencidos /></TabsContent>
        <TabsContent value="recusados"><Recusados /></TabsContent>
      </Tabs>
    </div>
  );
}

function Vencidos() {
  const servicos = useQuery({
    queryKey: ["catalogo-servicos-oportunidade"],
    queryFn: async () => {
      const { data: r } = await supabase.from("catalogo_servicos").select("id,nome").eq("ativo", true).order("nome").limit(1000);
      return (r ?? []) as unknown as Array<{ id: string; nome: string }>;
    },
  });
  const { config } = useConfigOficina();
  const ddi = ddiEmpresa(config); // código do país da empresa
  const saudacao = lerMarketingConfig(config?.marketing_config).pesquisa.saudacao; // como chamar o cliente (Configurações > Marketing)
  const CHAVE = "oportunidades:servico";
  const [servicoId, setServicoIdState] = useState<string | null>(() => (typeof window !== "undefined" ? window.localStorage.getItem(CHAVE) : null));
  const setServicoId = (v: string | null) => { setServicoIdState(v); try { if (v) window.localStorage.setItem(CHAVE, v); } catch { /* sem armazenamento */ } };
  const [aberto, setAberto] = useState(false);
  const [meses, setMeses] = useState("6");
  const [soComTelefone, setSoComTelefone] = useState(false);
  // sem escolha salva: sugere um serviço com "óleo" no nome (qualquer empresa), senão nenhum
  const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const lista = servicos.data ?? [];
  const padrao = (servicoId && lista.some((s) => s.id === servicoId) ? null : lista.find((s) => semAcento(s.nome).includes("oleo"))) ?? null;
  const id = (servicoId && lista.some((s) => s.id === servicoId) ? servicoId : null) ?? padrao?.id ?? null;
  const nomeServico = (servicos.data ?? []).find((s) => s.id === id)?.nome ?? "Escolha o serviço";

  const q = useQuery({
    queryKey: ["oportunidades-servico", id, meses],
    enabled: !!id,
    queryFn: async () => {
      const { data: r, error } = await supabase.rpc("relatorio_oportunidades_servico", { p_servico_id: id!, p_meses: Number(meses), p_limite: 1000 });
      if (error) throw new Error(error.message);
      return (r ?? []) as unknown as Vencido[];
    },
  });
  const linhas = useMemo(() => (q.data ?? []).filter((v) => !soComTelefone || !!telefoneWhatsapp(v.telefone, ddi)), [q.data, soComTelefone, ddi]);
  const comTel = (q.data ?? []).filter((v) => !!telefoneWhatsapp(v.telefone, ddi)).length;

  return (
    <div className="space-y-3 pt-2">
      <div className="flex flex-wrap items-center gap-3">
        <Popover open={aberto} onOpenChange={setAberto}>
          <PopoverTrigger asChild>
            <Button variant="outline" role="combobox" aria-label="Serviço" className="w-80 justify-between font-normal">
              <span className="truncate">{nomeServico}</span><ChevronsUpDown className="ml-2 size-4 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-0" align="start">
            <Command>
              <CommandInput placeholder="Buscar serviço..." />
              <CommandList>
                <CommandEmpty>Nenhum serviço.</CommandEmpty>
                <CommandGroup>{(servicos.data ?? []).map((s) => (
                  <CommandItem key={s.id} value={s.nome} onSelect={() => { setServicoId(s.id); setAberto(false); }}>
                    <Check className={`mr-2 size-4 ${s.id === id ? "opacity-100" : "opacity-0"}`} />{s.nome}
                  </CommandItem>))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        <Select value={meses} onValueChange={setMeses}>
          <SelectTrigger className="w-56" aria-label="Feito há mais de"><SelectValue /></SelectTrigger>
          <SelectContent>
            {["3", "6", "9", "12", "18", "24"].map((m) => <SelectItem key={m} value={m}>Feito há mais de {m} meses</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={soComTelefone} onChange={(e) => setSoComTelefone(e.target.checked)} /> Só com telefone</label>
        <Button variant="outline" size="sm" disabled={!linhas.length}
          onClick={() => baixarCSV("oportunidades_servico.csv", ["Placa", "Veículo", "Cliente", "Telefone", "Última vez", "KM", "Dias", "Vezes", "Última visita"],
            linhas.map((v) => [v.placa, v.veiculo, v.cliente ?? "", v.telefone ?? "", data(v.ultima_vez), v.km_ultima ?? "", v.dias, v.vezes, data(v.ultima_visita)]))}>
          <Download className="mr-1 size-4" /> CSV
        </Button>
      </div>
      {!id ? (servicos.isLoading ? <LoadingSkeleton /> : <p className="text-sm text-muted-foreground">Escolha o serviço para ver os veículos com ele vencido.</p>) : q.isLoading ? <LoadingSkeleton /> : q.error ? <p className="text-sm text-destructive">{(q.error as Error).message}</p> : (
        <>
          <p className="text-sm text-muted-foreground" data-testid="oport-resumo">
            <strong className="text-foreground">{(q.data ?? []).length}</strong> veículo(s) com “{nomeServico}” feito há mais de {meses} meses e não repetido · {comTel} com telefone.
            {(q.data ?? []).length >= 1000 && " (mostrando os 1.000 mais recentes)"}
          </p>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm" data-testid="oport-tabela">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>{["Placa", "Veículo", "Cliente", "Última vez", "KM", "Há", "Vezes", "Contato"].map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {linhas.map((v) => {
                  const saud = nomeSaudacao(v.cliente, null, saudacao);
                  const wa = linkWa(v.telefone, `Olá${saud ? `, ${saud}` : ""}! O ${v.veiculo || "seu veículo"} (placa ${v.placa}) fez ${nomeServico.toLowerCase()} conosco em ${data(v.ultima_vez)}. Já está na hora de repetir — quer agendar?`, ddi);
                  const voltou = v.ultima_visita && new Date(v.ultima_visita) > new Date(v.ultima_vez);
                  return (
                    <tr key={v.veiculo_id} className="border-b border-border last:border-0">
                      <td className="px-3 py-2 font-mono font-semibold">{v.placa}</td>
                      <td className="px-3 py-2">{v.veiculo || "—"}</td>
                      <td className="px-3 py-2">{v.cliente ?? "—"}<div className="text-xs text-muted-foreground">{v.telefone ?? "sem telefone"}</div></td>
                      <td className="px-3 py-2">{data(v.ultima_vez)}{voltou && <div className="text-xs text-warning-strong">voltou em {data(v.ultima_visita)} sem fazer</div>}</td>
                      <td className="px-3 py-2">{v.km_ultima != null ? v.km_ultima.toLocaleString("pt-BR") : "—"}</td>
                      <td className="px-3 py-2">{Math.round(v.dias / 30)} meses</td>
                      <td className="px-3 py-2">{v.vezes}</td>
                      <td className="px-3 py-2">
                        {wa ? <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><MessageCircle className="size-4" /> WhatsApp</a> : <span className="text-xs text-muted-foreground">—</span>}
                      </td>
                    </tr>
                  );
                })}
                {linhas.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">Nenhum veículo com esse serviço vencido.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">O botão WhatsApp abre a conversa no seu WhatsApp com a mensagem pronta. Envio automático em massa fica para o módulo CRM (no checklist).</p>
        </>
      )}
    </div>
  );
}

function Recusados() {
  const q = useQuery({
    queryKey: ["oportunidades-recusados"],
    queryFn: async () => {
      const { data: r, error } = await supabase.from("orcamento_itens")
        .select("id,nome_servico,subtotal,decidido_em,orcamentos(id,numero,created_at,clientes(nome,telefone),veiculos(placa,modelo))")
        .eq("decisao", "recusado").order("decidido_em", { ascending: false }).limit(1000);
      if (error) throw new Error(error.message);
      return (r ?? []) as unknown as Recusado[];
    },
  });
  const linhas = q.data ?? [];
  const total = linhas.reduce((s, l) => s + Number(l.subtotal ?? 0), 0);
  return (
    <div className="space-y-3 pt-2">
      {q.isLoading ? <LoadingSkeleton /> : q.error ? <p className="text-sm text-destructive">{(q.error as Error).message}</p> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground" data-testid="recusados-resumo">
              <strong className="text-foreground">{linhas.length}</strong> item(ns) recusado(s) · {formatCurrency(total)} em serviços e peças que o cliente não fez.
            </p>
            <Button variant="outline" size="sm" disabled={!linhas.length}
              onClick={() => baixarCSV("recusados_orcamentos.csv", ["Orçamento", "Data", "Cliente", "Telefone", "Placa", "Item", "Valor"],
                linhas.map((l) => [l.orcamentos?.numero ?? "", data(l.decidido_em ?? l.orcamentos?.created_at), l.orcamentos?.clientes?.nome ?? "", l.orcamentos?.clientes?.telefone ?? "", l.orcamentos?.veiculos?.placa ?? "", l.nome_servico, Number(l.subtotal ?? 0).toFixed(2).replace(".", ",")]))}>
              <Download className="mr-1 size-4" /> CSV
            </Button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>{["Orçamento", "Recusado em", "Cliente", "Placa", "Item", "Valor"].map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2">{l.orcamentos ? <Link to="/orcamentos/$id" params={{ id: l.orcamentos.id }} className="hover:underline">{l.orcamentos.numero}</Link> : "—"}</td>
                    <td className="px-3 py-2">{data(l.decidido_em ?? l.orcamentos?.created_at)}</td>
                    <td className="px-3 py-2">{l.orcamentos?.clientes?.nome ?? "—"}<div className="text-xs text-muted-foreground">{l.orcamentos?.clientes?.telefone ?? ""}</div></td>
                    <td className="px-3 py-2 font-mono">{l.orcamentos?.veiculos?.placa ?? "—"}</td>
                    <td className="px-3 py-2">{l.nome_servico}</td>
                    <td className="px-3 py-2">{formatCurrency(Number(l.subtotal ?? 0))}</td>
                  </tr>
                ))}
                {linhas.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">Nenhum item recusado ainda. Eles aparecem aqui quando o cliente recusar itens do orçamento.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
