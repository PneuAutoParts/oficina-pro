// FEAT-CRM-001 · CRM-1 — Origem dos contatos do WhatsApp: de onde vêm os contatos novos, quantos viram cliente/OS,
// tempo de primeira resposta, e os links rastreáveis (wa.me com código) para cada canal de divulgação.
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, Link2, Plus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { lerWhatsappConfig, linkRastreavel, useMetricasOrigem, useNovosPorDia, useOrigensWA, useTempoRealWA } from "@/hooks/useWhatsapp";
import { supabase } from "@/lib/supabase";
import { dataNoFuso, fusoEmpresa } from "@/lib/marketing";

export const Route = createFileRoute("/_app/crm/origens")({ component: OrigensPage });

const COR_NOVOS = "#338ced";
const COR_BASE = "#e76624";
const GESTAO = ["super_admin", "gerencial", "gestor"];
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");
const sugerirCodigo = (nome: string) =>
  nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).map((p) => p[0]).join("").toUpperCase().slice(0, 4) || "LINK";

function OrigensPage() {
  const qc = useQueryClient();
  const { role } = useAuth();
  const ehGestao = GESTAO.includes(role ?? "");
  const { config } = useConfigOficina();
  const wa = lerWhatsappConfig(config?.whatsapp_config);
  const fuso = fusoEmpresa(config); // fuso da empresa (Configurações > Oficina)
  const iso = (d: Date) => dataNoFuso(d, fuso);
  const hoje = new Date();
  const [inicio, setInicio] = useState(iso(new Date(hoje.getTime() - 29 * 86400000)));
  const [fim, setFim] = useState(iso(hoje));
  const { data: metricas = [], isLoading } = useMetricasOrigem(inicio, fim);
  const { data: porDia } = useNovosPorDia(inicio, fim, fuso);
  const { data: origens = [] } = useOrigensWA();
  useTempoRealWA(() => { void qc.invalidateQueries({ queryKey: ["wa-metricas"] }); void qc.invalidateQueries({ queryKey: ["wa-novos-dia"] }); });

  const tot = useMemo(() => {
    const t = { contatos: 0, novos: 0, identificados: 0, cliente: 0, os: 0 };
    for (const m of metricas) {
      t.contatos += m.contatos; t.novos += m.novos; t.cliente += m.viraram_cliente; t.os += m.com_os;
      if (m.origem !== "nao_identificado" && m.origem !== "cliente_base") t.identificados += m.novos;
    }
    return t;
  }, [metricas]);
  const dias = useMemo(() => {
    const out: Array<{ dia: string; rotulo: string; novos: number; base: number }> = [];
    const d0 = new Date(`${inicio}T12:00:00`), d1 = new Date(`${fim}T12:00:00`);
    for (let d = d0; d <= d1; d = new Date(d.getTime() + 86400000)) {
      const k = iso(d);
      const v = porDia?.get(k) ?? { novos: 0, base: 0 };
      out.push({ dia: k, rotulo: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), ...v });
    }
    return out;
  }, [porDia, inicio, fim]);

  // ---- links rastreáveis
  const [nome, setNome] = useState("");
  const [codigo, setCodigo] = useState("");
  const [mensagem, setMensagem] = useState("");
  const msgPadrao = (n: string, c: string) => `Olá! Vim pelo ${n || "…"} (${c || "COD"}) e gostaria de atendimento.`;
  const criar = async () => {
    const n = nome.trim(), c = (codigo.trim() || sugerirCodigo(n)).toUpperCase();
    if (!n) { toast.error("Dê um nome ao canal (ex.: Instagram, Google, Adesivo da van)."); return; }
    if (!/^[A-Z0-9]{2,12}$/.test(c)) { toast.error("O código deve ter de 2 a 12 letras ou números, sem espaço."); return; }
    if (!config?.filial_id) { toast.error("Configuração da oficina não carregada."); return; }
    const { error } = await supabase.from("whatsapp_origens").insert({ filial_id: config.filial_id, nome: n, codigo: c, mensagem: (mensagem.trim() || msgPadrao(n, c)).slice(0, 300) });
    if (error) { toast.error(error.code === "23505" ? "Já existe um canal com esse nome ou código." : error.message); return; }
    setNome(""); setCodigo(""); setMensagem("");
    toast.success("Canal criado. Copie o link e use na divulgação.");
    await qc.invalidateQueries({ queryKey: ["wa-origens"] });
  };
  const alternar = async (id: string, ativo: boolean) => {
    const { error } = await supabase.from("whatsapp_origens").update({ ativo }).eq("id", id);
    if (error) toast.error(error.message); else await qc.invalidateQueries({ queryKey: ["wa-origens"] });
  };
  const copiar = async (t: string) => { await navigator.clipboard.writeText(t); toast.success("Link copiado."); };

  return (
    <div className="space-y-4">
      <PageHeader title="Origem dos contatos" description="De onde vêm as pessoas que chamam no WhatsApp, quantas são novas e quantas viram cliente e OS." />

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1"><Label htmlFor="o-ini" className="text-xs">De</Label><Input id="o-ini" type="date" value={inicio} max={fim} onChange={(e) => setInicio(e.target.value)} className="h-9 w-40" /></div>
        <div className="space-y-1"><Label htmlFor="o-fim" className="text-xs">Até</Label><Input id="o-fim" type="date" value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} className="h-9 w-40" /></div>
        {[7, 30, 90].map((n) => (
          <Button key={n} size="sm" variant="outline" onClick={() => { setInicio(iso(new Date(Date.now() - (n - 1) * 86400000))); setFim(iso(new Date())); }}>Últimos {n} dias</Button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="o-cartoes">
        {[
          { r: "Contatos no período", v: String(tot.contatos), d: "1º contato no período" },
          { r: "Contatos novos", v: String(tot.novos), d: "não estavam no cadastro" },
          { r: "Novos com origem identificada", v: pct(tot.identificados, tot.novos), d: `${tot.identificados} de ${tot.novos}` },
          { r: "Viraram OS", v: String(tot.os), d: `${pct(tot.os, tot.contatos)} dos contatos` },
        ].map((k) => (
          <Card key={k.r}><CardContent className="p-3"><p className="text-xs text-muted-foreground">{k.r}</p><p className="text-2xl font-semibold">{k.v}</p><p className="text-[11px] text-muted-foreground">{k.d}</p></CardContent></Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Primeiro contato por dia</CardTitle></CardHeader>
        <CardContent>
          {tot.contatos === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">{isLoading ? "Carregando…" : "Nenhum contato no período."}</p> : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={dias} margin={{ left: 0, right: 8, top: 8 }} barCategoryGap="20%">
                <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.08} />
                <XAxis dataKey="rotulo" tick={{ fontSize: 11, fill: "currentColor" }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "currentColor" }} tickLine={false} axisLine={false} width={32} />
                <Tooltip cursor={{ fillOpacity: 0.06 }} contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v: string) => <span style={{ color: "hsl(var(--foreground))" }}>{v}</span>} />
                <Bar dataKey="novos" name="Novos" stackId="d" fill={COR_NOVOS} stroke="hsl(var(--card))" strokeWidth={1} />
                <Bar dataKey="base" name="Já eram clientes" stackId="d" fill={COR_BASE} radius={[3, 3, 0, 0]} stroke="hsl(var(--card))" strokeWidth={1} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Por origem</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="o-tabela">
            <thead><tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-1.5 pr-2">Origem</th><th className="py-1.5 pr-2 text-right">Contatos</th><th className="py-1.5 pr-2 text-right">Novos</th>
              <th className="py-1.5 pr-2 text-right">Novos que viraram cliente</th><th className="py-1.5 pr-2 text-right">Geraram OS</th><th className="py-1.5 text-right">1ª resposta (média)</th>
            </tr></thead>
            <tbody>
              {[...metricas].sort((a, b) => b.contatos - a.contatos).map((m) => (
                <tr key={`${m.origem}-${m.origem_id ?? ""}`} className="border-b border-border/50">
                  <td className="py-1.5 pr-2">{m.origem_nome}</td>
                  <td className="py-1.5 pr-2 text-right">{m.contatos}</td>
                  <td className="py-1.5 pr-2 text-right">{m.novos}</td>
                  <td className="py-1.5 pr-2 text-right">{m.viraram_cliente} <span className="text-xs text-muted-foreground">({pct(m.viraram_cliente, m.novos)})</span></td>
                  <td className="py-1.5 pr-2 text-right">{m.com_os} <span className="text-xs text-muted-foreground">({pct(m.com_os, m.contatos)})</span></td>
                  <td className="py-1.5 text-right">{m.resposta_media_min == null ? "—" : m.resposta_media_min < 60 ? `${Math.round(m.resposta_media_min)} min` : `${(m.resposta_media_min / 60).toFixed(1)} h`}</td>
                </tr>
              ))}
              {metricas.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-muted-foreground">Sem contatos no período.</td></tr>}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">
            “Não identificado”: contato novo sem código de link nem anúncio. Classifique na conversa (CRM &gt; Conversas). “Viraram cliente”: o número foi cadastrado como cliente; “Geraram OS”: OS aberta depois do 1º contato.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Link2 className="size-4" /> Links rastreáveis</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Um link por canal (Instagram, Google, site, adesivo da van, panfleto…). O link abre o WhatsApp da oficina com uma mensagem pronta que traz o código;
            quando o cliente envia, o sistema reconhece o código e marca a origem sozinho.
          </p>
          {!wa.numero && <p className="rounded-md border border-warning-strong/40 bg-warning-strong/10 p-2 text-sm">Informe o número do WhatsApp da oficina em <Link to="/configuracoes/whatsapp" className="underline">Configurações &gt; WhatsApp (WAHA)</Link> para gerar os links.</p>}
          {ehGestao && (
            <div className="grid gap-2 rounded-md border p-3 md:grid-cols-[1fr_120px_2fr_auto]" data-testid="o-novo-link">
              <Input placeholder="Canal (ex.: Instagram)" maxLength={60} value={nome} onChange={(e) => { setNome(e.target.value); if (!codigo) setMensagem(""); }} aria-label="Nome do canal" />
              <Input placeholder={nome ? sugerirCodigo(nome) : "Código"} maxLength={12} value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} aria-label="Código" />
              <Input placeholder={msgPadrao(nome.trim(), (codigo || sugerirCodigo(nome)).toUpperCase())} maxLength={300} value={mensagem} onChange={(e) => setMensagem(e.target.value)} aria-label="Mensagem pronta" />
              <Button onClick={criar}><Plus className="mr-1 size-4" /> Criar</Button>
            </div>
          )}
          <div className="divide-y rounded-md border">
            {origens.map((o) => {
              const link = linkRastreavel(wa.numero, o.mensagem ?? msgPadrao(o.nome, o.codigo ?? ""));
              return (
                <div key={o.id} className="flex flex-wrap items-center gap-2 p-2.5 text-sm" data-testid="o-link">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{o.nome} <span className="ml-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{o.codigo}</span>{!o.ativo && <span className="ml-2 text-xs text-muted-foreground">(desativado)</span>}</p>
                    <p className="truncate text-xs text-muted-foreground">{o.mensagem}</p>
                  </div>
                  {link && <Button size="sm" variant="outline" onClick={() => copiar(link)}><Copy className="mr-1 size-3.5" /> Copiar link</Button>}
                  {ehGestao && <label className="flex items-center gap-1.5 text-xs"><Switch checked={o.ativo} onCheckedChange={(v) => alternar(o.id, v)} /> ativo</label>}
                </div>
              );
            })}
            {origens.length === 0 && <p className="p-3 text-sm text-muted-foreground">Nenhum canal ainda.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
