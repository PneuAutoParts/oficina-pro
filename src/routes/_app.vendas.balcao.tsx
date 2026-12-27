// PDV-001 — venda balcão (PDV). Cada venda é registrada como uma OS de origem "balcao" (número VB-AAAA-NNNN),
// só com peças, já faturada: baixa o estoque com kardex, lança contas a receber/caixa, entra no DRE, na comissão do
// vendedor e no histórico do cliente (função venda_balcao_registrar, migration 110). Cliente é opcional (consumidor final).
// Depois de finalizar: cupom de 80 mm (comprovante não fiscal) e NFC-e (gerada para o provedor transmitir).
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Minus, PackagePlus, Plus, Printer, Receipt, ShoppingCart, Trash2, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { PecaBuscaInput } from "@/components/pecas/PecaBuscaInput";
import { ClienteVeiculoSeletor } from "@/components/shared/ClienteVeiculoSeletor";
import { configPadrao, ParcelasEditor, type ConfigParcelas, type Parcela } from "@/components/financeiro/ParcelasEditor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { useColaboradores } from "@/hooks/useComissoes";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { usePecasEstoque, type PecaEstoque } from "@/hooks/useOrdens";
import { imprimirCupom, type CupomDados } from "@/lib/cupom";
import { imprimirDanfeDaVenda } from "@/lib/danfeNfce";
import { nfAcao } from "@/lib/nfTransmissao";
import { CancelarVenda } from "@/components/vendas/CancelarVenda";
import { formatCurrency } from "@/lib/format";
import { logoOficina } from "@/lib/logoOficina";
import { maskDocumento, onlyDigits } from "@/lib/masks";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/vendas/balcao")({
  head: () => ({ meta: [{ title: "Venda balcão | OficinaCalc Pro" }] }),
  component: VendaBalcao,
});

