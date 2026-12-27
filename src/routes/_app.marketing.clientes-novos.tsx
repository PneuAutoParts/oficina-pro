// FEAT-MKT-005 — Marketing > Clientes novos: quem fez a primeira visita no ano/mês, quantos voltaram, cliques rápidos
// "não voltou há 1/3/6 meses", envio um por vez pelo WhatsApp, exportação (nome, WhatsApp, mensagem pronta) e
// "Criar campanha" com o mesmo filtro (entra na fila de Campanhas e retorno e no resultado de quem voltou).
import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Download, MessageCircle, Plus, Star } from "lucide-react";
import { toast } from "sonner";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { FAIXAS_SEM_VOLTAR, exportarClientesCsv, naFaixa, registrarEnviosEmLote, useClientesNovos, type ClienteNovo } from "@/hooks/useClientesNovos";
import { useInvalidarRetorno, useRegrasRetorno } from "@/hooks/useRetorno";
import { ddiEmpresa, telefoneWhatsapp } from "@/lib/compartilhar";
import { formatCurrency } from "@/lib/format";
import { TIPOS_RETORNO, dataNoFuso, fusoEmpresa, lerMarketingConfig, montarMensagemRetorno } from "@/lib/marketing";
import { supabase } from "@/lib/supabase";
import { enviarCampanhaMeta, lerModeloCampanha, lerWhatsappConfig, metaPronta, useModelosMeta, valoresModelo } from "@/hooks/useWhatsapp";

export const Route = createFileRoute("/_app/marketing/clientes-novos")({ component: ClientesNovosPage });

