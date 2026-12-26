// FEAT-MKT-001 — Configurações > Marketing: links opcionais (Google, site, redes) e pesquisa de satisfação pós-serviço.
// Grava config_oficina.marketing_config (migration 051). Cada empresa configura a sua.
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { MARKETING_PADRAO, MENSAGEM_PADRAO, MODOS_SAUDACAO, VARIAVEIS, lerMarketingConfig, montarMensagem, type MarketingConfig, type ModoSaudacao } from "@/lib/marketing";

export const Route = createFileRoute("/_app/configuracoes/marketing")({ component: ConfigMarketingPage });

const LINKS: Array<{ k: keyof MarketingConfig["links"]; nome: string; ph: string; ajuda?: string }> = [
  { k: "google", nome: "Avaliação no Google", ph: "https://g.page/r/…/review", ajuda: "No Perfil da Empresa no Google: “Pedir avaliações” → copiar o link." },
  { k: "site", nome: "Site da oficina", ph: "https://www.suaoficina.com.br" },
  { k: "instagram", nome: "Instagram", ph: "https://instagram.com/suaoficina" },
  { k: "facebook", nome: "Facebook", ph: "https://facebook.com/suaoficina" },
];

function ConfigMarketingPage() {
  const { config, update } = useConfigOficina();
  const [m, setM] = useState<MarketingConfig>(MARKETING_PADRAO);
  const [alterado, setAlterado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { if (config) setM(lerMarketingConfig(config.marketing_config)); }, [config]);

  const link = (k: keyof MarketingConfig["links"], v: string) => { setM({ ...m, links: { ...m.links, [k]: v } }); setAlterado(true); };
  const pesq = (p: Partial<MarketingConfig["pesquisa"]>) => { setM({ ...m, pesquisa: { ...m.pesquisa, ...p } }); setAlterado(true); };

  const salvar = async () => {
    for (const l of LINKS) {
      const v = m.links[l.k].trim();
      if (v && !/^https:\/\/\S{4,300}$/i.test(v)) { toast.error(`${l.nome}: o link precisa começar com https://`); return; }
    }
    if (!m.pesquisa.mensagem.includes("{link}")) { toast.error("A mensagem precisa ter {link} (o link da pesquisa)."); return; }
    setSalvando(true);
    try {
      await update({ marketing_config: { links: Object.fromEntries(LINKS.map((l) => [l.k, m.links[l.k].trim()])), pesquisa: { ...m.pesquisa, mensagem: m.pesquisa.mensagem.slice(0, 600) } } });
      setAlterado(false);
      toast.success("Configuração de marketing salva.");
    } catch (e) { toast.error((e as Error).message); } finally { setSalvando(false); }
  };

  const exemplo = montarMensagem(m.pesquisa.mensagem, { nome: "MARIA APARECIDA SILVA", saudacao: m.pesquisa.saudacao, veiculo: "FIAT DUCATO", placa: "ABC1D23", os: "OS-2026-0012", oficina: config?.nome_oficina ?? "Oficina", link: `${typeof window !== "undefined" ? window.location.origin : ""}/avaliacao/…` });

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-10">
      <PageHeader title="Marketing" description="Links da oficina e pesquisa de satisfação pós-serviço. Veja o manual em Marketing > Como funciona." />
      <div className="flex flex-wrap gap-2">
        <Button onClick={salvar} disabled={salvando || !alterado} data-testid="mkt-salvar">{salvando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Save className="mr-1 size-4" />} Salvar</Button>
        <Button asChild variant="outline"><Link to="/marketing/como-funciona">Como funciona (manual)</Link></Button>
        {alterado && <span className="self-center text-xs text-warning">Alterações não salvas</span>}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Links (todos opcionais)</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {LINKS.map((l) => (
            <div key={l.k} className="space-y-1">
              <Label htmlFor={`mkt-${l.k}`}>{l.nome}</Label>
              <Input id={`mkt-${l.k}`} placeholder={l.ph} value={m.links[l.k]} onChange={(e) => link(l.k, e.target.value)} />
              {l.ajuda && <p className="text-[11px] text-muted-foreground">{l.ajuda}</p>}
            </div>
          ))}
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Depois de responder a pesquisa, o cliente vê os botões “Avaliar no Google” e “Conhecer nosso site” — para todos, independentemente da nota (regra do Google).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Pesquisa de satisfação pós-serviço</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-center justify-between gap-3 rounded-md border p-2 text-sm">
            <span>Criar a pesquisa quando a OS for concluída ou faturada</span>
            <Switch checked={m.pesquisa.ativa} onCheckedChange={(v) => pesq({ ativa: v })} data-testid="mkt-ativa" />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-3 rounded-md border p-2 text-sm">
              <span>Perguntar facilidade (CES)</span><Switch checked={m.pesquisa.perguntar_ces} onCheckedChange={(v) => pesq({ perguntar_ces: v })} />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-md border p-2 text-sm">
              <span>Notas de atendimento, prazo, preço e qualidade</span><Switch checked={m.pesquisa.perguntar_aspectos} onCheckedChange={(v) => pesq({ perguntar_aspectos: v })} />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Label htmlFor="mkt-intervalo">Não repetir para o mesmo cliente por</Label>
            <Input id="mkt-intervalo" type="number" min={0} max={365} className="h-8 w-20" value={m.pesquisa.intervalo_dias}
              onChange={(e) => pesq({ intervalo_dias: Math.min(365, Math.max(0, Number(e.target.value) || 0)) })} />
            <span>dias</span>
          </div>
          <div className="space-y-2 rounded-md border p-3" data-testid="mkt-saudacao">
            <p className="text-sm font-medium">Como chamar o cliente</p>
            <select aria-label="Como chamar o cliente" className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={m.pesquisa.saudacao.modo}
              onChange={(e) => pesq({ saudacao: { ...m.pesquisa.saudacao, modo: e.target.value as ModoSaudacao } })}>
              {MODOS_SAUDACAO.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </select>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex items-center justify-between gap-3 text-sm"><span>Iniciais maiúsculas (MARIA → Maria)</span>
                <Switch checked={m.pesquisa.saudacao.iniciais} onCheckedChange={(v) => pesq({ saudacao: { ...m.pesquisa.saudacao, iniciais: v } })} /></label>
              <label className="flex items-center justify-between gap-3 text-sm"><span>Empresa: usar o nome sem LTDA/ME (também quando o cadastro está como pessoa física)</span>
                <Switch checked={m.pesquisa.saudacao.detectar_empresa} onCheckedChange={(v) => pesq({ saudacao: { ...m.pesquisa.saudacao, detectar_empresa: v } })} /></label>
            </div>
            <p className="text-[11px] text-muted-foreground">Vale para a mensagem e para a página da pesquisa. Cliente cadastrado como pessoa jurídica é sempre chamado pelo nome da empresa.</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="mkt-msg">Mensagem do WhatsApp</Label>
            <Textarea id="mkt-msg" rows={3} maxLength={600} value={m.pesquisa.mensagem} onChange={(e) => pesq({ mensagem: e.target.value })} />
            <p className="text-[11px] text-muted-foreground">Variáveis: {VARIAVEIS.map((v) => `${v.v} (${v.d})`).join(" · ")}</p>
            <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => pesq({ mensagem: MENSAGEM_PADRAO })}>Voltar à mensagem padrão</Button>
          </div>
          <div className="rounded-md bg-success-strong/10 p-3 text-sm" data-testid="mkt-previa">
            <p className="mb-1 text-xs text-muted-foreground">Como o cliente recebe (exemplo):</p>
            <p className="whitespace-pre-wrap">{exemplo}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