interface Item { chave: string; peca_id: string | null; codigo: string | null; nome: string; quantidade: number; valor_unitario: number; estoque: number | null; avulso: boolean }
const r2 = (v: number) => Math.round(v * 100) / 100;
const rpc = (fn: string, a: Record<string, unknown>) => (supabase.rpc as unknown as (f: string, x: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, a);

function VendaBalcao() {
  const qc = useQueryClient();
  const { role } = useAuth();
  const { config } = useConfigOficina();
  const { ativos, eu } = useColaboradores();
  const [busca, setBusca] = useState("");
  const pecas = usePecasEstoque(busca);
  const [itens, setItens] = useState<Item[]>([]);
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [clienteNome, setClienteNome] = useState<string | null>(null);
  const [mostrarCliente, setMostrarCliente] = useState(false);
  const [vendedor, setVendedor] = useState<string | "">("");
  const [desconto, setDesconto] = useState("");
  const [cfgParc, setCfgParc] = useState<ConfigParcelas>(configPadrao());
  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  const [recebidoDinheiro, setRecebidoDinheiro] = useState("");
  const [obs, setObs] = useState("");
  const [avulso, setAvulso] = useState<{ nome: string; preco: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [feita, setFeita] = useState<{ id: string; numero: string; cupom: CupomDados } | null>(null);
  const [cpfNota, setCpfNota] = useState("");
  const [gerandoNota, setGerandoNota] = useState(false);
  const [notaGerada, setNotaGerada] = useState<{ id: string; pendencias: Array<{ g: string; t: string }>; status?: string; mensagem?: string | null } | null>(null);
  const [transmitindo, setTransmitindo] = useState(false);
  const [cancelando, setCancelando] = useState(false);

  const vendedorId = vendedor || eu?.id || "";
  const subtotal = r2(itens.reduce((s, i) => s + r2(i.quantidade * i.valor_unitario), 0));
  const desc = Math.min(Math.max(Number(desconto.replace(",", ".")) || 0, 0), subtotal);
  const total = r2(subtotal - desc);
  const soma = r2(parcelas.reduce((s, p) => s + p.valor, 0));
  const emDinheiro = parcelas.length === 1 && parcelas[0]?.forma === "dinheiro";
  const recebido = Number(recebidoDinheiro.replace(",", ".")) || 0;
  const troco = emDinheiro && recebido > total ? r2(recebido - total) : 0;
  const semEstoque = itens.filter((i) => !i.avulso && i.estoque != null && i.quantidade > i.estoque);
  const podeFinalizar = itens.length > 0 && total >= 0 && (total === 0 || (parcelas.length > 0 && Math.abs(soma - total) < 0.01)) && semEstoque.length === 0 && !salvando;

  const adicionar = (p: PecaEstoque) => {
    setItens((xs) => {
      const ja = xs.find((x) => x.peca_id === p.id && !x.avulso);
      if (ja) return xs.map((x) => (x === ja ? { ...x, quantidade: x.quantidade + 1 } : x));
      return [...xs, { chave: crypto.randomUUID(), peca_id: p.id, codigo: p.codigo, nome: p.nome, quantidade: 1, valor_unitario: Number(p.valor_venda) || 0, estoque: p.quantidade_estoque ?? 0, avulso: false }];
    });
  };
  const mudar = (chave: string, patch: Partial<Item>) => setItens((xs) => xs.map((x) => (x.chave === chave ? { ...x, ...patch } : x)));
  const tirar = (chave: string) => setItens((xs) => xs.filter((x) => x.chave !== chave));

  const limpar = () => {
    setItens([]); setClienteId(null); setClienteNome(null); setMostrarCliente(false); setDesconto(""); setObs(""); setRecebidoDinheiro("");
    setCfgParc(configPadrao()); setFeita(null); setCpfNota(""); setNotaGerada(null);
  };

  const finalizar = async () => {
    setSalvando(true);
    try {
      const { data, error } = await rpc("venda_balcao_registrar", {
        p_cliente: clienteId,
        p_itens: itens.map((i) => ({ peca_id: i.peca_id, nome: i.nome, quantidade: i.quantidade, valor_unitario: i.valor_unitario, avulso: i.avulso })),
        p_desconto: desc,
        p_parcelas: total > 0 ? parcelas.map((p) => ({ vencimento: p.vencimento, valor: p.valor, forma: p.forma, recebido: p.recebido })) : [],
        p_vendedor: vendedorId || null,
        p_obs: obs.trim() || null,
      });
      if (error) throw new Error(error.message);
      const r = data as { id: string; numero: string };
      const cupom: CupomDados = {
        oficina: { nome: config?.nome_oficina ?? "Oficina", cnpj: config?.cnpj ?? null, endereco: config?.endereco ?? null, telefone: config?.telefone ?? null, logo: logoOficina(config as never) },
        numero: r.numero, quando: new Date(), cliente: clienteNome, vendedor: ativos.find((c) => c.id === vendedorId)?.nome ?? null,
        itens: itens.map((i) => ({ nome: i.nome, codigo: i.codigo, quantidade: i.quantidade, valor_unitario: i.valor_unitario })),
        desconto: desc, total, pagamentos: total > 0 ? parcelas.map((p) => ({ forma: p.forma, valor: p.valor, vencimento: p.vencimento, recebido: p.recebido })) : [],
        recebido: emDinheiro ? recebido : null, troco: emDinheiro ? troco : null, observacao: obs.trim() || null,
      };
      setFeita({ id: r.id, numero: r.numero, cupom });
      setCpfNota(""); setNotaGerada(null);
      void qc.invalidateQueries({ queryKey: ["pecas-estoque"] });
      void qc.invalidateQueries({ queryKey: ["relatorio-vendas"] });
    } catch (e) {
      const m = e instanceof Error ? e.message : "Não foi possível finalizar a venda.";
      toast.error(m.startsWith("Estoque insuficiente") ? `${m} Ajuste a quantidade ou marque "vender sem baixar o estoque".` : m);
    } finally { setSalvando(false); }
  };

  const gerarNota = async () => {
    if (!feita) return;
    const doc = onlyDigits(cpfNota);
    if (doc && doc.length !== 11 && doc.length !== 14) { toast.error("CPF ou CNPJ incompleto."); return; }
    setGerandoNota(true);
    const { data, error } = await rpc("nf_gerar_nfce", { p_os: feita.id, p_cpf: doc || null });
    setGerandoNota(false);
    if (error) { toast.error(error.message); return; }
    setNotaGerada(data as { id: string; pendencias: Array<{ g: string; t: string }> });
  };

  const transmitir = async () => {
    if (!notaGerada) return;
    setTransmitindo(true);
    const r = await nfAcao("transmitir", { id: notaGerada.id });
    setTransmitindo(false);
    if (!r.ok) { toast.error(r.erro); return; }
    const st = r.resultado?.status ?? "enviando";
    setNotaGerada({ ...notaGerada, status: st, mensagem: r.resultado?.mensagem ?? null });
    if (st === "autorizada") toast.success("NFC-e autorizada."); else if (st === "rejeitada") toast.error(`NFC-e rejeitada: ${r.resultado?.mensagem ?? ""}`);
  };
  const danfe = async () => { if (feita) { const m = await imprimirDanfeDaVenda(feita.id); if (m) toast.error(m); } };
  const podeCancelar = role === "super_admin" || role === "gerencial" || role === "gestor";
  const verNotas = role !== "atendente";
  const linhasResultado = useMemo(() => (busca.trim() ? (pecas.data ?? []).slice(0, 12) : []), [busca, pecas.data]);

  return (
    <div className="space-y-4">
      <PageHeader title="Venda balcão" description="Venda direta de peças e produtos: baixa o estoque, lança no caixa e entra nos relatórios e no histórico do cliente."
        breadcrumbs={[{ label: "Vendas" }, { label: "Venda balcão" }]}
        action={<Link to="/relatorios/vendas" className="text-sm underline underline-offset-4" data-testid="pdv-link-relatorio">Relatório de vendas</Link>} />

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        {/* ------------------------------------------------ produtos */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Produtos</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <PecaBuscaInput onBuscar={setBusca} autoFocus carregando={pecas.isFetching} className="min-w-0 flex-1" placeholder="Código, código de barras, nome, marca ou aplicação" />
                <Button variant="outline" onClick={() => setAvulso({ nome: "", preco: "" })} data-testid="pdv-avulso"><PackagePlus className="mr-1 size-4" aria-hidden /> Item avulso</Button>
              </div>
              {linhasResultado.length > 0 && (
                <ul className="max-h-72 divide-y overflow-y-auto rounded-md border" data-testid="pdv-resultados">
                  {linhasResultado.map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => adicionar(p)} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted/60">
                        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.nome}</span>
                          <span className="block truncate text-xs text-muted-foreground">{p.codigo}{p.marca ? ` · ${p.marca}` : ""}{p.localizacao ? ` · ${p.localizacao}` : ""}</span></span>
                        <span className={`shrink-0 text-xs ${p.quantidade_estoque > 0 ? "text-muted-foreground" : "text-warning"}`}>estoque {p.quantidade_estoque}</span>
                        <span className="w-24 shrink-0 text-right font-semibold">{formatCurrency(Number(p.valor_venda) || 0)}</span>
                        <Plus className="size-4 shrink-0 text-primary" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {busca.trim() && !pecas.isFetching && linhasResultado.length === 0 && <p className="text-sm text-muted-foreground">Nada encontrado. Use "Item avulso" para vender algo sem cadastro.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><ShoppingCart className="size-4" aria-hidden /> Carrinho {itens.length > 0 && <span className="text-sm font-normal text-muted-foreground">({itens.length})</span>}</CardTitle></CardHeader>
            <CardContent>
              {itens.length === 0 ? <p className="text-sm text-muted-foreground">Busque e toque no produto para adicionar.</p> : (
                <ul className="divide-y" data-testid="pdv-carrinho">
                  {itens.map((i) => {
                    const falta = !i.avulso && i.estoque != null && i.quantidade > i.estoque;
                    return (
                      <li key={i.chave} className="space-y-1.5 py-2" data-testid="pdv-item">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1"><p className="text-sm font-medium">{i.nome}</p>
                            <p className="text-xs text-muted-foreground">{i.codigo ?? "avulso"}{i.estoque != null && !i.avulso ? ` · estoque ${i.estoque}` : ""}{i.avulso && i.peca_id ? " · sem baixar o estoque" : ""}</p></div>
                          <Button size="icon" variant="ghost" onClick={() => tirar(i.chave)} aria-label={`Tirar ${i.nome}`}><Trash2 className="size-4" /></Button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center">
                            <Button size="icon" variant="outline" className="size-9" onClick={() => mudar(i.chave, { quantidade: Math.max(1, i.quantidade - 1) })} aria-label="Diminuir"><Minus className="size-4" /></Button>
                            <Input aria-label="Quantidade" inputMode="numeric" className="h-9 w-16 text-center" value={i.quantidade}
                              onChange={(e) => mudar(i.chave, { quantidade: Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1) })} />
                            <Button size="icon" variant="outline" className="size-9" onClick={() => mudar(i.chave, { quantidade: i.quantidade + 1 })} aria-label="Aumentar"><Plus className="size-4" /></Button>
                          </div>
                          <span className="text-xs text-muted-foreground">×</span>
                          <Input aria-label="Preço unitário" inputMode="decimal" className="h-9 w-28" value={i.valor_unitario}
                            onChange={(e) => mudar(i.chave, { valor_unitario: Math.max(0, Number(e.target.value.replace(",", ".")) || 0) })} />
                          <span className="ml-auto font-semibold">{formatCurrency(r2(i.quantidade * i.valor_unitario))}</span>
                        </div>
                        {falta && (
                          <p className="text-xs text-warning">Estoque registrado: {i.estoque}.{" "}
                            <button type="button" className="underline" onClick={() => mudar(i.chave, { avulso: true })} data-testid="pdv-sem-baixa">Vender sem baixar o estoque</button>
                            {" "}ou ajuste a quantidade.</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ------------------------------------------------ fechamento */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><UserRound className="size-4" aria-hidden /> Cliente</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {!mostrarCliente && !clienteId ? (
                <div className="flex flex-wrap items-center justify-between gap-2"><span>Consumidor final</span>
                  <Button size="sm" variant="outline" onClick={() => setMostrarCliente(true)} data-testid="pdv-cliente">Identificar cliente</Button></div>
              ) : (
                <>
                  <ClienteVeiculoSeletor clienteId={clienteId} veiculoId={null} origem="balcao"
                    onChange={async (c) => {
                      setClienteId(c);
                      if (!c) { setClienteNome(null); return; }
                      const { data } = await supabase.from("clientes").select("nome").eq("id", c).maybeSingle();
                      setClienteNome((data as { nome: string } | null)?.nome ?? null);
                    }} />
                  <Button size="sm" variant="ghost" onClick={() => { setClienteId(null); setClienteNome(null); setMostrarCliente(false); }}><X className="mr-1 size-3.5" /> Vender para consumidor final</Button>
                </>
              )}
              <div className="space-y-1 pt-1">
                <Label htmlFor="pdv-vendedor">Vendedor</Label>
                <select id="pdv-vendedor" className="h-9 w-full rounded-md border border-input bg-background px-2" value={vendedorId} onChange={(e) => setVendedor(e.target.value)}>
                  <option value="">Sem vendedor</option>
                  {ativos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Pagamento</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
              <div className="flex items-center justify-between gap-2"><Label htmlFor="pdv-desc">Desconto (R$)</Label>
                <Input id="pdv-desc" inputMode="decimal" className="h-9 w-28 text-right" value={desconto} onChange={(e) => setDesconto(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0,00" /></div>
              <div className="flex justify-between border-t pt-2 text-lg font-bold" data-testid="pdv-total"><span>Total</span><span>{formatCurrency(total)}</span></div>
              {total > 0 && <ParcelasEditor compacto total={total} config={cfgParc} onConfig={setCfgParc} parcelas={parcelas} onParcelas={setParcelas} />}
              {emDinheiro && (
                <div className="flex items-center justify-between gap-2"><Label htmlFor="pdv-recebido">Valor recebido</Label>
                  <Input id="pdv-recebido" inputMode="decimal" className="h-9 w-28 text-right" value={recebidoDinheiro} onChange={(e) => setRecebidoDinheiro(e.target.value.replace(/[^\d.,]/g, ""))} /></div>
              )}
              {troco > 0 && <p className="text-right text-base font-semibold text-success" data-testid="pdv-troco">Troco: {formatCurrency(troco)}</p>}
              <div className="space-y-1"><Label htmlFor="pdv-obs">Observação (opcional)</Label><Textarea id="pdv-obs" rows={2} value={obs} onChange={(e) => setObs(e.target.value)} /></div>
              <Button className="h-11 w-full text-base" disabled={!podeFinalizar} onClick={() => void finalizar()} data-testid="pdv-finalizar">
                {salvando ? <Loader2 className="mr-2 size-4 animate-spin" /> : <CheckCircle2 className="mr-2 size-4" aria-hidden />} Finalizar venda
              </Button>
              {semEstoque.length > 0 && <p className="text-xs text-warning">Há produto acima do estoque registrado: ajuste antes de finalizar.</p>}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* item avulso */}
      <Dialog open={!!avulso} onOpenChange={(o) => !o && setAvulso(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Item avulso</DialogTitle><DialogDescription>Para vender algo que não está no cadastro de peças. Não baixa estoque.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label htmlFor="av-nome">Descrição</Label><Input id="av-nome" autoFocus value={avulso?.nome ?? ""} onChange={(e) => setAvulso((a) => a && { ...a, nome: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="av-preco">Preço (R$)</Label><Input id="av-preco" inputMode="decimal" value={avulso?.preco ?? ""} onChange={(e) => setAvulso((a) => a && { ...a, preco: e.target.value.replace(/[^\d.,]/g, "") })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAvulso(null)}>Cancelar</Button>
            <Button disabled={!avulso?.nome.trim()} onClick={() => {
              if (!avulso) return;
              setItens((xs) => [...xs, { chave: crypto.randomUUID(), peca_id: null, codigo: null, nome: avulso.nome.trim(), quantidade: 1, valor_unitario: Math.max(0, Number(avulso.preco.replace(",", ".")) || 0), estoque: null, avulso: true }]);
              setAvulso(null);
            }}>Adicionar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CancelarVenda venda={cancelando && feita ? { id: feita.id, numero: feita.numero, total: feita.cupom.total } : null}
        onFechar={() => setCancelando(false)} onCancelada={() => { setCancelando(false); limpar(); void qc.invalidateQueries({ queryKey: ["pecas-estoque"] }); }} />

      {/* venda feita */}
      <Dialog open={!!feita && !cancelando} onOpenChange={(o) => !o && limpar()}>
        <DialogContent data-testid="pdv-feita">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><CheckCircle2 className="size-5 text-success" aria-hidden /> Venda {feita?.numero} finalizada</DialogTitle>
            <DialogDescription>Total {formatCurrency(feita?.cupom.total ?? 0)}. O estoque e o financeiro já foram atualizados.</DialogDescription></DialogHeader>
          {feita?.cupom.troco ? <p className="text-lg font-semibold text-success">Troco: {formatCurrency(feita.cupom.troco)}</p> : null}
          <div className="space-y-3 text-sm">
            <Button variant="outline" className="w-full" onClick={() => { if (feita && !imprimirCupom(feita.cupom)) toast.error("O navegador bloqueou a janela do cupom. Permita pop-ups para este site."); }} data-testid="pdv-cupom">
              <Printer className="mr-2 size-4" aria-hidden /> Imprimir cupom (80 mm)
            </Button>
            <div className="space-y-2 rounded-lg border p-3">
              <p className="flex items-center gap-2 font-medium"><Receipt className="size-4" aria-hidden /> NFC-e (nota do consumidor)</p>
              {notaGerada ? (
                <div className="space-y-1 text-xs" data-testid="pdv-nfce-ok">
                  {notaGerada.status === "autorizada" ? <p className="font-medium text-success">NFC-e autorizada.</p>
                    : notaGerada.status === "rejeitada" ? <p className="text-danger">NFC-e rejeitada: {notaGerada.mensagem}</p>
                    : notaGerada.status === "enviando" ? <p>NFC-e em processamento no provedor. Veja em Notas fiscais daqui a pouco.</p>
                    : <p>NFC-e gerada{notaGerada.pendencias.some((p) => p.g === "erro") ? " como rascunho: corrija o que falta abaixo." : " e pronta para transmitir."}</p>}
                  {!notaGerada.status && notaGerada.pendencias.map((p, k) => <p key={k} className={p.g === "erro" ? "text-danger" : "text-muted-foreground"}>• {p.t}</p>)}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {!notaGerada.status && !notaGerada.pendencias.some((p) => p.g === "erro") && (
                      <Button size="sm" onClick={() => void transmitir()} disabled={transmitindo} data-testid="pdv-transmitir">{transmitindo && <Loader2 className="mr-1 size-4 animate-spin" />} Transmitir NFC-e</Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => void danfe()} data-testid="pdv-danfe"><Printer className="mr-1 size-4" aria-hidden /> {notaGerada.status === "autorizada" ? "Imprimir DANFE NFC-e" : "Ver prévia da DANFE"}</Button>
                  </div>
                  {verNotas && <Link to="/financeiro/notas-fiscais" className="underline">Abrir em Notas fiscais</Link>}
                </div>
              ) : (
                <>
                  <div className="space-y-1"><Label htmlFor="pdv-cpf" className="text-xs">CPF ou CNPJ na nota (opcional)</Label>
                    <Input id="pdv-cpf" inputMode="numeric" value={cpfNota} onChange={(e) => setCpfNota(maskDocumento(e.target.value, onlyDigits(e.target.value).length > 11 ? "juridica" : "fisica"))} placeholder="000.000.000-00" /></div>
                  <Button size="sm" onClick={() => void gerarNota()} disabled={gerandoNota} data-testid="pdv-nfce">{gerandoNota && <Loader2 className="mr-1 size-4 animate-spin" />} Gerar NFC-e</Button>
                  <p className="text-[11px] text-muted-foreground">A transmissão para a SEFAZ está em implantação: a nota fica pronta e é enviada quando o provedor de notas estiver contratado.</p>
                </>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            {podeCancelar ? <Button variant="ghost" className="text-danger" onClick={() => setCancelando(true)} data-testid="pdv-cancelar">Cancelar esta venda</Button> : <span />}
            <Button onClick={limpar} data-testid="pdv-nova">Nova venda</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