const GESTAO = ["super_admin", "gerencial", "gestor"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const br = (d: string | null) => (d ? d.split("-").reverse().join("/") : "—");
const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** abordagem sugerida para cada faixa (a mesma do manual) */
const ESTRATEGIA: Record<string, string> = {
  todos: "Veja quem chegou no período e quantos voltaram. Use os cliques rápidos para separar por tempo sem voltar.",
  "1m": "Boas-vindas (campanha de 30 a 89 dias): agradeça a primeira visita e mostre que a oficina faz muito mais que o primeiro serviço. Sem oferta.",
  "3m": "Revisão (90 a 179 dias): ofereça uma checagem rápida (freios, suspensão, óleo). É barata e abre orçamento.",
  "6m": "Reconquista (180 dias ou mais): “sentimos sua falta”, com um motivo concreto (ex.: alinhamento a cada 6 meses ou 10.000 km).",
};

function ClientesNovosPage() {
  const { role } = useAuth();
  const ehGestao = GESTAO.includes(role ?? "");
  const navigate = useNavigate();
  const { config } = useConfigOficina();
  const ddi = ddiEmpresa(config);
  const fuso = fusoEmpresa(config);
  const saudacao = lerMarketingConfig(config?.marketing_config).pesquisa.saudacao;
  const anoAtual = Number(dataNoFuso(new Date(), fuso).slice(0, 4));
  const [ano, setAno] = useState(anoAtual);
  const [mes, setMes] = useState<number | null>(null);
  const [faixa, setFaixa] = useState<"todos" | "1m" | "3m" | "6m">("todos");
  const [soUmaVez, setSoUmaVez] = useState(true);
  const [publico, setPublico] = useState<"" | "pf" | "pj">("");
  const [soCelular, setSoCelular] = useState(true);
  const [busca, setBusca] = useState("");
  const { data: todos = [], isLoading } = useClientesNovos(ano);
  const { data: regras = [] } = useRegrasRetorno();
  const campanhasNovo = regras.filter((r) => r.tipo === "novo" && r.ativo);
  const [campanhaId, setCampanhaId] = useState<string>("");
  const campanha = campanhasNovo.find((r) => r.id === campanhaId) ?? null;
  const [registrar, setRegistrar] = useState(true);
  const invalidar = useInvalidarRetorno();

  const porMes = useMemo(() => {
    const m = Array.from({ length: 12 }, () => ({ novos: 0, voltaram: 0 }));
    todos.forEach((c) => { const i = Number(c.primeira_visita.slice(5, 7)) - 1; m[i]!.novos++; if (c.visitas >= 2) m[i]!.voltaram++; });
    return m;
  }, [todos]);
  const doPeriodo = useMemo(() => todos.filter((c) => mes == null || Number(c.primeira_visita.slice(5, 7)) === mes + 1), [todos, mes]);
  const lista = useMemo(() => {
    const f = FAIXAS_SEM_VOLTAR.find((x) => x.id === faixa);
    const q = semAcento(busca.trim());
    return doPeriodo.filter((c) => (!f || (naFaixa(c.dias_sem_voltar, f) && (!soUmaVez || c.visitas === 1)))
      && (!publico || (publico === "pj") === (c.tipo_pessoa === "juridica"))
      && (!soCelular || !!telefoneWhatsapp(c.telefone, ddi))
      && (!q || semAcento(c.nome).includes(q) || (c.telefone ?? "").includes(q) || semAcento(c.placa ?? "").includes(q)));
  }, [doPeriodo, faixa, soUmaVez, publico, soCelular, busca, ddi]);
  const resumo = useMemo(() => {
    const um = doPeriodo.filter((c) => c.visitas === 1);
    const voltaram = doPeriodo.length - um.length;
    return {
      novos: doPeriodo.length, voltaram, pct: doPeriodo.length ? Math.round((voltaram / doPeriodo.length) * 100) : 0,
      receita: doPeriodo.reduce((s, c) => s + c.gasto, 0),
      receitaVoltaram: doPeriodo.filter((c) => c.visitas >= 2).reduce((s, c) => s + c.gasto, 0),
      faixas: FAIXAS_SEM_VOLTAR.map((f) => ({ ...f, n: um.filter((c) => naFaixa(c.dias_sem_voltar, f)).length })),
    };
  }, [doPeriodo]);

  const modelo = campanha?.mensagem ?? TIPOS_RETORNO.find((t) => t.id === "novo")!.mensagem;
  const mensagem = (c: ClienteNovo) => montarMensagemRetorno(modelo, {
    nome: c.nome, tipo: c.tipo_pessoa, saudacao, veiculo: c.veiculo, placa: c.placa,
    servico: c.primeiro_servico?.split(", ").find((x) => !/diversos|geral|outros/i.test(x)) ?? null, dias: c.dias_sem_voltar, data: c.ultima_visita, oficina: config?.nome_oficina,
  });
  // FEAT-CRM-002: campanha ligada a modelo aprovado + API oficial conectada → envia direto pelo sistema
  const apiOficial = metaPronta(lerWhatsappConfig(config?.whatsapp_config));
  const { data: modelosMeta = [] } = useModelosMeta(apiOficial);
  const modeloCampanha = campanha ? lerModeloCampanha(campanha.meta_template) : null;
  const enviar = async (c: ClienteNovo) => {
    const tel = telefoneWhatsapp(c.telefone, ddi);
    if (apiOficial && modeloCampanha && campanha) {
      if (!tel) { toast.error("Cliente sem celular válido."); return; }
      const dados = { nome: c.nome, tipo: c.tipo_pessoa, saudacao, veiculo: c.veiculo, placa: c.placa,
        servico: c.primeiro_servico?.split(", ").find((x) => !/diversos|geral|outros/i.test(x)) ?? null, dias: c.dias_sem_voltar, data: c.ultima_visita, oficina: config?.nome_oficina };
      const valores = valoresModelo(modeloCampanha, (v) => montarMensagemRetorno(v, dados));
      const texto = modelosMeta.find((m) => m.nome === modeloCampanha.nome && m.idioma === modeloCampanha.idioma)?.texto ?? null;
      const r = await enviarCampanhaMeta({ modelo: modeloCampanha, textoModelo: texto, telefone: tel, valores, regraId: campanha.id, clienteId: c.cliente_id });
      if (r.ok) { toast.success(`Enviado pela API oficial para ${c.nome}.`); await invalidar(); }
      else toast.error(`A Meta não aceitou: ${r.erro ?? "erro"}`);
      return;
    }
    window.open(`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(mensagem(c))}`, "_blank", "noopener");
    if (campanha && config?.filial_id) {
      const { error } = await supabase.from("marketing_envios").insert({ filial_id: config.filial_id, regra_id: campanha.id, cliente_id: c.cliente_id, acao: "enviado" });
      if (error) toast.error(error.message); else await invalidar();
    }
  };
  const exportar = async () => {
    if (!lista.length) { toast.info("Nenhum cliente no filtro."); return; }
    const nomeFaixa = faixa === "todos" ? "todos" : `sem-voltar-${faixa}`;
    exportarClientesCsv(`clientes-novos-${ano}${mes != null ? `-${String(mes + 1).padStart(2, "0")}` : ""}-${nomeFaixa}.csv`, lista.map((c) => ({ c, mensagem: mensagem(c) })), ddi);
    if (campanha && registrar && config?.filial_id) {
      try {
        const n = await registrarEnviosEmLote(config.filial_id, campanha.id, lista);
        toast.success(`${n} cliente(s) registrados como enviados em "${campanha.nome}". O resultado aparece em Campanhas e retorno.`);
        await invalidar();
      } catch (e) { toast.error((e as Error).message); }
    }
  };
  const criarCampanha = () => {
    const f = FAIXAS_SEM_VOLTAR.find((x) => x.id === faixa) ?? FAIXAS_SEM_VOLTAR[1];
    const nome = `Cliente novo · ${f.rotulo}${publico === "pj" ? " · empresas" : publico === "pf" ? " · pessoa física" : ""}`;
    void navigate({ to: "/marketing/retorno", search: { novo: "novo", dias: f.dias, ate: f.ate ?? undefined, publico: publico || undefined, nome } });
  };

  return (
    <div className="space-y-4">
      <MarketingNav />
      <PageHeader title="Clientes novos" description="Quem veio pela primeira vez, quantos voltaram e quem chamar agora. Envie um por vez pelo WhatsApp ou exporte a lista com a mensagem pronta." />

      {/* período */}
      <div className="flex flex-wrap items-center gap-2" data-testid="cn-periodo">
        <select aria-label="Ano" className="h-8 rounded-md border bg-background px-2 text-sm" value={ano} onChange={(e) => { setAno(Number(e.target.value)); setMes(null); }}>
          {[anoAtual, anoAtual - 1, anoAtual - 2].map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <Button size="sm" variant={mes == null ? "default" : "outline"} className="h-8" onClick={() => setMes(null)}>Ano todo</Button>
        {MESES.map((m, i) => (
          <Button key={m} size="sm" variant={mes === i ? "default" : "outline"} className="h-8 px-2" disabled={!porMes[i]!.novos} onClick={() => setMes(i)} data-testid="cn-mes">
            {m}<span className="ml-1 text-[10px] opacity-70">{porMes[i]!.novos || ""}</span>
          </Button>
        ))}
      </div>

      {/* resumo */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="cn-resumo">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Clientes novos {mes != null ? `em ${MESES[mes]}` : `em ${ano}`}</p><p className="text-2xl font-semibold">{resumo.novos}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Voltaram (2+ visitas)</p><p className="text-2xl font-semibold">{resumo.voltaram} <span className="text-base font-normal text-muted-foreground">· {resumo.pct}%</span></p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Receita desses clientes</p><p className="text-2xl font-semibold">{formatCurrency(resumo.receita)}</p>
          <p className="text-[11px] text-muted-foreground">{resumo.receita ? Math.round((resumo.receitaVoltaram / resumo.receita) * 100) : 0}% veio de quem voltou</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Vieram uma vez e não voltaram há</p>
          <p className="text-sm">{resumo.faixas.map((f) => <span key={f.id} className="mr-3 whitespace-nowrap"><b className="text-lg">{f.n}</b> {f.rotulo}</span>)}</p></CardContent></Card>
      </div>

      {/* filtros rápidos */}
      <Card>
        <CardHeader className="space-y-2 pb-2">
          <div className="flex flex-wrap items-center gap-2" data-testid="cn-faixas">
            <span className="text-sm font-medium">Não voltou há:</span>
            {([{ id: "todos", rotulo: "Todos" }, ...FAIXAS_SEM_VOLTAR] as const).map((f) => (
              <Button key={f.id} size="sm" variant={faixa === f.id ? "default" : "outline"} onClick={() => setFaixa(f.id)} data-testid={`cn-faixa-${f.id}`}>{f.rotulo}</Button>
            ))}
            {faixa !== "todos" && <label className="ml-1 flex items-center gap-1.5 text-xs"><Switch checked={soUmaVez} onCheckedChange={setSoUmaVez} /> só quem veio uma vez</label>}
          </div>
          <p className="rounded-md bg-primary/10 p-2 text-xs" data-testid="cn-estrategia"><b>Abordagem:</b> {ESTRATEGIA[faixa]}</p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1"><Label htmlFor="cn-publico" className="text-xs">Público</Label>
              <select id="cn-publico" className="h-8 rounded-md border bg-background px-2 text-sm" value={publico} onChange={(e) => setPublico(e.target.value as "" | "pf" | "pj")}>
                <option value="">Todos</option><option value="pf">Pessoa física</option><option value="pj">Empresas (frota)</option>
              </select></div>
            <label className="flex items-center gap-1.5 pb-1.5 text-xs"><Switch checked={soCelular} onCheckedChange={setSoCelular} /> só com celular</label>
            <Input className="h-8 w-56" placeholder="Buscar nome, telefone ou placa" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar" />
            <div className="space-y-1"><Label htmlFor="cn-campanha" className="text-xs">Mensagem / campanha</Label>
              <select id="cn-campanha" data-testid="cn-campanha" className="h-8 max-w-64 rounded-md border bg-background px-2 text-sm" value={campanhaId} onChange={(e) => {
                setCampanhaId(e.target.value);
                // a lista passa a mostrar o mesmo público e a mesma faixa da campanha escolhida
                const r = campanhasNovo.find((x) => x.id === e.target.value);
                if (r) {
                  const f = FAIXAS_SEM_VOLTAR.find((x) => x.dias === r.dias && (x.ate ?? null) === (r.dias_max ?? null));
                  setFaixa(f ? f.id : "todos");
                  setPublico(r.publico ?? "");
                }
              }}>
                <option value="">Mensagem padrão (sem registrar)</option>
                {campanhasNovo.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
              </select></div>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {campanha && <label className="flex items-center gap-1.5 text-xs"><Switch checked={registrar} onCheckedChange={setRegistrar} /> registrar exportados como enviados</label>}
              <Button size="sm" variant="outline" onClick={() => void exportar()} data-testid="cn-exportar"><Download className="mr-1 size-4" /> Exportar {lista.length} (CSV)</Button>
              {ehGestao && <Button size="sm" onClick={criarCampanha} data-testid="cn-criar-campanha"><Plus className="mr-1 size-4" /> Criar campanha com este filtro</Button>}
            </div>
          </div>
          {!campanha && <p className="text-[11px] text-muted-foreground">Escolha uma campanha de “Cliente novo” para usar a mensagem dela e registrar os envios: assim o resultado (quem voltou e quanto gastou) aparece em <Link to="/marketing/retorno" className="underline">Campanhas e retorno</Link>.</p>}
        </CardHeader>
        <CardContent>
          <div className="divide-y rounded-md border" data-testid="cn-lista">
            {isLoading && <p className="p-3 text-sm text-muted-foreground">Carregando…</p>}
            {!isLoading && lista.length === 0 && <p className="p-3 text-sm text-muted-foreground">Nenhum cliente neste filtro.</p>}
            {lista.slice(0, 300).map((c) => (
              <div key={c.cliente_id} className="flex flex-wrap items-center gap-2 p-2.5 text-sm" data-testid="cn-item">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    <Link to="/clientes/$id" params={{ id: c.cliente_id }} className="hover:underline">{c.nome}</Link>
                    {c.tipo_pessoa === "juridica" && <span className="ml-1.5 rounded-full bg-info-strong/15 px-1.5 text-[10px] text-info-soft">empresa</span>}
                    {c.nps != null && <span className={`ml-1.5 inline-flex items-center gap-0.5 rounded-full px-1.5 text-[10px] ${c.nps >= 9 ? "bg-success-strong/15 text-success-soft" : c.nps >= 7 ? "bg-warning-strong/15 text-warning-soft" : "bg-danger-strong/15 text-danger-soft"}`}><Star className="size-2.5" />NPS {c.nps}</span>}
                    <span className="font-normal text-muted-foreground"> · {c.telefone ?? "sem telefone"}{c.placa ? ` · ${c.placa} ${c.veiculo ?? ""}` : ""}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    1ª visita {br(c.primeira_visita)}{c.primeiro_servico ? ` (${c.primeiro_servico.split(", ").slice(0, 2).join(", ")})` : ""} · {c.visitas} visita(s) · {formatCurrency(c.gasto)} ·
                    {" "}<span className={c.dias_sem_voltar >= 180 ? "text-warning-soft" : ""}>sem voltar há {c.dias_sem_voltar} dias</span>
                    {c.ultimo_contato && <> · último contato {br(c.ultimo_contato)}</>}
                  </p>
                </div>
                <Button size="sm" onClick={() => void enviar(c)} data-testid="cn-enviar"><MessageCircle className="mr-1 size-4" /> {apiOficial && modeloCampanha ? "Enviar (API oficial)" : "WhatsApp"}</Button>
              </div>
            ))}
          </div>
          {lista.length > 300 && <p className="mt-1 text-xs text-muted-foreground">Mostrando 300 de {lista.length}. A exportação leva todos.</p>}
          <p className="mt-2 text-[11px] text-muted-foreground">
            Cliente novo = primeira OS na oficina dentro do período. Clientes atendidos antes do início do histórico no sistema aparecem como novos na primeira OS registrada.
            A nota NPS vem da pesquisa de satisfação; o último contato, das campanhas.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
