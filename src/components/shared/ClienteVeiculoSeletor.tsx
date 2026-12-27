// FEAT-OS-ORC-CLI-001 — cliente e veículo na Nova OS e no Orçamento, sem sair da tela:
//  - uma busca só: nome, telefone, CPF/CNPJ ou PLACA (achar pela placa já escolhe cliente e veículo);
//  - "Novo cliente" completo (celular, documento validado, CEP com endereço automático) já com o veículo;
//  - aviso de cliente já cadastrado (mesmo celular, com ou sem o 9, ou mesmo CPF/CNPJ) — evita duplicar;
//  - resumo do cliente (visitas, gasto, última visita), OS em aberto e orçamentos pendentes, histórico do veículo.
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Car, Check, History, Loader2, MessageCircle, Plus, Search, UserPlus, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { ddiEmpresa, telefoneWhatsapp } from "@/lib/compartilhar";
import { buscarCep, documentoValido } from "@/lib/documento";
import { BotaoBuscarCnpj, mesclarCnpj } from "@/components/shared/BotaoBuscarCnpj";
import { fetchAll } from "@/lib/fetchAll";
import { formatCurrency } from "@/lib/format";
import { UFS, maskCEP, maskDocumento, maskPlaca, maskTelefone, onlyDigits } from "@/lib/masks";
import { COMBUSTIVEIS, isPlacaValida } from "@/lib/placa";
import { TIPOS_VEICULO, categoriaPeloModelo, nomeTipo, tipoDaCategoria } from "@/lib/tipoVeiculo";
import { supabase } from "@/lib/supabase";

export interface VeiculoSel { id: string; placa: string; marca: string | null; modelo: string | null; ano: number | null; quilometragem: number | null; is_diesel_leve: boolean | null; tipo_veiculo?: string | null; cliente_id: string | null }
interface ClienteSel { id: string; nome: string; cpf_cnpj: string | null; telefone: string | null; telefone2: string | null; tipo_pessoa: string | null }
interface Resumo { visitas: number; total_gasto: number; ultima_visita: string | null;
  os_abertas: Array<{ id: string; numero: string; status: string; veiculo_id: string | null }>;
  orcamentos_pendentes: Array<{ id: string; numero: string; status: string; veiculo_id: string | null; total: number | null }> }
interface Historico { encontrado: boolean; resumo?: { maior_km: number | null }; historico?: Array<{ id: string; numero: string; data_abertura: string; km_entrada: number | null; total_geral: number | null; servicos: string | null }> }
/** o que a tela que usa o seletor precisa saber do veículo escolhido */
export interface InfoVeiculo { veiculo: VeiculoSel | null; ultimoKm: number | null; osAberta: { id: string; numero: string } | null }

const CLIENTE_VAZIO = { nome: "", telefone: "", telefone2: "", tipo: "fisica" as "fisica" | "juridica", cpf_cnpj: "", email: "", cep: "", endereco: "", numero: "", bairro: "", cidade: "", uf: "", observacoes: "" };
const VEICULO_VAZIO = { placa: "", marca: "", modelo: "", ano: "", combustivel: "", categoria: "", km: "" };
type NovoCliente = typeof CLIENTE_VAZIO;
type NovoVeiculo = typeof VEICULO_VAZIO;
const dataBr = (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString("pt-BR") : "—");
const km = (v: number | null | undefined) => (v == null ? "—" : `${v.toLocaleString("pt-BR")} km`);
const pareceDoc = (t: string) => /^\d{11}$|^\d{14}$/.test(onlyDigits(t)) && onlyDigits(t).length === t.replace(/[\s.\-/]/g, "").length;

