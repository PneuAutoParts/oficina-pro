// FEAT-CRM-001 · CRM-1 — conexão com o WAHA (WhatsApp HTTP API auto-hospedado): dados da instância, webhook assinado e chaves.
// Chaves ficam no Supabase Vault (whatsapp_definir_segredo): a tela grava, nunca lê de volta. Só super_admin/gerencial grava chaves.
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Copy, KeyRound, Loader2, Save, ShieldCheck, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { lerWhatsappConfig } from "@/hooks/useWhatsapp";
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

function ConfigWhatsappPage() {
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
    <div className="mx-auto max-w-4xl space-y-4 pb-10">
      <PageHeader title="WhatsApp (WAHA)" description="Conecte o WhatsApp da oficina pelo WAHA para receber as conversas no sistema em tempo real e identificar a origem dos contatos." />

      <Card data-testid="wa-status">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          {conectado ? <Wifi className="size-6 text-emerald-600" /> : <WifiOff className="size-6 text-muted-foreground" />}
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
            {wa.waha_hmac_definida_em && <span className="flex items-center gap-1 text-xs text-muted-foreground"><CheckCircle2 className="size-3.5 text-emerald-600" /> chave definida em {dt(wa.waha_hmac_definida_em)}</span>}
          </div>
          {chaveNova && (
            <div className="space-y-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3" data-testid="wa-chave-nova">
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
          {wa.waha_api_key_definida_em && <p className="flex items-center gap-1 text-xs text-muted-foreground"><CheckCircle2 className="size-3.5 text-emerald-600" /> definida em {dt(wa.waha_api_key_definida_em)}</p>}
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
