// FEAT-OS-ENTRADA-001 — entrada rápida do veículo pela placa (pedido do dono 2026-12-19):
// o carro chega → digita a placa → aparece cliente, veículo e histórico → informa KM e o que o cliente pediu →
// OS aberta (sem itens). Placa nova: nome do cliente (ou escolhe um cadastrado) + telefone, e pronto.
// Serviços, peças e demais dados são preenchidos depois, na própria OS.
// Banco: entrada_buscar_placa / abrir_os_rapida (migration 039) — cliente, veículo e OS numa transação só.
import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Car, History, Loader2, Phone, Search, User, Zap } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { NumericInput } from "@/components/layout/NumericInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { usePlacaCache, type PlacaCacheEntry } from "@/hooks/usePlacaCache";
import { formatCurrency } from "@/lib/format";
import { maskPlaca, maskTelefone } from "@/lib/masks";
import { isPlacaValida } from "@/lib/placa";
import { searchMulti } from "@/lib/search";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/os/entrada")({
  head: () => ({ meta: [{ title: "Entrada rápida | OficinaCalc Pro" }] }),
  component: EntradaRapidaPage,
});

interface ResultadoPlaca {
  placa: string;
  encontrado: boolean;
  veiculo?: { id: string; placa: string; marca: string | null; modelo: string | null; ano: number | null; quilometragem: number | null; is_diesel_leve: boolean | null };
  cliente?: { id: string; nome: string; telefone: string | null; telefone2: string | null; cpf_cnpj: string | null } | null;
  resumo?: { total_os: number; total_gasto: number; primeira_visita: string | null; ultima_visita: string | null; maior_km: number | null };
  historico?: Array<{ id: string; numero: string; data_abertura: string; status: string; km_entrada: number | null; total_geral: number | null; servicos: string | null }>;
  os_aberta?: { id: string; numero: string; status: string; data_abertura: string } | null;
}

const STATUS_LABEL: Record<string, string> = {
  aberta: "Aberta", em_execucao: "Em execução", aguardando_peca: "Aguardando peça", aguardando_aprovacao: "Aguardando aprovação",
  concluida: "Concluída", faturada: "Faturada", cancelada: "Cancelada",
};
const data = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString("pt-BR") : "—");
const km = (v: number | null | undefined) => (v == null ? "—" : `${v.toLocaleString("pt-BR")} km`);
const soDigitos = (v: string) => v.replace(/\D/g, "");

