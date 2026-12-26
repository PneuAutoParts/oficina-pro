// Configurações > WhatsApp: a empresa escolhe COMO conecta o WhatsApp.
//  - FEAT-CRM-002: API oficial da Meta (WhatsApp Business Platform / Cloud API) — recomendada;
//  - FEAT-CRM-001: WAHA (WhatsApp HTTP API, auto-hospedado).
// Chaves ficam no Supabase Vault (whatsapp_definir_segredo): a tela grava, nunca lê de volta. Só super_admin/gerencial grava chaves.
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, BadgeCheck, BookOpen, CheckCircle2, Copy, KeyRound, Loader2, PlugZap, RefreshCw, Save, ShieldCheck, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { chamarMeta, lerWhatsappConfig, useModelosMeta, type ProvedorWA } from "@/hooks/useWhatsapp";
import { SUPABASE_URL, supabase } from "@/lib/supabase";
import { ddiEmpresa } from "@/lib/compartilhar";

export const Route = createFileRoute("/_app/configuracoes/whatsapp")({ component: ConfigWhatsappPage });

const EVENTOS = "message.any,message.ack,session.status";
const dt = (s: string | null) => (s ? new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
function gerarChave(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

function ConexaoWaha() {
  const { role } = useAuth();
  const podeChaves = role === "super_admin" || role === "gerencial";
  const { config, update } = useConfigOficina();
  const wa = lerWhatsappConfig(config?.whatsapp_config);
  const ddi = ddiEmpresa(config); // código do país da empresa (Configurações > Oficina)
  const [url, setUrl] = useState<string | null>(null);
  const [sessao, setSessao] = useState<string | null>(null);
  const [numero, setNumero] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [chaveNova, setChaveNova] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [gravandoChave, setGravandoChave] = useState(false);

  const vUrl = url ?? wa.waha_url, vSessao = sessao ?? wa.sessao, vNumero = numero ?? wa.numero;
  const webhook = config?.filial_id ? `${SUPABASE_URL}/functions/v1/whatsapp-webhook?f=${config.filial_id}` : "";
  const conectado = wa.status === "WORKING";

  const salvar = async () => {
    const u = vUrl.trim().replace(/\/+$/, "");
    if (u && !/^https:\/\/[a-z0-9.-]+(:\d+)?(\/.*)?$/i.test(u)) { toast.error("O endereço do WAHA precisa começar com https:// (use HTTPS)."); return; }
    const n = vNumero.replace(/\D/g, "");
    if (n && !(n.startsWith(ddi) && n.length - ddi.length >= 6 && n.length <= 15) || (n && ddi === "55" && !/^55\d{10,11}$/.test(n))) {
      toast.error(`Número com o código do país (${ddi}) na frente${ddi === "55" ? ", ex.: 5511999998888" : ""}.`); return;
    }
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(vSessao.trim())) { toast.error("Nome da sessão: letras, números, - ou _."); return; }
    setSalvando(true);
    try {
      const atual = (config?.whatsapp_config && typeof config.whatsapp_config === "object" ? config.whatsapp_config : {}) as Record<string, unknown>;
      await update({ whatsapp_config: { ...atual, waha_url: u, sessao: vSessao.trim(), numero: n } });
      setUrl(null); setSessao(null); setNumero(null);
      toast.success("Dados do WhatsApp salvos.");
    } catch (e) { toast.error((e as Error).message); } finally { setSalvando(false); }
  };

  const definir = async (tipo: "waha_hmac" | "waha_api_key", valor: string) => {
    setGravandoChave(true);
    const { error } = await supabase.rpc("whatsapp_definir_segredo", { p_tipo: tipo, p_valor: valor });
    setGravandoChave(false);
    if (error) { toast.error(error.message); return false; }
    return true;
  };
  const gerarAssinatura = async () => {
    if (wa.waha_hmac_definida_em && !window.confirm("Gerar uma nova chave invalida a anterior: o WAHA precisa ser atualizado com a nova. Continuar?")) return;
    const k = gerarChave();
    if (await definir("waha_hmac", k)) { setChaveNova(k); toast.success("Chave gerada. Copie agora: ela não aparece de novo."); }
  };
  const copiar = async (t: string, o = "Copiado.") => { await navigator.clipboard.writeText(t); toast.success(o); };
  const blocoEnv = chaveNova ? `WHATSAPP_HOOK_URL=${webhook}\nWHATSAPP_HOOK_EVENTS=${EVENTOS}\nWHATSAPP_HOOK_HMAC_KEY=${chaveNova}` : "";

  return (
    <div className="space-y-4" data-testid="wa-waha">

      <Card data-testid="wa-status">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          {conectado ? <Wifi className="size-6 text-success" /> : <WifiOff className="size-6 text-muted-foreground" />}
          <div>
            <p className="font-medium">{conectado ? "Conectado" : wa.status ? `Status: ${wa.status}` : "Ainda sem contato do WAHA"}</p>
            <p className="text-xs text-muted-foreground">
              {wa.status_em ? `Último aviso do WAHA: ${dt(wa.status_em)}` : "O status aparece aqui quando o WAHA mandar o primeiro evento para o webhook."}
              {wa.conectado_como ? ` · número ${wa.conectado_como.replace(/@.*/, "")}` : ""}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">1. Instância do WAHA</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-3">
              <Label htmlFor="wa-url">Endereço do WAHA (HTTPS)</Label>
              <Input id="wa-url" placeholder="https://waha.suaoficina.com.br" value={vUrl} onChange={(e) => setUrl(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wa-sessao">Nome da sessão</Label>
              <Input id="wa-sessao" value={vSessao} onChange={(e) => setSessao(e.target.value)} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="wa-numero">Número do WhatsApp da oficina</Label>
              <Input id="wa-numero" placeholder={ddi === "55" ? "5511999998888" : `${ddi}…`} inputMode="numeric" value={vNumero} onChange={(e) => setNumero(e.target.value)} />
              <p className="text-[11px] text-muted-foreground">Usado nos links rastreáveis (CRM &gt; Origem dos contatos).</p>
            </div>
          </div>
          <Button onClick={salvar} disabled={salvando}>{salvando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Save className="mr-1 size-4" />} Salvar</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="size-4" /> 2. Webhook assinado (o WAHA avisa o sistema)</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="space-y-1">
            <Label>URL do webhook</Label>
            <div className="flex gap-2">
              <Input readOnly value={webhook} className="font-mono text-xs" data-testid="wa-webhook-url" />
              <Button variant="outline" onClick={() => copiar(webhook, "URL copiada.")}><Copy className="size-4" /></Button>
            </div>
            <p className="text-xs text-muted-foreground">Eventos: <code>{EVENTOS}</code>. Toda chamada precisa vir assinada (HMAC-SHA512); sem a chave certa o sistema recusa.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {podeChaves
              ? <Button onClick={gerarAssinatura} disabled={gravandoChave} data-testid="wa-gerar-chave"><KeyRound className="mr-1 size-4" /> {wa.waha_hmac_definida_em ? "Gerar nova chave de assinatura" : "Gerar chave de assinatura"}</Button>
              : <span className="text-xs text-muted-foreground">Só a gerência (super admin / gerencial) gera as chaves.</span>}
            {wa.waha_hmac_definida_em && <span className="flex items-center gap-1 text-xs text-muted-foreground"><CheckCircle2 className="size-3.5 text-success" /> chave definida em {dt(wa.waha_hmac_definida_em)}</span>}
          </div>
          {chaveNova && (
            <div className="space-y-2 rounded-md border border-warning-strong/50 bg-warning-strong/10 p-3" data-testid="wa-chave-nova">
              <p className="font-medium">Copie agora e coloque no WAHA. Esta chave não aparece de novo.</p>
              <pre className="overflow-x-auto whitespace-pre rounded bg-background p-2 text-xs">{blocoEnv}</pre>
              <Button size="sm" variant="outline" onClick={() => copiar(blocoEnv, "Configuração copiada.")}><Copy className="mr-1 size-3.5" /> Copiar as 3 linhas</Button>
              <p className="text-xs text-muted-foreground">No WAHA: variáveis de ambiente do contêiner (valem para todas as sessões) ou, na sessão, webhook com essa URL, esses eventos e “HMAC key”.</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">3. Chave da API do WAHA (para enviar mensagens pelo sistema)</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-muted-foreground">É a <code>WAHA_API_KEY</code> configurada no servidor do WAHA. Fica guardada no cofre do banco e só o servidor usa. Será usada no envio pelo sistema (próxima fase).</p>
          {podeChaves ? (
            <div className="flex gap-2">
              <Input type="password" autoComplete="off" placeholder={wa.waha_api_key_definida_em ? "•••••••• (definida — digite para trocar)" : "Cole a chave da API"} value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
              <Button disabled={gravandoChave || apiKey.trim().length < 16}
                onClick={async () => { if (await definir("waha_api_key", apiKey.trim())) { setApiKey(""); toast.success("Chave da API guardada."); } }}>Guardar</Button>
            </div>
          ) : <p className="text-xs text-muted-foreground">Só a gerência grava esta chave.</p>}
          {wa.waha_api_key_definida_em && <p className="flex items-center gap-1 text-xs text-muted-foreground"><CheckCircle2 className="size-3.5 text-success" /> definida em {dt(wa.waha_api_key_definida_em)}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Segurança</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>• O WAHA deve ficar atrás de HTTPS e com <code>WAHA_API_KEY</code> e senha no painel (dashboard/swagger) ligadas.</p>
          <p>• As mensagens ficam no banco da oficina e só gestão e atendentes da filial veem (o mecânico e o financeiro não).</p>
          <p>• Não é a API oficial da Meta: o WhatsApp pode restringir números que fazem disparos em massa. Use envios espaçados.</p>
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Página: escolha da conexão
function ConfigWhatsappPage() {
  const { role } = useAuth();
  const podeChaves = role === "super_admin" || role === "gerencial";
  const { config, update } = useConfigOficina();
  const wa = lerWhatsappConfig(config?.whatsapp_config);
  const [escolha, setEscolha] = useState<ProvedorWA | null>(null);
  const provedor: ProvedorWA = escolha ?? wa.provedor ?? "meta";
  const salvarProvedor = async (p: ProvedorWA) => {
    setEscolha(p);
    if (!podeChaves) return;
    const atual = (config?.whatsapp_config && typeof config.whatsapp_config === "object" ? config.whatsapp_config : {}) as Record<string, unknown>;
    try { await update({ whatsapp_config: { ...atual, provedor: p } }); toast.success(p === "meta" ? "Conexão: API oficial da Meta." : "Conexão: WAHA."); }
    catch (e) { toast.error((e as Error).message); }
  };
  const OPCOES: Array<{ id: ProvedorWA; titulo: string; texto: string; selo?: string }> = [
    { id: "meta", titulo: "API oficial da Meta", selo: "recomendada",
      texto: "WhatsApp Business Platform (Cloud API). Sem risco de bloqueio por usar ferramenta não oficial, modelos aprovados para campanhas, status de entrega e lida, anúncios identificados. Mensagens de campanha (modelos) são cobradas pela Meta." },
    { id: "waha", titulo: "WAHA (auto-hospedado)",
      texto: "Usa o WhatsApp do celular por um servidor próprio (VPS). Sem cobrança por mensagem, mas não é oficial: o número pode ser restringido em envios em massa." },
  ];
  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-10">
      <PageHeader title="WhatsApp" description="Conecte o WhatsApp da oficina para receber e responder as conversas no sistema, identificar a origem dos contatos e enviar as campanhas."
        action={<Button asChild variant="outline"><Link to="/crm/manual"><BookOpen className="mr-1 size-4" /> Manual de uso e conexão</Link></Button>} />
      <div className="grid gap-3 md:grid-cols-2" data-testid="wa-provedor">
        {OPCOES.map((o) => (
          <button key={o.id} type="button" onClick={() => void salvarProvedor(o.id)} data-testid={`wa-provedor-${o.id}`}
            className={`rounded-lg border p-4 text-left transition-colors ${provedor === o.id ? "border-primary bg-primary/10" : "hover:bg-muted"}`}>
            <p className="flex items-center gap-2 font-medium">
              <span className={`inline-block size-3.5 rounded-full border-2 ${provedor === o.id ? "border-primary bg-primary" : "border-muted-foreground"}`} />
              {o.titulo}{o.selo && <span className="rounded-full bg-success-strong/15 px-2 text-[11px] text-success-soft">{o.selo}</span>}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{o.texto}</p>
          </button>
        ))}
      </div>
      {!podeChaves && <p className="text-xs text-muted-foreground">Só a gerência (super admin / gerencial) troca a conexão e grava as chaves.</p>}
      {provedor === "meta" ? <ConexaoMeta /> : <ConexaoWaha />}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// FEAT-CRM-002 — API oficial da Meta: passo a passo dentro da tela
const QUALIDADE: Record<string, string> = { GREEN: "alta (verde)", YELLOW: "média (amarela)", RED: "baixa (vermelha)", UNKNOWN: "ainda sem avaliação" };
/** TIER_1K → "1.000 clientes por dia"; TIER_UNLIMITED → "sem limite" */
const limiteMeta = (t: string) => {
  if (/UNLIMITED/i.test(t)) return "sem limite";
  const m = t.match(/TIER_(\d+)(K|M)?/i);
  if (!m) return t;
  const n = Number(m[1]) * (m[2]?.toUpperCase() === "M" ? 1_000_000 : m[2] ? 1000 : 1);
  return `${n.toLocaleString("pt-BR")} clientes por dia`;
};
function ConexaoMeta() {
  const { role } = useAuth();
  const podeChaves = role === "super_admin" || role === "gerencial";
  const { config, update } = useConfigOficina();
  const qc = useQueryClient();
  const wa = lerWhatsappConfig(config?.whatsapp_config);
  const [phoneId, setPhoneId] = useState<string | null>(null);
  const [wabaId, setWabaId] = useState<string | null>(null);
  const [versao, setVersao] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [verifyNovo, setVerifyNovo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const vPhone = phoneId ?? wa.meta_phone_number_id, vWaba = wabaId ?? wa.meta_waba_id, vVersao = versao ?? wa.meta_api_versao;
  const webhook = config?.filial_id ? `${SUPABASE_URL}/functions/v1/whatsapp-meta?f=${config.filial_id}` : "";
  const conectado = wa.meta_status === "CONECTADO";
  const modelos = useModelosMeta(conectado && !!wa.meta_waba_id);

  const copiar = async (t: string, o = "Copiado.") => { await navigator.clipboard.writeText(t); toast.success(o); };
  const salvarIds = async () => {
    const p = vPhone.trim(), w = vWaba.trim(), v = vVersao.trim();
    if (p && !/^\d{6,25}$/.test(p)) { toast.error("ID do número: só números (copie em WhatsApp > Configuração da API)."); return; }
    if (w && !/^\d{6,25}$/.test(w)) { toast.error("ID da conta do WhatsApp Business: só números."); return; }
    if (!/^v\d{2}\.\d$/.test(v)) { toast.error("Versão da API no formato v23.0."); return; }
    setOcupado("ids");
    try {
      const atual = (config?.whatsapp_config && typeof config.whatsapp_config === "object" ? config.whatsapp_config : {}) as Record<string, unknown>;
      await update({ whatsapp_config: { ...atual, provedor: "meta", meta_phone_number_id: p, meta_waba_id: w, meta_api_versao: v } });
      setPhoneId(null); setWabaId(null); setVersao(null);
      toast.success("IDs salvos.");
    } catch (e) { toast.error((e as Error).message); } finally { setOcupado(null); }
  };
  const definir = async (tipo: "meta_token" | "meta_app_secret" | "meta_verify_token", valor: string) => {
    setOcupado(tipo);
    const { error } = await supabase.rpc("whatsapp_definir_segredo", { p_tipo: tipo, p_valor: valor });
    setOcupado(null);
    if (error) { toast.error(error.message); return false; }
    await qc.invalidateQueries({ queryKey: ["config_oficina"] });
    return true;
  };
  const gerarVerify = async () => {
    if (wa.meta_verify_token_definida_em && !window.confirm("Gerar um novo token de verificação? Será preciso colar o novo no painel da Meta.")) return;
    const k = gerarChave();
    if (await definir("meta_verify_token", k)) { setVerifyNovo(k); toast.success("Token de verificação gerado. Copie agora: ele não aparece de novo."); }
  };
  const testar = async () => {
    setOcupado("testar");
    const r = await chamarMeta("testar");
    setOcupado(null);
    await qc.invalidateQueries({ queryKey: ["config_oficina"] });
    if (r.ok) { toast.success(`Conectado: ${String(r["meta_nome_verificado"] ?? "")} ${String(r["meta_numero_exibicao"] ?? "")}`); void modelos.refetch(); }
    else toast.error(`A Meta respondeu: ${r.erro ?? "erro"}`);
  };
  const ok = (v: string | null) => (v ? <span className="flex items-center gap-1 text-xs text-success"><CheckCircle2 className="size-3.5" /> {dt(v)}</span> : <span className="text-xs text-muted-foreground">pendente</span>);

  return (
    <div className="space-y-4" data-testid="wa-meta">
      <Card data-testid="wa-meta-status">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          {conectado ? <BadgeCheck className="size-7 text-success-strong" /> : wa.meta_status === "ERRO" ? <AlertTriangle className="size-7 text-warning" /> : <PlugZap className="size-7 text-muted-foreground" />}
          <div className="flex-1">
            <p className="font-medium">{conectado ? `Conectado · ${wa.meta_nome_verificado ?? ""} ${wa.meta_numero_exibicao ?? ""}` : wa.meta_status === "ERRO" ? "A Meta recusou a conexão" : "Ainda não conectado"}</p>
            <p className="text-xs text-muted-foreground">
              {conectado ? <>Qualidade do número: <b className={wa.meta_qualidade === "GREEN" ? "text-success" : wa.meta_qualidade === "YELLOW" ? "text-warning-soft" : wa.meta_qualidade === "RED" ? "text-danger" : ""}>{QUALIDADE[wa.meta_qualidade ?? ""] ?? wa.meta_qualidade ?? "—"}</b>{wa.meta_limite ? ` · limite: ${limiteMeta(wa.meta_limite)}` : ""} · testado em {dt(wa.meta_status_em)}</> : wa.meta_erro ?? "Siga os passos abaixo e clique em “Testar conexão”."}
              {wa.meta_ultimo_evento_em && <> · último evento recebido {dt(wa.meta_ultimo_evento_em)}</>}
            </p>
          </div>
          {podeChaves && <Button onClick={() => void testar()} disabled={ocupado === "testar"} data-testid="wa-meta-testar">
            {ocupado === "testar" ? <Loader2 className="mr-1 size-4 animate-spin" /> : <RefreshCw className="mr-1 size-4" />} Testar conexão</Button>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">1. IDs do número e da conta (painel da Meta &gt; WhatsApp &gt; Configuração da API)</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1"><Label htmlFor="meta-phone">ID do número de telefone</Label>
              <Input id="meta-phone" inputMode="numeric" placeholder="Phone number ID" value={vPhone} onChange={(e) => setPhoneId(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="meta-waba">ID da conta do WhatsApp Business</Label>
              <Input id="meta-waba" inputMode="numeric" placeholder="WhatsApp Business Account ID" value={vWaba} onChange={(e) => setWabaId(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="meta-versao">Versão da API</Label>
              <Input id="meta-versao" value={vVersao} onChange={(e) => setVersao(e.target.value)} /></div>
          </div>
          {podeChaves && <Button onClick={() => void salvarIds()} disabled={ocupado === "ids"}><Save className="mr-1 size-4" /> Salvar IDs</Button>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><KeyRound className="size-4" /> 2. Token de acesso permanente</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-muted-foreground">Gerado em Configurações do negócio &gt; Usuários do sistema, com as permissões <code>whatsapp_business_messaging</code> e <code>whatsapp_business_management</code>. Não use o token temporário de 24 h. Fica no cofre do banco; só o servidor usa.</p>
          {podeChaves ? (
            <div className="flex gap-2">
              <Input type="password" autoComplete="off" placeholder={wa.meta_token_definida_em ? "•••••••• (definido — cole para trocar)" : "Cole o token (começa com EAA…)"} value={token} onChange={(e) => setToken(e.target.value)} data-testid="meta-token" />
              <Button disabled={!!ocupado || token.trim().length < 16} onClick={async () => { if (await definir("meta_token", token.trim())) { setToken(""); toast.success("Token guardado. Agora clique em Testar conexão."); } }}>Guardar</Button>
            </div>
          ) : null}
          <div className="flex items-center gap-2"><span className="text-xs">Token:</span>{ok(wa.meta_token_definida_em)}</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="size-4" /> 3. Webhook (a Meta avisa o sistema de cada mensagem)</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="space-y-1">
            <Label>URL de retorno (Callback URL)</Label>
            <div className="flex gap-2">
              <Input readOnly value={webhook} aria-label="URL do webhook" className="font-mono text-xs" data-testid="meta-webhook-url" />
              <Button variant="outline" aria-label="Copiar a URL do webhook" onClick={() => void copiar(webhook, "URL copiada.")}><Copy className="size-4" /></Button>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Token de verificação (Verify token)</Label>
            <div className="flex flex-wrap items-center gap-2">
              {podeChaves && <Button variant="outline" onClick={() => void gerarVerify()} disabled={!!ocupado} data-testid="meta-gerar-verify"><KeyRound className="mr-1 size-4" /> {wa.meta_verify_token_definida_em ? "Gerar novo" : "Gerar token de verificação"}</Button>}
              {ok(wa.meta_verify_token_definida_em)}
            </div>
            {verifyNovo && (
              <div className="flex gap-2 rounded-md border border-warning-strong/50 bg-warning-strong/10 p-2" data-testid="meta-verify-novo">
                <Input readOnly value={verifyNovo} className="font-mono text-xs" />
                <Button size="sm" variant="outline" onClick={() => void copiar(verifyNovo, "Token copiado.")}><Copy className="size-3.5" /></Button>
              </div>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="meta-secret">Chave secreta do aplicativo (App Secret)</Label>
            <p className="text-xs text-muted-foreground">Painel da Meta &gt; seu aplicativo &gt; Configurações do app &gt; Básico &gt; “Chave secreta do aplicativo”. É com ela que o sistema confere que cada aviso veio mesmo da Meta.</p>
            {podeChaves && (
              <div className="flex gap-2">
                <Input id="meta-secret" type="password" autoComplete="off" placeholder={wa.meta_app_secret_definida_em ? "•••••••• (definida — cole para trocar)" : "Cole a chave secreta"} value={appSecret} onChange={(e) => setAppSecret(e.target.value)} />
                <Button disabled={!!ocupado || appSecret.trim().length < 16} onClick={async () => { if (await definir("meta_app_secret", appSecret.trim())) { setAppSecret(""); toast.success("Chave secreta guardada."); } }}>Guardar</Button>
              </div>
            )}
            {ok(wa.meta_app_secret_definida_em)}
          </div>
          <div className="rounded-md bg-muted/40 p-2 text-xs">
            No painel da Meta (WhatsApp &gt; Configuração &gt; Webhook): cole a URL e o token de verificação, clique em <b>Verificar e salvar</b> e assine o campo <b>messages</b>.
            <span className="ml-1">Webhook verificado: </span>{wa.meta_webhook_verificado_em ? <b className="text-success">sim, {dt(wa.meta_webhook_verificado_em)}</b> : <b>ainda não</b>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">4. Modelos de mensagem aprovados (para campanhas)</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-muted-foreground">Fora da janela de 24 h (o cliente não falou com a oficina no último dia), a Meta só deixa enviar <b>modelos aprovados</b>. Crie-os no Gerenciador do WhatsApp; depois ligue cada campanha a um modelo em Marketing &gt; Campanhas e retorno.</p>
          {!conectado && <p className="text-xs text-muted-foreground">Aparecem aqui depois do teste de conexão (e com o ID da conta preenchido).</p>}
          {modelos.isError && <p className="text-xs text-warning-soft">{(modelos.error as Error).message}</p>}
          {modelos.data && (
            <div className="divide-y rounded-md border" data-testid="meta-modelos">
              {modelos.data.length === 0 && <p className="p-2 text-xs text-muted-foreground">Nenhum modelo na conta ainda.</p>}
              {modelos.data.map((m) => (
                <div key={`${m.nome}-${m.idioma}`} className="p-2">
                  <p className="text-sm font-medium">{m.nome} <span className="text-xs font-normal text-muted-foreground">· {m.idioma} · {m.categoria}</span>
                    <span className={`ml-2 rounded-full px-1.5 text-[10px] ${m.status === "APPROVED" ? "bg-success-strong/15 text-success-soft" : "bg-warning-strong/15 text-warning-soft"}`}>{m.status === "APPROVED" ? "aprovado" : m.status.toLowerCase()}</span></p>
                  <p className="text-xs text-muted-foreground">{m.texto}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Segurança e regras da Meta</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>• Token, chave secreta e token de verificação ficam no cofre do banco; a tela grava, mas nunca mostra de volta.</p>
          <p>• Cada aviso da Meta é conferido pela assinatura (X-Hub-Signature-256); aviso sem a assinatura certa é recusado.</p>
          <p>• Envie só para quem aceitou receber mensagens da oficina, respeite quem pedir para sair e acompanhe a <b>qualidade do número</b> no status acima.</p>
        </CardContent>
      </Card>
    </div>
  );
}