export function ClienteVeiculoSeletor({ clienteId, veiculoId, onChange, onInfo, travado = false, origem }: {
  clienteId: string | null; veiculoId: string | null;
  onChange: (clienteId: string | null, veiculoId: string | null) => void;
  onInfo?: ((i: InfoVeiculo) => void) | undefined;
  /** cliente e veículo vindos de outro documento (ex.: orçamento feito a partir da OS): não mudam */
  travado?: boolean;
  /** de onde o cadastro foi feito (guardado no cliente) */
  origem: "nova_os" | "orcamento" | "balcao";
}) {
  const qc = useQueryClient();
  const { config } = useConfigOficina();
  const ddi = ddiEmpresa(config);
  const [aberto, setAberto] = useState(false);
  const [termo, setTermo] = useState("");
  const [novoCli, setNovoCli] = useState<NovoCliente | null>(null);
  const [veicJunto, setVeicJunto] = useState<NovoVeiculo>({ ...VEICULO_VAZIO });
  const [novoVeic, setNovoVeic] = useState<NovoVeiculo | null>(null);
  const [salvando, setSalvando] = useState(false);

  const clientes = useQuery({
    queryKey: ["clientes", "busca-rapida"],
    queryFn: async () => (await fetchAll((de, ate) => supabase.from("clientes").select("id,nome,cpf_cnpj,telefone,telefone2,tipo_pessoa").eq("ativo", true).order("nome").order("id").range(de, ate))) as unknown as ClienteSel[],
  });
  const veiculos = useQuery({
    queryKey: ["veiculos", "busca-rapida"],
    queryFn: async () => (await fetchAll((de, ate) => supabase.from("veiculos").select("id,placa,marca,modelo,ano,quilometragem,is_diesel_leve,tipo_veiculo,cliente_id").eq("ativo", true).order("placa").order("id").range(de, ate))) as unknown as VeiculoSel[],
  });
  const cliente = (clientes.data ?? []).find((c) => c.id === clienteId) ?? null;
  const doCliente = useMemo(() => (veiculos.data ?? []).filter((v) => v.cliente_id === clienteId), [veiculos.data, clienteId]);
  const veiculo = (veiculos.data ?? []).find((v) => v.id === veiculoId) ?? null;
  const nomeDono = useMemo(() => new Map((clientes.data ?? []).map((c) => [c.id, c.nome])), [clientes.data]);

  const resumo = useQuery({
    queryKey: ["cliente-resumo", clienteId], enabled: !!clienteId,
    queryFn: async () => { const { data, error } = await supabase.rpc("cliente_resumo", { p_cliente: clienteId! }); if (error) throw new Error(error.message); return data as unknown as Resumo; },
  });
  const hist = useQuery({
    queryKey: ["veiculo-historico", veiculo?.placa], enabled: !!veiculo?.placa,
    queryFn: async () => { const { data, error } = await supabase.rpc("entrada_buscar_placa", { p_placa: veiculo!.placa }); if (error) throw new Error(error.message); return data as unknown as Historico; },
  });
  const osAbertaVeic = (resumo.data?.os_abertas ?? []).find((o) => o.veiculo_id === veiculoId) ?? null;
  const ultimoKm = veiculo?.quilometragem ?? hist.data?.resumo?.maior_km ?? null;
  useEffect(() => { onInfo?.({ veiculo, ultimoKm, osAberta: osAbertaVeic ? { id: osAbertaVeic.id, numero: osAbertaVeic.numero } : null }); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [veiculo?.id, ultimoKm, osAbertaVeic?.id]);

  // um único veículo do cliente: já escolhe
  useEffect(() => { if (clienteId && !veiculoId && doCliente.length === 1) onChange(clienteId, doCliente[0]!.id); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clienteId, veiculoId, doCliente.length]);

  // aviso de cliente já cadastrado (celular ou documento), enquanto digita o cadastro novo
  const [dupChave, setDupChave] = useState({ tel: "", doc: "" });
  useEffect(() => {
    if (!novoCli) return;
    const t = setTimeout(() => setDupChave({ tel: onlyDigits(novoCli.telefone), doc: onlyDigits(novoCli.cpf_cnpj) }), 400);
    return () => clearTimeout(t);
  }, [novoCli?.telefone, novoCli?.cpf_cnpj, novoCli]);
  const duplicados = useQuery({
    queryKey: ["cliente-duplicado", dupChave], enabled: !!novoCli && (dupChave.tel.length >= 10 || dupChave.doc.length >= 11),
    queryFn: async () => {
      const { data } = await supabase.rpc("cliente_buscar_duplicado", { ...(dupChave.tel ? { p_telefone: dupChave.tel } : {}), ...(dupChave.doc ? { p_documento: dupChave.doc } : {}) });
      return (data ?? []) as Array<{ id: string; nome: string; telefone: string | null; cpf_cnpj: string | null; motivo: string }>;
    },
  });

  const escolherCliente = (id: string) => { onChange(id, null); setAberto(false); setTermo(""); };
  const escolherVeiculo = (v: VeiculoSel) => { onChange(v.cliente_id, v.id); setAberto(false); setTermo(""); };
  const abrirNovoCliente = () => {
    const t = termo.trim();
    const placa = isPlacaValida(t) ? maskPlaca(t) : "";
    setNovoCli({ ...CLIENTE_VAZIO, nome: !placa && !/\d{6,}/.test(t) ? t.toUpperCase() : "", telefone: /^\(?\d[\d\s()-]{8,}$/.test(t) ? maskTelefone(t) : "",
      cpf_cnpj: pareceDoc(t) ? t : "", tipo: onlyDigits(t).length === 14 ? "juridica" : "fisica" });
    setVeicJunto({ ...VEICULO_VAZIO, placa });
    setAberto(false);
  };

  const validarVeiculo = async (v: NovoVeiculo): Promise<string | null> => {
    const placa = maskPlaca(v.placa);
    if (!isPlacaValida(placa)) return "Placa inválida (ABC1D23 ou ABC1234).";
    const ano = v.ano ? Number(v.ano) : null;
    if (ano != null && (ano < 1950 || ano > new Date().getFullYear() + 1)) return "Ano do veículo inválido.";
    const { data } = await supabase.from("veiculos").select("id,cliente_id").eq("placa", placa).maybeSingle();
    if (data) return `A placa ${placa} já está cadastrada${data.cliente_id && nomeDono.get(data.cliente_id) ? ` (cliente ${nomeDono.get(data.cliente_id)})` : ""}. Busque pela placa para usar o veículo.`;
    return null;
  };
  const inserirVeiculo = async (v: NovoVeiculo, cliente: string) => {
    const placa = maskPlaca(v.placa);
    const { data, error } = await supabase.from("veiculos").insert({
      placa, cliente_id: cliente, marca: v.marca.trim().toUpperCase() || null, modelo: v.modelo.trim().toUpperCase() || null,
      ano: v.ano ? Number(v.ano) : null, combustivel: v.combustivel || null, categoria: v.categoria || null,
      quilometragem: v.km ? Number(onlyDigits(v.km)) : null, ativo: true, // VEI-TIPO-001: tipo vem da categoria; o banco reconhece pelo modelo se ficar vazio
    } as never).select("id").single();
    if (error) throw new Error(error.code === "23505" ? `Placa ${placa} já cadastrada.` : error.message);
    return (data as { id: string }).id;
  };
  const recarregar = () => Promise.all([qc.invalidateQueries({ queryKey: ["clientes"] }), qc.invalidateQueries({ queryKey: ["veiculos"] }), qc.invalidateQueries({ queryKey: ["clientes-select"] })]);

  const salvarCliente = async () => {
    if (!novoCli) return;
    if (novoCli.nome.trim().length < 2) { toast.error("Informe o nome do cliente."); return; }
    if (onlyDigits(novoCli.telefone).length < 10) { toast.error("Informe o celular com DDD."); return; }
    if (!documentoValido(novoCli.cpf_cnpj, novoCli.tipo)) { toast.error(`${novoCli.tipo === "juridica" ? "CNPJ" : "CPF"} inválido: confira os números.`); return; }
    const obrigatorio = (config as { cpf_cnpj_obrigatorio?: boolean } | null)?.cpf_cnpj_obrigatorio;
    if (obrigatorio && !onlyDigits(novoCli.cpf_cnpj)) { toast.error("CPF/CNPJ é obrigatório nesta empresa."); return; }
    if (novoCli.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(novoCli.email.trim())) { toast.error("E-mail inválido."); return; }
    const comVeiculo = veicJunto.placa.trim().length > 0;
    setSalvando(true);
    try {
      if (comVeiculo) { const erro = await validarVeiculo(veicJunto); if (erro) { toast.error(erro); return; } }
      const { data, error } = await supabase.from("clientes").insert({
        nome: novoCli.nome.trim().toUpperCase(), telefone: novoCli.telefone, telefone2: novoCli.telefone2 || null, tipo_pessoa: novoCli.tipo,
        cpf_cnpj: novoCli.cpf_cnpj.trim() || null, email: novoCli.email.trim().toLowerCase() || null,
        cep: novoCli.cep || null, endereco: novoCli.endereco.trim() || null, numero: novoCli.numero.trim() || null, bairro: novoCli.bairro.trim() || null,
        cidade: novoCli.cidade.trim() || null, uf: novoCli.uf || null, observacoes: novoCli.observacoes.trim() || null, origem, ativo: true,
      } as never).select("id").single();
      if (error) throw new Error(error.code === "23505" ? "CPF/CNPJ já cadastrado para outro cliente." : error.message);
      const id = (data as { id: string }).id;
      let vid: string | null = null;
      if (comVeiculo) {
        try { vid = await inserirVeiculo(veicJunto, id); } catch (e) { toast.error(`Cliente salvo, mas o veículo não: ${(e as Error).message}`); }
      }
      await recarregar();
      onChange(id, vid);
      setNovoCli(null);
      toast.success(vid ? "Cliente e veículo cadastrados e selecionados." : "Cliente cadastrado e selecionado.");
    } catch (e) { toast.error((e as Error).message); } finally { setSalvando(false); }
  };
  const salvarVeiculo = async () => {
    if (!novoVeic || !clienteId) return;
    setSalvando(true);
    try {
      const erro = await validarVeiculo(novoVeic);
      if (erro) { toast.error(erro); return; }
      const id = await inserirVeiculo(novoVeic, clienteId);
      await recarregar();
      onChange(clienteId, id);
      setNovoVeic(null);
      toast.success("Veículo cadastrado e selecionado.");
    } catch (e) { toast.error((e as Error).message); } finally { setSalvando(false); }
  };
  const aoCep = async (cep: string) => {
    if (onlyDigits(cep).length !== 8) return;
    const e = await buscarCep(cep);
    if (e) setNovoCli((p) => p && { ...p, endereco: p.endereco || e.endereco, bairro: p.bairro || e.bairro, cidade: e.cidade, uf: e.uf });
    else toast.info("CEP não encontrado: preencha o endereço à mão.");
  };

  // busca: placas quando o termo parece placa; senão clientes por nome, telefone ou documento
  const dig = onlyDigits(termo);
  const placaTermo = termo.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const porPlaca = useMemo(() => (placaTermo.length >= 3 && /[A-Z]/.test(placaTermo) ? (veiculos.data ?? []).filter((v) => v.placa.replace(/[^A-Z0-9]/g, "").includes(placaTermo)).slice(0, 8) : []),
    [veiculos.data, placaTermo]);
  const porCliente = useMemo(() => {
    const t = termo.trim().toLowerCase();
    if (t.length < 2) return [];
    const sem = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const ts = sem(t);
    return (clientes.data ?? []).filter((c) => sem(c.nome).includes(ts)
      || (dig.length >= 4 && (onlyDigits(c.telefone ?? "").includes(dig) || onlyDigits(c.telefone2 ?? "").includes(dig) || onlyDigits(c.cpf_cnpj ?? "").includes(dig)))).slice(0, 30);
  }, [clientes.data, termo, dig]);

  const zap = cliente ? telefoneWhatsapp(cliente.telefone, ddi) : null;
  const camposVeiculo = (v: NovoVeiculo, set: (v: NovoVeiculo) => void, prefixo: string) => (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <div className="space-y-1"><Label htmlFor={`${prefixo}-placa`}>Placa *</Label><Input id={`${prefixo}-placa`} placeholder="ABC1D23" value={v.placa} onChange={(e) => set({ ...v, placa: maskPlaca(e.target.value) })} /></div>
      <div className="space-y-1"><Label htmlFor={`${prefixo}-marca`}>Marca</Label><Input id={`${prefixo}-marca`} value={v.marca} onChange={(e) => set({ ...v, marca: e.target.value })} /></div>
      <div className="space-y-1"><Label htmlFor={`${prefixo}-modelo`}>Modelo</Label><Input id={`${prefixo}-modelo`} value={v.modelo}
        onChange={(e) => set({ ...v, modelo: e.target.value, categoria: v.categoria || categoriaPeloModelo(e.target.value, v.marca) || "" })} /></div>
      <div className="space-y-1"><Label htmlFor={`${prefixo}-ano`}>Ano</Label><Input id={`${prefixo}-ano`} inputMode="numeric" maxLength={4} value={v.ano} onChange={(e) => set({ ...v, ano: onlyDigits(e.target.value) })} /></div>
      <div className="space-y-1"><Label htmlFor={`${prefixo}-comb`}>Combustível</Label>
        <select id={`${prefixo}-comb`} className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={v.combustivel} onChange={(e) => set({ ...v, combustivel: e.target.value })}>
          <option value="">—</option>{COMBUSTIVEIS.map((c) => <option key={c} value={c}>{c[0]!.toUpperCase() + c.slice(1)}</option>)}
        </select></div>
      <div className="space-y-1"><Label htmlFor={`${prefixo}-cat`}>Tipo de veículo</Label>
        <select id={`${prefixo}-cat`} className="h-9 w-full rounded-md border bg-background px-2 text-sm" data-testid={`${prefixo}-tipo`}
          value={TIPOS_VEICULO.find((t) => t.id === tipoDaCategoria(v.categoria))?.categoria ?? ""}
          onChange={(e) => set({ ...v, categoria: e.target.value })}>
          <option value="">— escolha —</option>{TIPOS_VEICULO.map((t) => <option key={t.id} value={t.categoria}>{t.nome}</option>)}
        </select></div>
      <div className="space-y-1"><Label htmlFor={`${prefixo}-km`}>KM atual</Label><Input id={`${prefixo}-km`} inputMode="numeric" value={v.km} onChange={(e) => set({ ...v, km: onlyDigits(e.target.value) })} /></div>
    </div>
  );

  return (
    <Card data-testid="cv-seletor">
      <CardHeader className="pb-2"><CardTitle className="text-base">Cliente e veículo{travado && <span className="ml-2 text-sm font-normal text-muted-foreground">(vêm da OS e não mudam)</span>}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {!travado && (
          <div className="flex flex-wrap gap-2">
            <Popover open={aberto} onOpenChange={setAberto}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="h-11 min-w-0 flex-1 basis-full justify-start font-normal text-muted-foreground sm:h-9 sm:basis-0" data-testid="cv-buscar">
                  {/* VISUAL-V2: no celular a busca ocupa a linha toda e o texto é cortado com "…" (antes passava por baixo do "Novo cliente") */}
                  <Search className="mr-2 size-4 shrink-0" /><span className="truncate">{cliente ? "Trocar cliente ou veículo…" : "Buscar por nome, telefone, CPF/CNPJ ou placa…"}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[min(92vw,34rem)] p-0" align="start">
                <Command shouldFilter={false}>
                  <CommandInput placeholder="Nome, telefone, CPF/CNPJ ou placa" value={termo} onValueChange={setTermo} data-testid="cv-termo" />
                  <CommandList className="max-h-80">
                    <CommandEmpty>
                      <div className="space-y-2 p-2 text-sm">
                        <p>{termo.trim().length < 2 ? "Digite pelo menos 2 letras ou números." : "Ninguém encontrado."}</p>
                        <Button size="sm" onClick={abrirNovoCliente} data-testid="cv-novo-vazio"><UserPlus className="mr-1 size-4" /> Cadastrar novo cliente</Button>
                      </div>
                    </CommandEmpty>
                    {porPlaca.length > 0 && (
                      <CommandGroup heading="Placas">
                        {porPlaca.map((v) => (
                          <CommandItem key={v.id} value={`p-${v.id}`} onSelect={() => escolherVeiculo(v)} data-testid="cv-op-placa">
                            <Car className="mr-2 size-4" /><b className="mr-2">{v.placa}</b> {v.marca} {v.modelo}
                            <span className="ml-auto text-xs text-muted-foreground">{v.cliente_id ? nomeDono.get(v.cliente_id) : "sem cliente"}</span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    )}
                    {porCliente.length > 0 && (
                      <CommandGroup heading="Clientes">
                        {porCliente.map((c) => (
                          <CommandItem key={c.id} value={`c-${c.id}`} onSelect={() => escolherCliente(c.id)} data-testid="cv-op-cliente">
                            <Check className={`mr-2 size-4 ${clienteId === c.id ? "opacity-100" : "opacity-0"}`} />{c.nome}
                            <span className="ml-auto text-xs text-muted-foreground">{c.telefone ?? c.cpf_cnpj ?? ""}</span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    )}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <Button onClick={abrirNovoCliente} className="h-11 flex-1 sm:h-9 sm:flex-none" data-testid="cv-novo-cliente"><UserPlus className="mr-1 size-4" /> Novo cliente</Button>
          </div>
        )}

        {cliente && (
          <div className="space-y-2 rounded-md border p-3" data-testid="cv-cliente">
            <div className="flex flex-wrap items-start gap-2">
              <UserRound className="mt-0.5 size-4 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{cliente.nome} {cliente.tipo_pessoa === "juridica" && <Badge variant="secondary" className="ml-1">empresa</Badge>}</p>
                <p className="text-xs text-muted-foreground">
                  {cliente.telefone ?? "sem telefone"}{cliente.cpf_cnpj ? ` · ${cliente.cpf_cnpj}` : ""}
                  {resumo.data && <> · {resumo.data.visitas} visita(s) · {formatCurrency(Number(resumo.data.total_gasto) || 0)} · última {dataBr(resumo.data.ultima_visita)}</>}
                </p>
              </div>
              {zap && <Button asChild size="sm" variant="ghost" className="h-7"><a href={`https://wa.me/${zap}`} target="_blank" rel="noreferrer"><MessageCircle className="mr-1 size-3.5" /> WhatsApp</a></Button>}
              <Button asChild size="sm" variant="ghost" className="h-7"><Link to="/clientes/$id" params={{ id: cliente.id }} target="_blank">Cadastro</Link></Button>
              {!travado && <Button size="sm" variant="ghost" className="h-7" aria-label="Tirar cliente" onClick={() => onChange(null, null)}><X className="size-3.5" /></Button>}
            </div>
            {(resumo.data?.os_abertas.length ?? 0) > 0 && (
              <p className="flex flex-wrap items-center gap-1 text-xs text-warning-soft" data-testid="cv-os-abertas"><AlertTriangle className="size-3.5" /> OS em aberto:
                {resumo.data!.os_abertas.map((o) => <Link key={o.id} to="/os/$id" params={{ id: o.id }} className="underline">{o.numero}</Link>)}</p>
            )}
            {(resumo.data?.orcamentos_pendentes.length ?? 0) > 0 && (
              <p className="flex flex-wrap items-center gap-1 text-xs text-info-soft" data-testid="cv-orc-pendentes">Orçamento(s) pendente(s):
                {resumo.data!.orcamentos_pendentes.map((o) => <Link key={o.id} to="/orcamentos/$id" params={{ id: o.id }} className="underline">{o.numero} ({formatCurrency(Number(o.total) || 0)})</Link>)}</p>
            )}

            <div className="space-y-1 border-t pt-2">
              <div className="flex flex-wrap items-center gap-1.5" data-testid="cv-veiculos">
                <span className="text-xs text-muted-foreground">Veículo:</span>
                {doCliente.map((v) => (
                  <Button key={v.id} size="sm" variant={veiculoId === v.id ? "default" : "outline"} className="h-7" disabled={travado && veiculoId !== v.id}
                    onClick={() => onChange(clienteId, v.id)} data-testid="cv-veiculo">{v.placa}<span className="ml-1 text-[11px] opacity-80">{v.modelo ?? ""}</span></Button>
                ))}
                {doCliente.length === 0 && <span className="text-xs text-warning-soft">nenhum veículo cadastrado</span>}
                {!travado && <Button size="sm" variant="ghost" className="h-7" onClick={() => setNovoVeic({ ...VEICULO_VAZIO })} data-testid="cv-novo-veiculo"><Plus className="mr-1 size-3.5" /> Novo veículo</Button>}
              </div>
              {veiculo && (
                <div className="text-xs text-muted-foreground" data-testid="cv-veiculo-info">
                  <p><Car className="mr-1 inline size-3.5" />{veiculo.placa} · {veiculo.marca} {veiculo.modelo}{veiculo.ano ? ` ${veiculo.ano}` : ""} · último km {km(ultimoKm)}{veiculo.tipo_veiculo ? ` · ${nomeTipo(veiculo.tipo_veiculo).toLowerCase()}` : ""}</p>
                  {osAbertaVeic && <p className="text-warning-soft">Este veículo já tem a <Link to="/os/$id" params={{ id: osAbertaVeic.id }} className="underline">{osAbertaVeic.numero}</Link> em aberto.</p>}
                  {(hist.data?.historico?.length ?? 0) > 0 && (
                    <div className="mt-1 space-y-0.5" data-testid="cv-historico">
                      <p className="flex items-center gap-1"><History className="size-3.5" /> Últimas visitas:</p>
                      {hist.data!.historico!.slice(0, 3).map((h) => (
                        <p key={h.id} className="pl-5"><Link to="/os/$id" params={{ id: h.id }} className="underline">{h.numero}</Link> · {dataBr(h.data_abertura)} · {km(h.km_entrada)} · {formatCurrency(Number(h.total_geral) || 0)}{h.servicos ? ` · ${h.servicos}` : ""}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>

      {/* novo cliente (com veículo) */}
      <Dialog open={!!novoCli} onOpenChange={(o) => !o && setNovoCli(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl" data-testid="cv-dialog-cliente">
          <DialogHeader><DialogTitle>Novo cliente</DialogTitle></DialogHeader>
          {novoCli && (
            <div className="space-y-3">
              {(duplicados.data?.length ?? 0) > 0 && (
                <div className="space-y-1 rounded-md border border-warning-strong/50 bg-warning-strong/10 p-2 text-sm" data-testid="cv-duplicado">
                  <p className="font-medium text-warning-soft">Já existe cliente com {duplicados.data![0]!.motivo === "documento" ? "este CPF/CNPJ" : "este celular"}:</p>
                  {duplicados.data!.map((d) => (
                    <div key={d.id} className="flex items-center gap-2">
                      <span className="flex-1">{d.nome} <span className="text-xs text-muted-foreground">· {d.telefone ?? ""} {d.cpf_cnpj ?? ""}</span></span>
                      <Button size="sm" variant="outline" className="h-7" onClick={() => { onChange(d.id, null); setNovoCli(null); toast.success("Cliente já cadastrado selecionado."); }}>Usar este</Button>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2"><Label htmlFor="cv-nome">Nome *</Label><Input id="cv-nome" autoFocus value={novoCli.nome} onChange={(e) => setNovoCli({ ...novoCli, nome: e.target.value })} /></div>
                <div className="space-y-1"><Label htmlFor="cv-tel">Celular / WhatsApp *</Label><Input id="cv-tel" inputMode="tel" placeholder="(11) 99999-9999" value={novoCli.telefone} onChange={(e) => setNovoCli({ ...novoCli, telefone: maskTelefone(e.target.value) })} /></div>
                <div className="space-y-1"><Label htmlFor="cv-tel2">Outro telefone</Label><Input id="cv-tel2" inputMode="tel" value={novoCli.telefone2} onChange={(e) => setNovoCli({ ...novoCli, telefone2: maskTelefone(e.target.value) })} /></div>
                <div className="space-y-1"><Label>Tipo</Label>
                  <div className="flex gap-2">
                    {(["fisica", "juridica"] as const).map((t) => (
                      <Button key={t} type="button" size="sm" variant={novoCli.tipo === t ? "default" : "outline"} onClick={() => setNovoCli({ ...novoCli, tipo: t, cpf_cnpj: "" })}>{t === "fisica" ? "Pessoa física" : "Empresa"}</Button>
                    ))}
                  </div></div>
                <div className="space-y-1"><Label htmlFor="cv-doc">{novoCli.tipo === "juridica" ? "CNPJ" : "CPF"}</Label>
                  <div className="flex gap-2">
                  <Input id="cv-doc" inputMode="numeric" value={novoCli.cpf_cnpj} onChange={(e) => setNovoCli({ ...novoCli, cpf_cnpj: maskDocumento(e.target.value, novoCli.tipo) })}
                    className={novoCli.cpf_cnpj && !documentoValido(novoCli.cpf_cnpj, novoCli.tipo) && onlyDigits(novoCli.cpf_cnpj).length >= (novoCli.tipo === "juridica" ? 14 : 11) ? "border-danger-strong" : ""} />
                  {/* INT-002: dados da Receita pelo CNPJ (plano Completo) */}
                  {novoCli.tipo === "juridica" && <BotaoBuscarCnpj cnpj={novoCli.cpf_cnpj} onDados={(d) => setNovoCli((p) => p && mesclarCnpj(p, d, maskTelefone, maskCEP))} />}
                  </div>
                  {novoCli.cpf_cnpj && onlyDigits(novoCli.cpf_cnpj).length >= (novoCli.tipo === "juridica" ? 14 : 11) && !documentoValido(novoCli.cpf_cnpj, novoCli.tipo) && <p className="text-[11px] text-danger" data-testid="cv-doc-invalido">Número inválido.</p>}
                </div>
                <div className="space-y-1 sm:col-span-2"><Label htmlFor="cv-email">E-mail</Label><Input id="cv-email" type="email" value={novoCli.email} onChange={(e) => setNovoCli({ ...novoCli, email: e.target.value })} /></div>
                <div className="space-y-1"><Label htmlFor="cv-cep">CEP</Label><Input id="cv-cep" inputMode="numeric" value={novoCli.cep}
                  onChange={(e) => { const v = maskCEP(e.target.value); setNovoCli({ ...novoCli, cep: v }); if (onlyDigits(v).length === 8) void aoCep(v); }} /></div>
                <div className="space-y-1"><Label htmlFor="cv-end">Endereço</Label><Input id="cv-end" value={novoCli.endereco} onChange={(e) => setNovoCli({ ...novoCli, endereco: e.target.value })} /></div>
                <div className="grid grid-cols-[5rem_1fr] gap-2 sm:col-span-2">
                  <div className="space-y-1"><Label htmlFor="cv-num">Número</Label><Input id="cv-num" value={novoCli.numero} onChange={(e) => setNovoCli({ ...novoCli, numero: e.target.value })} /></div>
                  <div className="grid grid-cols-[1fr_1fr_5rem] gap-2">
                    <div className="space-y-1"><Label htmlFor="cv-bairro">Bairro</Label><Input id="cv-bairro" value={novoCli.bairro} onChange={(e) => setNovoCli({ ...novoCli, bairro: e.target.value })} /></div>
                    <div className="space-y-1"><Label htmlFor="cv-cidade">Cidade</Label><Input id="cv-cidade" value={novoCli.cidade} onChange={(e) => setNovoCli({ ...novoCli, cidade: e.target.value })} /></div>
                    <div className="space-y-1"><Label htmlFor="cv-uf">UF</Label>
                      <select id="cv-uf" className="h-9 w-full rounded-md border bg-background px-1 text-sm" value={novoCli.uf} onChange={(e) => setNovoCli({ ...novoCli, uf: e.target.value })}>
                        <option value="">—</option>{UFS.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select></div>
                  </div>
                </div>
                <div className="space-y-1 sm:col-span-2"><Label htmlFor="cv-obs">Observações</Label><Textarea id="cv-obs" rows={2} value={novoCli.observacoes} onChange={(e) => setNovoCli({ ...novoCli, observacoes: e.target.value })} /></div>
              </div>
              <div className="space-y-2 rounded-md border border-dashed p-2">
                <p className="text-sm font-medium">Veículo do cliente <span className="text-xs font-normal text-muted-foreground">(preencha a placa para cadastrar junto)</span></p>
                {camposVeiculo(veicJunto, setVeicJunto, "cvj")}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setNovoCli(null)}>Cancelar</Button>
            <Button onClick={() => void salvarCliente()} disabled={salvando} data-testid="cv-salvar-cliente">{salvando && <Loader2 className="mr-2 size-4 animate-spin" />} Salvar e selecionar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* novo veículo do cliente escolhido */}
      <Dialog open={!!novoVeic} onOpenChange={(o) => !o && setNovoVeic(null)}>
        <DialogContent className="sm:max-w-xl" data-testid="cv-dialog-veiculo">
          <DialogHeader><DialogTitle>Novo veículo{cliente ? ` · ${cliente.nome}` : ""}</DialogTitle></DialogHeader>
          {novoVeic && camposVeiculo(novoVeic, setNovoVeic, "cvv")}
          <DialogFooter>
            <Button variant="outline" onClick={() => setNovoVeic(null)}>Cancelar</Button>
            <Button onClick={() => void salvarVeiculo()} disabled={salvando} data-testid="cv-salvar-veiculo">{salvando && <Loader2 className="mr-2 size-4 animate-spin" />} Salvar e selecionar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