function EntradaRapidaPage() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const podeAbrir = !!role && ["super_admin", "gerencial", "gestor", "atendente"].includes(role);
  const { getCache, setCache } = usePlacaCache();

  const [placa, setPlaca] = useState("");
  const placaOk = isPlacaValida(placa);

  // busca completa quando a placa está completa
  const busca = useQuery({
    queryKey: ["entrada-placa", placa],
    enabled: placaOk,
    queryFn: async () => {
      const { data: r, error } = await supabase.rpc("entrada_buscar_placa", { p_placa: placa });
      if (error) throw new Error(error.message);
      return r as unknown as ResultadoPlaca;
    },
  });
  const res = placaOk ? busca.data : undefined;

  // sugestões enquanto digita (3+ caracteres)
  const sugestoes = useQuery({
    queryKey: ["entrada-sugestoes", placa],
    enabled: placa.length >= 3 && !placaOk,
    queryFn: async () => {
      const { data: r } = await supabase.from("veiculos").select("id,placa,marca,modelo,clientes(nome)")
        .ilike("placa", `%${placa}%`).order("placa").limit(6);
      return (r ?? []) as unknown as Array<{ id: string; placa: string; marca: string | null; modelo: string | null; clientes: { nome: string } | null }>;
    },
  });

  // ---- formulário
  const [kmEntrada, setKmEntrada] = useState("");
  const [reclamacao, setReclamacao] = useState("");
  const [urgente, setUrgente] = useState(false);
  const [previsao, setPrevisao] = useState("");
  const [permitirDuplicada, setPermitirDuplicada] = useState(false);
  const [salvando, setSalvando] = useState(false);
  // placa nova / veículo sem cliente
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [ano, setAno] = useState<number | null>(null);
  const [consultandoApi, setConsultandoApi] = useState(false);
  const [buscaCliente, setBuscaCliente] = useState("");
  const [clienteEscolhido, setClienteEscolhido] = useState<{ id: string; nome: string; telefone: string | null } | null>(null);
  const [telefone, setTelefone] = useState("");

  // troca de placa: limpa o formulário
  const ultimaPlaca = useRef("");
  useEffect(() => {
    if (placa === ultimaPlaca.current) return;
    ultimaPlaca.current = placa;
    setKmEntrada(""); setReclamacao(""); setUrgente(false); setPrevisao(""); setPermitirDuplicada(false);
    setMarca(""); setModelo(""); setAno(null); setBuscaCliente(""); setClienteEscolhido(null); setTelefone("");
  }, [placa]);

  // placa nova: tenta preencher marca/modelo (cache local → API de placa); falha não atrapalha
  useEffect(() => {
    if (!res || res.encontrado) return;
    let cancelado = false;
    const preencher = (d: PlacaCacheEntry) => {
      if (cancelado) return;
      setMarca((m) => m || d.marca || ""); setModelo((m) => m || d.modelo || ""); setAno((a) => a ?? d.ano ?? null);
    };
    const c = getCache(res.placa);
    if (c) { preencher(c); return; }
    setConsultandoApi(true);
    supabase.functions.invoke("consulta-placa", { body: { placa: res.placa } })
      .then(({ data: api, error }) => { if (!error && api) { setCache(res.placa, api as PlacaCacheEntry); preencher(api as PlacaCacheEntry); } })
      .catch(() => undefined)
      .finally(() => { if (!cancelado) setConsultandoApi(false); });
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [res?.placa, res?.encontrado]);

  const precisaCliente = !!res && (!res.encontrado || !res.cliente);
  const clientes = useQuery({
    queryKey: ["entrada-clientes", buscaCliente],
    enabled: precisaCliente && buscaCliente.trim().length >= 3 && !clienteEscolhido,
    queryFn: async () => {
      const termo = buscaCliente.trim();
      const digitos = soDigitos(termo);
      const filtro = digitos.length >= 4
        ? `telefone.ilike.%${digitos.slice(-8)}%,cpf_cnpj.ilike.%${digitos}%`
        : searchMulti(["nome"], termo);
      const { data: r } = await supabase.from("clientes").select("id,nome,telefone,cpf_cnpj").eq("ativo", true).or(filtro).order("nome").limit(6);
      return (r ?? []) as unknown as Array<{ id: string; nome: string; telefone: string | null; cpf_cnpj: string | null }>;
    },
  });

  const ultimoKm = res?.veiculo?.quilometragem ?? res?.resumo?.maior_km ?? null;
  const kmNum = kmEntrada.trim() ? Number(kmEntrada) : null;
  const kmMenor = kmNum != null && ultimoKm != null && ultimoKm > 0 && kmNum < ultimoKm;
  const bloqueadoPorAberta = !!res?.os_aberta && !permitirDuplicada;
  const nomeNovo = !clienteEscolhido ? buscaCliente.trim() : "";
  const faltaCliente = precisaCliente && !clienteEscolhido && nomeNovo.length < 3;

  const abrir = async () => {
    if (!res) return;
    if (faltaCliente) { toast.error("Informe o cliente: escolha um da lista ou digite o nome (mín. 3 letras)."); return; }
    setSalvando(true);
    try {
      const args: Record<string, unknown> = {
        p_placa: res.placa,
        p_cliente_id: clienteEscolhido?.id,
        p_cliente_nome: precisaCliente && !clienteEscolhido ? nomeNovo : undefined,
        p_cliente_telefone: precisaCliente && !clienteEscolhido && soDigitos(telefone) ? telefone.trim() : undefined,
        p_km: kmNum ?? undefined,
        p_reclamacao: reclamacao.trim() || undefined,
        p_prioridade: urgente ? "urgente" : "normal",
        p_data_prevista: previsao ? new Date(previsao).toISOString() : undefined,
        p_marca: !res.encontrado ? marca.trim() || undefined : undefined,
        p_modelo: !res.encontrado ? modelo.trim() || undefined : undefined,
        p_ano: !res.encontrado ? ano ?? undefined : undefined,
        p_permitir_duplicada: permitirDuplicada,
      };
      for (const k of Object.keys(args)) if (args[k] === undefined) delete args[k];
      const { data: r, error } = await supabase.rpc("abrir_os_rapida", args as { p_placa: string });
      if (error) {
        if (error.message.startsWith("OS_ABERTA:")) { toast.error(`Este veículo já tem a ${error.message.slice(10)} em andamento.`); await busca.refetch(); return; }
        throw new Error(error.message);
      }
      const out = r as unknown as { os_id: string; numero: string; cliente_novo: boolean; veiculo_novo: boolean };
      toast.success(`${out.numero} aberta${out.veiculo_novo ? " · veículo cadastrado" : ""}${out.cliente_novo ? " · cliente cadastrado" : ""}. Agora é só incluir serviços e peças.`, {
        // FEAT-OS-CHECKLIST-001: atalho para a vistoria logo na chegada
        action: { label: "Fazer checklist", onClick: () => navigate({ to: "/os/$id/checklist", params: { id: out.os_id } }) },
        duration: 10000,
      });
      navigate({ to: "/os/$id", params: { id: out.os_id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível abrir a OS.");
    } finally {
      setSalvando(false);
    }
  };

  const ultimas = useMemo(() => res?.historico ?? [], [res]);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader
        title="Entrada rápida"
        description="O carro chegou: digite a placa e abra a OS em segundos. Serviços, peças e demais dados você completa depois, na OS."
        breadcrumbs={[{ label: "OS", to: "/os/kanban" }, { label: "Entrada rápida" }]}
      />

      {!podeAbrir && (
        <p className="rounded-lg border border-warning-strong/40 bg-warning-strong/10 p-3 text-sm">Seu perfil pode consultar a placa, mas não abrir OS.</p>
      )}

      {/* ---------------------------------------------------------------- placa */}
      <section className="space-y-2 rounded-xl border border-border bg-card p-4">
        <Label htmlFor="entrada-placa" className="text-sm">Placa do veículo</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input id="entrada-placa" autoFocus autoComplete="off" inputMode="text" placeholder="ABC1D23"
            value={placa} onChange={(e) => setPlaca(maskPlaca(e.target.value))}
            className="h-14 pl-11 font-mono text-2xl uppercase tracking-[0.3em] md:text-3xl" aria-label="Placa" />
          {busca.isFetching && <Loader2 className="absolute right-3 top-1/2 size-5 -translate-y-1/2 animate-spin text-muted-foreground" />}
        </div>
        {placa.length > 0 && placa.length < 7 && (
          <p className="text-xs text-muted-foreground">Mercosul (ABC1D23) ou antiga (ABC1234). Já mostro as placas parecidas:</p>
        )}
        {placa.length === 7 && !placaOk && <p className="text-xs text-destructive">Placa inválida.</p>}
        {!placaOk && (sugestoes.data?.length ?? 0) > 0 && (
          <ul className="divide-y divide-border rounded-lg border border-border" data-testid="sugestoes-placa">
            {sugestoes.data!.map((v) => (
              <li key={v.id}>
                <button type="button" className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted/50" onClick={() => setPlaca(v.placa)}>
                  <span className="font-mono font-semibold tracking-widest">{v.placa}</span>
                  <span className="min-w-0 truncate text-sm text-muted-foreground">{[v.marca, v.modelo].filter(Boolean).join(" ")} · {v.clientes?.nome ?? "sem cliente"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {busca.error && <p className="text-sm text-destructive">{(busca.error as Error).message}</p>}
      </section>

      {res && (
        <>
          {/* ---------------------------------------------------------- veículo e cliente */}
          <section className="space-y-3 rounded-xl border border-border bg-card p-4" data-testid="entrada-veiculo">
            {res.encontrado ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <Car className="size-8 text-muted-foreground" />
                    <div>
                      <p className="font-mono text-lg font-bold tracking-widest">{res.placa}</p>
                      <p className="text-sm text-muted-foreground">{[res.veiculo?.marca, res.veiculo?.modelo, res.veiculo?.ano].filter(Boolean).join(" ") || "modelo não informado"}{res.veiculo?.is_diesel_leve ? " · diesel leve" : ""}</p>
                    </div>
                  </div>
                  <Badge variant="secondary">{res.resumo?.total_os ? `${res.resumo.total_os} visita(s)` : "primeira visita"}</Badge>
                </div>
                {res.cliente ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-muted/40 p-3 text-sm" data-testid="entrada-cliente">
                    <span className="flex items-center gap-1.5 font-medium"><User className="size-4" /> {res.cliente.nome}</span>
                    {res.cliente.telefone && (
                      <a className="flex items-center gap-1.5 text-primary hover:underline" href={`tel:${soDigitos(res.cliente.telefone)}`}><Phone className="size-4" /> {res.cliente.telefone}</a>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-warning">Veículo sem cliente vinculado: informe o cliente abaixo.</p>
                )}
                {!!res.resumo?.total_os && (
                  <p className="text-xs text-muted-foreground">
                    Cliente desde {data(res.resumo.primeira_visita)} · última visita {data(res.resumo.ultima_visita)} ·
                    total {formatCurrency(Number(res.resumo.total_gasto) || 0)} · último km {km(ultimoKm)}
                  </p>
                )}
              </>
            ) : (
              <div className="space-y-3">
                <p className="flex items-center gap-2 font-medium"><Zap className="size-4 text-warning-strong" /> Placa nova: <span className="font-mono tracking-widest">{res.placa}</span></p>
                <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                  <div className="space-y-1"><Label className="text-xs">Marca</Label><Input value={marca} onChange={(e) => setMarca(e.target.value.toUpperCase())} placeholder={consultandoApi ? "consultando…" : "opcional"} /></div>
                  <div className="space-y-1"><Label className="text-xs">Modelo</Label><Input value={modelo} onChange={(e) => setModelo(e.target.value.toUpperCase())} placeholder={consultandoApi ? "consultando…" : "opcional"} /></div>
                  <div className="w-24 space-y-1"><Label className="text-xs">Ano</Label><NumericInput step={1} min={1950} max={2100} value={ano == null ? "" : String(ano)} onChange={(e) => setAno(e.target.value ? Number(e.target.value) : null)} /></div>
                </div>
              </div>
            )}

            {precisaCliente && (
              <div className="space-y-2 rounded-lg border border-dashed border-border p-3" data-testid="entrada-novo-cliente">
                <Label className="text-xs">Cliente: busque pelo nome, telefone ou CPF; se não achar, o nome digitado vira um cliente novo</Label>
                {clienteEscolhido ? (
                  <div className="flex items-center justify-between gap-2 rounded-md bg-muted/40 p-2 text-sm">
                    <span><User className="mr-1 inline size-4" />{clienteEscolhido.nome} {clienteEscolhido.telefone && <span className="text-muted-foreground">· {clienteEscolhido.telefone}</span>}</span>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setClienteEscolhido(null)}>Trocar</Button>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-2 sm:grid-cols-[1.6fr_1fr]">
                      <Input value={buscaCliente} onChange={(e) => setBuscaCliente(e.target.value)} placeholder="Nome do cliente *" aria-label="Nome do cliente" />
                      <Input value={telefone} onChange={(e) => setTelefone(maskTelefone(e.target.value))} placeholder="Telefone / WhatsApp" aria-label="Telefone" inputMode="tel" />
                    </div>
                    {(clientes.data?.length ?? 0) > 0 && (
                      <ul className="divide-y divide-border rounded-md border border-border text-sm" data-testid="clientes-encontrados">
                        <li className="px-3 py-1 text-[11px] text-muted-foreground">Já cadastrados (clique para usar):</li>
                        {clientes.data!.map((c) => (
                          <li key={c.id}>
                            <button type="button" className="w-full px-3 py-1.5 text-left hover:bg-muted/50" onClick={() => setClienteEscolhido(c)}>
                              {c.nome} <span className="text-muted-foreground">{[c.telefone, c.cpf_cnpj].filter(Boolean).join(" · ")}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {nomeNovo.length >= 3 && <p className="text-[11px] text-muted-foreground">Se ninguém da lista for o cliente, será cadastrado “{nomeNovo.toUpperCase()}”.</p>}
                  </>
                )}
              </div>
            )}
          </section>

          {/* ---------------------------------------------------------- OS em andamento */}
          {res.os_aberta && (
            <section className="space-y-2 rounded-xl border border-warning-strong/50 bg-warning-strong/10 p-4" data-testid="entrada-os-aberta">
              <p className="flex items-center gap-2 text-sm font-medium">
                <AlertTriangle className="size-4 text-warning-strong" />
                Este veículo já tem a {res.os_aberta.numero} ({STATUS_LABEL[res.os_aberta.status] ?? res.os_aberta.status}) desde {data(res.os_aberta.data_abertura)}.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button asChild size="sm"><Link to="/os/$id" params={{ id: res.os_aberta.id }}>Ir para a {res.os_aberta.numero}</Link></Button>
                <label className="flex items-center gap-2 text-sm"><Checkbox checked={permitirDuplicada} onCheckedChange={(v) => setPermitirDuplicada(v === true)} /> Abrir outra OS mesmo assim</label>
              </div>
            </section>
          )}

          {/* ---------------------------------------------------------- dados da entrada */}
          <section className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
              <div className="space-y-1">
                <Label className="text-xs" htmlFor="entrada-km">KM de entrada</Label>
                <NumericInput id="entrada-km" step={1} min={0} value={kmEntrada} onChange={(e) => setKmEntrada(e.target.value.replace(/\D/g, ""))}
                  placeholder={ultimoKm ? `último: ${ultimoKm.toLocaleString("pt-BR")}` : "opcional"} />
                {kmMenor && <p className="text-[11px] text-warning">Menor que o último registrado ({km(ultimoKm)}). Confira o painel.</p>}
              </div>
              <div className="space-y-1">
                <Label className="text-xs" htmlFor="entrada-previsao">Previsão de entrega</Label>
                <Input id="entrada-previsao" type="datetime-local" value={previsao} onChange={(e) => setPrevisao(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs" htmlFor="entrada-reclamacao">O que o cliente relatou / pediu</Label>
              <Textarea id="entrada-reclamacao" rows={3} value={reclamacao} onChange={(e) => setReclamacao(e.target.value)}
                placeholder="ex.: barulho na suspensão dianteira; revisão dos 60 mil; trocar óleo" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={urgente} onCheckedChange={(v) => setUrgente(v === true)} /> Urgente</label>
              <Button size="lg" onClick={() => void abrir()} disabled={!podeAbrir || salvando || bloqueadoPorAberta || faltaCliente} data-testid="btn-abrir-os">
                {salvando && <Loader2 className="mr-2 size-4 animate-spin" />}
                {res.encontrado ? "Abrir OS" : "Cadastrar e abrir OS"}
              </Button>
            </div>
          </section>

          {/* ---------------------------------------------------------- histórico */}
          {ultimas.length > 0 && (
            <section className="space-y-2 rounded-xl border border-border bg-card p-4" data-testid="entrada-historico">
              <h2 className="flex items-center gap-2 text-sm font-semibold"><History className="size-4" /> Últimas visitas</h2>
              <ul className="divide-y divide-border text-sm">
                {ultimas.map((h) => (
                  <li key={h.id} className="py-2">
                    <Link to="/os/$id" params={{ id: h.id }} className="block hover:underline">
                      <span className="font-medium">{data(h.data_abertura)}</span>
                      <span className="text-muted-foreground"> · {h.numero} · {km(h.km_entrada)} · {formatCurrency(Number(h.total_geral) || 0)}</span>
                    </Link>
                    {h.servicos && <p className="truncate text-xs text-muted-foreground">{h.servicos}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
