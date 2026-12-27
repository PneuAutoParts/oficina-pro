// MT-001 — Plataforma → Oficinas: o administrador da plataforma cadastra novas oficinas (empresa + filial + 1º admin).
// Quem pode é conferido no servidor (plataforma_admins). A senha temporária aparece uma vez para repassar ao cliente.
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Copy, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase, SUPABASE_URL } from "@/lib/supabase";
import { ORDEM, nomePlano, type PlanoId } from "@/lib/planos";
import { IAPlataforma } from "@/components/plataforma/IAPlataforma";

export const Route = createFileRoute("/_app/plataforma")({
  head: () => ({ meta: [{ title: "Plataforma | OficinaCalc Pro" }] }),
  component: PlataformaPage,
});

interface Empresa { id: string; nome: string; cnpj: string | null; ativo: boolean; created_at: string; usuarios: number; filiais: Array<{ id: string; nome: string; cidade: string | null; uf: string | null }> }

async function chamar(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("plataforma-empresas", { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const msg = ctx ? ((await ctx.json().catch(() => null)) as { erro?: string } | null)?.erro : null;
    throw new Error(msg ?? error.message);
  }
  return data as Record<string, unknown>;
}

function PlataformaPage() {
  const qc = useQueryClient();
  const souAdmin = useQuery({ queryKey: ["sou_admin_plataforma"], queryFn: async () => Boolean((await supabase.rpc("sou_admin_plataforma" as never)).data) });
  const lista = useQuery({ queryKey: ["plataforma_empresas"], enabled: souAdmin.data === true, queryFn: async () => ((await chamar({ acao: "listar" }))["empresas"] ?? []) as Empresa[] });
  const [f, setF] = useState({ empresa: "", cnpj: "", filial: "Matriz", cidade: "", uf: "", admin_email: "" });
  const [criando, setCriando] = useState(false);
  const [criada, setCriada] = useState<{ email: string; senha: string; empresa: string; novaSenha?: boolean } | null>(null);

  if (souAdmin.isLoading) return <Loader2 className="m-6 size-5 animate-spin" />;
  if (!souAdmin.data) return <Card className="m-4"><CardContent className="p-6 text-sm text-muted-foreground" data-testid="plataforma-sem-acesso">Esta área é só do administrador da plataforma.</CardContent></Card>;

  const novaSenha = async (e: Empresa) => {
    if (!window.confirm(`Gerar uma nova senha temporária para o administrador de "${e.nome}"? A senha atual dele deixa de valer.`)) return;
    try {
      const r = await chamar({ acao: "redefinir_admin", empresa_id: e.id });
      setCriada({ email: String(r["admin_email"]), senha: String(r["senha_temporaria"]), empresa: e.nome, novaSenha: true });
    } catch (err) { toast.error(err instanceof Error ? err.message : "Erro"); }
  };
  const criar = async () => {
    setCriando(true);
    try {
      const r = await chamar({ acao: "criar", ...f });
      setCriada({ email: String(r["admin_email"]), senha: String(r["senha_temporaria"]), empresa: f.empresa });
      setF({ empresa: "", cnpj: "", filial: "Matriz", cidade: "", uf: "", admin_email: "" });
      toast.success("Oficina criada.");
      await qc.invalidateQueries({ queryKey: ["plataforma_empresas"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao criar"); } finally { setCriando(false); }
  };
  const campo = (k: keyof typeof f, rotulo: string, extra?: Record<string, string>) => (
    <div className="space-y-1"><Label htmlFor={`pl-${k}`}>{rotulo}</Label><Input id={`pl-${k}`} value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))} data-testid={`pl-${k}`} {...extra} /></div>
  );

  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader title="Plataforma — oficinas" description="Cadastre uma nova oficina. Ela começa sem nenhum dado e com o padrão do sistema (status da OS, áreas de peças); o administrador dela faz o resto." breadcrumbs={[{ label: "Plataforma" }]} />
      <Card>
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Plus className="size-4" /> Nova oficina</CardTitle></CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
          {campo("empresa", "Nome da oficina *")}{campo("cnpj", "CNPJ")}{campo("admin_email", "E-mail do administrador *", { type: "email" })}
          {campo("filial", "Nome da unidade")}{campo("cidade", "Cidade")}{campo("uf", "UF", { maxLength: "2" })}
          <div className="flex justify-end sm:col-span-3"><Button onClick={() => void criar()} disabled={criando || !f.empresa.trim() || !f.admin_email.trim()} data-testid="pl-criar">{criando && <Loader2 className="mr-1 size-4 animate-spin" />} Criar oficina</Button></div>
          {criada && (
            <div className="rounded-md border border-success-solid/50 p-3 sm:col-span-3" data-testid="pl-criada">
              <p><b>{criada.empresa}</b> {criada.novaSenha ? "— nova senha do administrador" : "criada"}. Repasse ao administrador (a senha só aparece agora; ele troca no primeiro acesso):</p>
              <p className="mt-1 font-mono text-xs">E-mail: {criada.email} · Senha temporária: <span data-testid="pl-senha">{criada.senha}</span>
                <Button size="icon" variant="ghost" className="ml-1 size-6" onClick={() => void navigator.clipboard.writeText(`${criada.email} / ${criada.senha}`)} aria-label="Copiar"><Copy className="size-3" /></Button></p>
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Building2 className="size-4" /> Oficinas cadastradas</CardTitle></CardHeader>
        <CardContent className="text-sm" data-testid="pl-lista">
          {lista.isLoading ? <Loader2 className="size-4 animate-spin" /> : (
            <table className="w-full"><thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 font-normal">Oficina</th><th className="font-normal">Unidades</th><th className="font-normal">Usuários</th><th className="font-normal">Desde</th><th /></tr></thead>
              <tbody>{(lista.data ?? []).map((e) => (
                <tr key={e.id} className="border-t"><td className="py-1.5">{e.nome} {!e.ativo && <Badge variant="outline">inativa</Badge>}{e.cnpj && <span className="block text-xs text-muted-foreground">{e.cnpj}</span>}</td>
                  <td>{e.filiais.map((x) => `${x.nome}${x.cidade ? ` (${x.cidade}/${x.uf ?? ""})` : ""}`).join(", ")}</td><td>{e.usuarios}</td><td>{new Date(e.created_at).toLocaleDateString("pt-BR")}</td>
                  <td className="text-right"><Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => void novaSenha(e)} data-testid="pl-nova-senha">Nova senha do administrador</Button></td></tr>))}</tbody></table>)}
        </CardContent>
      </Card>
      <PlanosOficinas />
      <UsoOficinas />
      <CobrancaPlataforma />
      {/* AJUDA-002: IA da ajuda (chave, modelo, plano, limites e uso) */}
      <IAPlataforma />
      <ContatosSite />
    </div>
  );
}

// SITE-001 — contatos deixados no formulário do site (/site). Só o administrador da plataforma lê (RLS em site_leads).
type Lead = { id: string; nome: string; oficina: string | null; telefone: string | null; email: string | null; cidade: string | null; mensagem: string | null; origem: string | null; atendido: boolean; created_at: string;
  utm_source?: string | null; utm_medium?: string | null; utm_campaign?: string | null; utm_term?: string | null; utm_content?: string | null; clique?: string | null; pagina_entrada?: string | null; veio_de?: string | null };
// SITE-004 — de onde veio o contato: anúncio (UTM ou clique do Google/Meta), site que mandou ou direto
const NOME_CLIQUE: Record<string, string> = { google: "Google Ads", meta: "Meta (Facebook/Instagram)", microsoft: "Microsoft Ads", tiktok: "TikTok" };
const fonteLead = (l: Lead) => l.utm_source ?? (l.clique ? NOME_CLIQUE[l.clique] ?? l.clique : null) ?? (l.veio_de ? `site: ${l.veio_de}` : "direto");
const chaveCampanha = (l: Lead) => `${l.origem ?? "site"} · ${fonteLead(l)}${l.utm_campaign ? ` · ${l.utm_campaign}` : ""}`;
function ContatosSite() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["site_leads"],
    queryFn: async () => {
      const { data, error } = await (supabase.from as unknown as (t: string) => { select: (c: string) => { order: (c: string, o: { ascending: boolean }) => { limit: (n: number) => Promise<{ data: Lead[] | null; error: Error | null }> } } })("site_leads")
        .select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error; return data ?? [];
    },
  });
  const marcar = async (l: Lead) => {
    const { error } = await (supabase.from as unknown as (t: string) => { update: (v: object) => { eq: (c: string, v: string) => Promise<{ error: Error | null }> } })("site_leads").update({ atendido: !l.atendido }).eq("id", l.id);
    if (error) { toast.error(error.message); return; }
    void qc.invalidateQueries({ queryKey: ["site_leads"] });
  };
  const pendentes = data.filter((l) => !l.atendido).length;
  const porCampanha = Object.entries(data.reduce<Record<string, number>>((acc, l) => { const k = chaveCampanha(l); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {})).sort((a, b) => b[1] - a[1]);
  return (
    <Card data-testid="pl-contatos-site">
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base">Contatos do site {pendentes > 0 && <Badge>{pendentes} para atender</Badge>}</CardTitle></CardHeader>
      <CardContent className="text-sm">
        {isLoading ? <Loader2 className="size-4 animate-spin" /> : data.length === 0 ? (
          <p className="text-muted-foreground">Nenhum contato ainda. Quem pedir demonstração em <a href="/site" target="_blank" rel="noreferrer" className="underline">/site</a> aparece aqui.</p>
        ) : (
          <>
          <div className="mb-3 rounded-lg border border-border p-2 text-xs" data-testid="pl-contatos-campanhas">
            <p className="font-medium">Contatos por página, fonte e campanha (últimos 200)</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">{porCampanha.map(([k, n]) => <li key={k} className="rounded-full bg-muted px-2 py-0.5">{k}: <b>{n}</b></li>)}</ul>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground"><tr><th className="py-1 pr-2">Data</th><th className="pr-2">Nome / oficina</th><th className="pr-2">Contato</th><th className="pr-2">Cidade</th><th className="pr-2">Origem</th><th className="pr-2">Mensagem</th><th /></tr></thead>
              <tbody>
                {data.map((l) => (
                  <tr key={l.id} className={`border-t align-top ${l.atendido ? "opacity-50" : ""}`}>
                    <td className="py-1.5 pr-2 whitespace-nowrap">{new Date(l.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</td>
                    <td className="pr-2"><b>{l.nome}</b>{l.oficina && <><br />{l.oficina}</>}</td>
                    <td className="pr-2">{l.telefone}{l.telefone && l.email && <br />}{l.email}</td>
                    <td className="pr-2">{l.cidade ?? "—"}</td>
                    <td className="pr-2" title={[l.utm_medium && `meio: ${l.utm_medium}`, l.utm_term && `palavra: ${l.utm_term}`, l.utm_content && `anúncio: ${l.utm_content}`, l.pagina_entrada && `chegou em: ${l.pagina_entrada}`].filter(Boolean).join(" · ")}>
                      {l.origem ?? "site"}<br /><span className="text-muted-foreground">{fonteLead(l)}{l.utm_campaign ? ` · ${l.utm_campaign}` : ""}</span>
                    </td>
                    <td className="max-w-xs pr-2 whitespace-pre-line">{l.mensagem ?? "—"}</td>
                    <td><Button size="sm" variant="outline" onClick={() => void marcar(l)}>{l.atendido ? "Reabrir" : "Atendido"}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// PLANO-GATE-001 — plano de cada oficina (só o administrador da plataforma; o banco confere em plataforma_definir_plano)
type Assin = { empresa_id: string; empresa: string; ativo: boolean; plano: PlanoId | null; periodo: string | null; status: string | null;
  proximo_vencimento: string | null; limite_usuarios: number | null; usuarios_ativos: number; observacao: string | null; isenta?: boolean;
  historico: Array<{ de: string | null; para: string; status: string; em: string }> };
// chamada pelo próprio cliente (guardar supabase.rpc numa variável perde o "this" e a chamada falha)
const rpcLivre = (fn: string, a?: Record<string, unknown>) => (supabase.rpc as unknown as (f: string, x?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, a);
function PlanosOficinas() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["plataforma_assinaturas"], queryFn: async () => {
    const { data, error } = await rpcLivre("plataforma_assinaturas"); if (error) throw new Error(error.message); return (data ?? []) as Assin[]; } });
  // MKT-INT-001: liberação do app Marketplace por oficina (só o admin da plataforma; o banco confere)
  const { data: mkt = {} } = useQuery({ queryKey: ["plataforma_marketplace"], queryFn: async () => {
    const { data, error } = await rpcLivre("plataforma_marketplace_lista"); if (error) throw new Error(error.message);
    return Object.fromEntries(((data ?? []) as Array<{ empresa_id: string; marketplace_ativo: boolean }>).map((x) => [x.empresa_id, x.marketplace_ativo])) as Record<string, boolean>; } });
  const [edit, setEdit] = useState<Record<string, { plano: PlanoId; periodo: string; status: string; venc: string; obs: string }>>({});
  const [salvando, setSalvando] = useState<string | null>(null);
  const valor = (a: Assin) => edit[a.empresa_id] ?? { plano: a.plano ?? "completo", periodo: a.periodo ?? "mensal", status: a.status ?? "teste", venc: a.proximo_vencimento ?? "", obs: a.observacao ?? "" };
  const mudar = (a: Assin, k: string, v: string) => setEdit((x) => ({ ...x, [a.empresa_id]: { ...valor(a), [k]: v } }));
  const salvar = async (a: Assin) => {
    const v = valor(a); setSalvando(a.empresa_id);
    const { error } = await rpcLivre("plataforma_definir_plano", { p_empresa: a.empresa_id, p_plano: v.plano, p_periodo: v.periodo, p_status: v.status, p_proximo_vencimento: v.venc || null, p_observacao: v.obs || null });
    setSalvando(null);
    if (error) { toast.error(error.message); return; }
    toast.success(`${a.empresa}: plano ${nomePlano(v.plano)} salvo.`);
    setEdit((x) => { const n = { ...x }; delete n[a.empresa_id]; return n; });
    void qc.invalidateQueries({ queryKey: ["plataforma_assinaturas"] }); void qc.invalidateQueries({ queryKey: ["meu_plano"] });
  };
  const sel = "h-8 rounded-md border border-input bg-background px-2 text-xs";
  return (
    <Card data-testid="pl-planos">
      <CardHeader className="pb-2"><CardTitle className="text-base">Planos das oficinas</CardTitle>
        <p className="text-xs text-muted-foreground">O plano define as telas liberadas e o limite de usuários. Oficina nova começa no Completo em teste. Toda troca fica no histórico.</p></CardHeader>
      <CardContent className="overflow-x-auto text-sm">
        {isLoading ? <Loader2 className="size-4 animate-spin" /> : (
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead className="text-muted-foreground"><tr><th className="py-1 pr-2">Oficina</th><th className="pr-2">Plano</th><th className="pr-2">Cobrança</th><th className="pr-2">Situação</th><th className="pr-2">Vencimento</th><th className="pr-2">Usuários</th><th className="pr-2">Observação</th><th className="pr-2">Cobrança</th><th className="pr-2">Marketplace</th><th /></tr></thead>
            <tbody>
              {data.map((a) => { const v = valor(a); const mudou = !!edit[a.empresa_id]; return (
                <tr key={a.empresa_id} className="border-t align-top" data-testid={`pl-plano-${a.empresa_id}`}>
                  <td className="py-2 pr-2"><b>{a.empresa}</b>{a.historico[0] && <span className="block text-[11px] text-muted-foreground">última troca: {a.historico[0].de ? `${nomePlano(a.historico[0].de as PlanoId)} → ` : ""}{nomePlano(a.historico[0].para as PlanoId)} em {new Date(a.historico[0].em).toLocaleDateString("pt-BR")}</span>}</td>
                  <td className="py-2 pr-2"><select className={sel} value={v.plano} onChange={(e) => mudar(a, "plano", e.target.value)} data-testid="pl-sel-plano">{ORDEM.map((p) => <option key={p} value={p}>{nomePlano(p)}</option>)}</select></td>
                  <td className="py-2 pr-2"><select className={sel} value={v.periodo} onChange={(e) => mudar(a, "periodo", e.target.value)}><option value="mensal">Mensal</option><option value="anual">Anual</option></select></td>
                  <td className="py-2 pr-2"><select className={sel} value={v.status} onChange={(e) => mudar(a, "status", e.target.value)}><option value="teste">Em teste</option><option value="ativa">Ativa</option><option value="atrasada">Atrasada</option><option value="cancelada">Cancelada</option></select></td>
                  <td className="py-2 pr-2"><Input type="date" className="h-8 w-36 text-xs" value={v.venc} onChange={(e) => mudar(a, "venc", e.target.value)} /></td>
                  <td className="py-2 pr-2 whitespace-nowrap">{a.usuarios_ativos} {a.limite_usuarios ? `de ${a.limite_usuarios}` : "(ilimitado)"}{a.limite_usuarios && a.usuarios_ativos > a.limite_usuarios && <span className="block text-warning-strong">acima do limite</span>}</td>
                  <td className="py-2 pr-2"><Input className="h-8 w-40 text-xs" maxLength={500} value={v.obs} onChange={(e) => mudar(a, "obs", e.target.value)} placeholder="opcional" /></td>
                  <td className="py-2 pr-2"><label className="flex items-center gap-1 whitespace-nowrap"><input type="checkbox" checked={!!a.isenta} data-testid="pl-isenta"
                    onChange={async (e) => { const { error } = await rpcLivre("plataforma_definir_isencao", { p_empresa: a.empresa_id, p_isenta: e.target.checked }); if (error) toast.error(error.message); else { toast.success(e.target.checked ? `${a.empresa}: isenta de cobrança.` : `${a.empresa}: volta a ser cobrada.`); void qc.invalidateQueries({ queryKey: ["plataforma_assinaturas"] }); } }} /> isenta</label></td>
                  <td className="py-2 pr-2"><label className="flex items-center gap-1 whitespace-nowrap"><input type="checkbox" checked={!!mkt[a.empresa_id]} data-testid="pl-marketplace"
                    onChange={async (e) => { const ligar = e.target.checked; const { error } = await rpcLivre("plataforma_definir_marketplace", { p_empresa: a.empresa_id, p_ativo: ligar }); if (error) toast.error(error.message); else { toast.success(ligar ? `${a.empresa}: Marketplace liberado.` : `${a.empresa}: Marketplace desligado.`); void qc.invalidateQueries({ queryKey: ["plataforma_marketplace"] }); void qc.invalidateQueries({ queryKey: ["marketplace_acesso"] }); } }} /> liberado</label></td>
                  <td className="py-2"><Button size="sm" disabled={!mudou || salvando === a.empresa_id} onClick={() => void salvar(a)} data-testid="pl-salvar-plano">{salvando === a.empresa_id ? <Loader2 className="size-3.5 animate-spin" /> : "Salvar"}</Button></td>
                </tr>
              ); })}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

// USO-001 — uso do mês por oficina (notas, consultas, usuários e excedente)
type UsoPl = { empresa_id: string; empresa: string; plano: string; notas: number; limite_notas: number; excedente_notas: number;
  consultas: number; limite_consultas: number; excedente_consultas: number; usuarios_ativos: number; limite_usuarios: number | null };
function UsoOficinas() {
  const hoje = new Date(); const [mes, setMes] = useState(`${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`);
  const { data = [], isLoading } = useQuery({ queryKey: ["plataforma_uso", mes], queryFn: async () => {
    const { data, error } = await rpcLivre("plataforma_uso", { p_mes: `${mes}-01` }); if (error) throw new Error(error.message); return (data ?? []) as UsoPl[]; } });
  const cel = (u: number, l: number | null) => (l === null ? `${u} (sem limite)` : l === 0 ? (u ? `${u} (fora do plano)` : "—") : `${u} de ${l}`);
  return (
    <Card data-testid="pl-uso">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <div><CardTitle className="text-base">Uso das oficinas</CardTitle><p className="text-xs text-muted-foreground">Notas autorizadas e consultas do mês. O excedente é cobrado por unidade na fatura seguinte (valor a definir).</p></div>
        <Input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="h-8 w-40 text-xs" data-testid="pl-uso-mes" />
      </CardHeader>
      <CardContent className="overflow-x-auto text-sm">
        {isLoading ? <Loader2 className="size-4 animate-spin" /> : (
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="text-muted-foreground"><tr><th className="py-1 pr-2">Oficina</th><th className="pr-2">Plano</th><th className="pr-2">Notas</th><th className="pr-2">Consultas</th><th className="pr-2">Usuários</th><th>Excedente</th></tr></thead>
            <tbody>{data.map((u) => (
              <tr key={u.empresa_id} className="border-t" data-testid={`pl-uso-${u.empresa_id}`}>
                <td className="py-1.5 pr-2 font-medium">{u.empresa}</td><td className="pr-2">{nomePlano(u.plano as PlanoId)}</td>
                <td className="pr-2">{cel(u.notas, u.limite_notas)}</td><td className="pr-2">{cel(u.consultas, u.limite_consultas)}</td>
                <td className="pr-2">{cel(u.usuarios_ativos, u.limite_usuarios)}</td>
                <td className={u.excedente_notas + u.excedente_consultas > 0 ? "text-warning-strong" : ""}>{u.excedente_notas + u.excedente_consultas > 0 ? `${u.excedente_notas} notas · ${u.excedente_consultas} consultas` : "—"}</td>
              </tr>))}</tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

// COBRANCA-001 — cobrança das assinaturas: configuração, faturas do mês, Asaas e baixa manual
type CfgCob = { gateway: "manual" | "asaas"; ambiente: "sandbox" | "producao"; dias_carencia: number; dia_vencimento: number; excedente_nota: number | null; excedente_consulta: number | null;
  chave_em: string | null; precos: Record<string, number>;
  faturas: Array<{ id: string; empresa: string; competencia: string; plano: string; valor_total: number; valor_excedente: number; vencimento: string; status: string; gateway: string; link: string | null; pago_em: string | null }> };
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const invocar = async (acao: string, extra: Record<string, unknown> = {}) => {
  const r = await supabase.functions.invoke("cobranca", { body: { acao, ...extra } });
  if (r.error) { let m = r.error.message; try { m = (await (r.error as { context?: Response }).context!.json()).erro ?? m; } catch { /* */ } throw new Error(m); }
  return r.data as Record<string, unknown>;
};
function CobrancaPlataforma() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["plataforma_cobranca"], queryFn: async () => {
    const { data, error } = await rpcLivre("plataforma_cobranca"); if (error) throw new Error(error.message); return data as CfgCob; } });
  type FormCob = { gateway: string; ambiente: string; dias_carencia: string; dia_vencimento: string; excedente_nota: string; excedente_consulta: string };
  const [f, setF] = useState<FormCob | null>(null);
  const [chave, setChave] = useState(""); const [ocupado, setOcupado] = useState<string | null>(null);
  const hoje = new Date(); const [comp, setComp] = useState(`${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`);
  const v: FormCob | null = f ?? (data ? { gateway: data.gateway, ambiente: data.ambiente, dias_carencia: String(data.dias_carencia), dia_vencimento: String(data.dia_vencimento),
    excedente_nota: data.excedente_nota == null ? "" : String(data.excedente_nota), excedente_consulta: data.excedente_consulta == null ? "" : String(data.excedente_consulta) } : null);
  const recarregar = () => qc.invalidateQueries({ queryKey: ["plataforma_cobranca"] });
  const fazer = async (id: string, fn: () => Promise<string | void>) => { setOcupado(id); try { const m = await fn(); if (m) toast.success(m); await recarregar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setOcupado(null); } };
  const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
  if (isLoading || !data || !v) return <Card><CardContent className="p-4"><Loader2 className="size-4 animate-spin" /></CardContent></Card>;
  const sel = "h-8 rounded-md border border-input bg-background px-2 text-xs";
  const abertas = data.faturas.filter((x) => ["aberta", "atrasada"].includes(x.status));
  const semCobranca = abertas.filter((x) => x.gateway === "asaas" ? !x.link : false);
  return (
    <Card data-testid="pl-cobranca">
      <CardHeader className="pb-2"><CardTitle className="text-base">Cobrança das assinaturas</CardTitle>
        <p className="text-xs text-muted-foreground">Gere as faturas do mês (plano + excedente do mês anterior). No modo manual você dá baixa quando receber; no Asaas a oficina paga por boleto, Pix ou cartão no link e a baixa é automática.</p></CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="space-y-1"><Label className="text-xs">Cobrança</Label><select className={`${sel} w-full`} value={v.gateway} onChange={(e) => setF({ ...v, gateway: e.target.value })} data-testid="cob-gateway"><option value="manual">Manual (eu dou baixa)</option><option value="asaas">Asaas</option></select></div>
          <div className="space-y-1"><Label className="text-xs">Ambiente</Label><select className={`${sel} w-full`} value={v.ambiente} onChange={(e) => setF({ ...v, ambiente: e.target.value })}><option value="sandbox">Teste (sandbox)</option><option value="producao">Produção</option></select></div>
          <div className="space-y-1"><Label className="text-xs">Vencimento (dia)</Label><Input className="h-8 text-xs" inputMode="numeric" value={v.dia_vencimento} onChange={(e) => setF({ ...v, dia_vencimento: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Carência (dias)</Label><Input className="h-8 text-xs" inputMode="numeric" value={v.dias_carencia} onChange={(e) => setF({ ...v, dias_carencia: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Excedente por nota (R$)</Label><Input className="h-8 text-xs" inputMode="decimal" placeholder="não cobrar" value={v.excedente_nota} onChange={(e) => setF({ ...v, excedente_nota: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Excedente por consulta (R$)</Label><Input className="h-8 text-xs" inputMode="decimal" placeholder="não cobrar" value={v.excedente_consulta} onChange={(e) => setF({ ...v, excedente_consulta: e.target.value })} /></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={!f || ocupado === "cfg"} data-testid="cob-salvar" onClick={() => void fazer("cfg", async () => {
            const { error } = await rpcLivre("plataforma_cobranca_salvar", { p_gateway: v.gateway, p_ambiente: v.ambiente, p_dias_carencia: Number(v.dias_carencia) || 0, p_dia_vencimento: Number(v.dia_vencimento) || 10, p_excedente_nota: num(v.excedente_nota), p_excedente_consulta: num(v.excedente_consulta) });
            if (error) throw new Error(error.message); setF(null); return "Configuração da cobrança salva."; })}>Salvar configuração</Button>
          <span className="text-xs text-muted-foreground">Preços dos planos: {Object.entries(data.precos).map(([p, x]) => `${nomePlano(p as PlanoId)} ${brl(Number(x))}`).join(" · ")}</span>
        </div>
        {v.gateway === "asaas" && (
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-border/60 p-3 text-xs">
            <span>{data.chave_em ? `Chave do Asaas no cofre desde ${new Date(data.chave_em).toLocaleDateString("pt-BR")}.` : "Sem chave do Asaas."}</span>
            <Input type="password" autoComplete="off" className="h-8 max-w-xs text-xs" placeholder="cole a chave da API do Asaas" value={chave} onChange={(e) => setChave(e.target.value)} />
            <Button size="sm" variant="outline" disabled={ocupado === "chave"} onClick={() => void fazer("chave", async () => { await invocar("salvar_chave", { chave: chave.trim() }); setChave(""); return "Chave guardada no cofre."; })}>Guardar chave</Button>
            <span className="w-full text-muted-foreground">No Asaas, cadastre o aviso de cobranças (webhook) para: <code className="select-all">{`${SUPABASE_URL}/functions/v1/cobranca-webhook`}</code></span>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <Input type="month" className="h-8 w-40 text-xs" value={comp} onChange={(e) => e.target.value && setComp(e.target.value)} data-testid="cob-competencia" />
          <Button size="sm" disabled={ocupado === "gerar"} data-testid="cob-gerar" onClick={() => void fazer("gerar", async () => {
            const { data: r, error } = await rpcLivre("plataforma_gerar_faturas", { p_competencia: `${comp}-01` }); if (error) throw new Error(error.message);
            const res = r as { criadas: number; ids: string[] };
            if (res.criadas && data.gateway === "asaas" && v.gateway === "asaas") { const e = await invocar("enviar", { ids: res.ids }); const falhas = ((e["resultado"] as Array<{ erro?: string }>) ?? []).filter((x) => x.erro); if (falhas.length) toast.error(falhas.map((x) => x.erro).join(" | ")); }
            return res.criadas ? `${res.criadas} fatura(s) gerada(s).` : "Nenhuma fatura nova (já geradas, em teste ou sem valor)."; })}>Gerar faturas do mês</Button>
          <Button size="sm" variant="outline" disabled={ocupado === "sync"} data-testid="cob-sincronizar" onClick={() => void fazer("sync", async () => { await invocar("sincronizar"); await qc.invalidateQueries({ queryKey: ["plataforma_assinaturas"] }); return "Situação das faturas atualizada."; })}>Atualizar situação</Button>
          {semCobranca.length > 0 && <Button size="sm" variant="outline" disabled={ocupado === "env"} onClick={() => void fazer("env", async () => { await invocar("enviar", { ids: semCobranca.map((x) => x.id) }); return "Cobranças enviadas ao Asaas."; })}>Enviar {semCobranca.length} ao Asaas</Button>}
          <span className="text-xs text-muted-foreground">Oficinas em teste, canceladas ou marcadas como isentas (em Planos das oficinas) não são cobradas. Gerar de novo o mesmo mês não duplica.</span>
        </div>
        {data.faturas.length === 0 ? <p className="text-xs text-muted-foreground">Nenhuma fatura ainda.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-xs" data-testid="cob-faturas">
            <thead className="text-muted-foreground"><tr><th className="py-1 pr-2">Mês</th><th className="pr-2">Oficina</th><th className="pr-2">Plano</th><th className="pr-2">Valor</th><th className="pr-2">Vencimento</th><th className="pr-2">Situação</th><th /></tr></thead>
            <tbody>{data.faturas.map((x) => (
              <tr key={x.id} className="border-t">
                <td className="py-1.5 pr-2">{x.competencia.slice(5, 7)}/{x.competencia.slice(0, 4)}</td><td className="pr-2 font-medium">{x.empresa}</td><td className="pr-2">{nomePlano(x.plano as PlanoId)}</td>
                <td className="pr-2">{brl(Number(x.valor_total))}{Number(x.valor_excedente) > 0 && <span className="block text-muted-foreground">excedente {brl(Number(x.valor_excedente))}</span>}</td>
                <td className="pr-2">{new Date(`${x.vencimento}T12:00:00`).toLocaleDateString("pt-BR")}</td>
                <td className={`pr-2 ${x.status === "paga" ? "text-success" : x.status === "atrasada" ? "text-danger" : x.status === "cancelada" ? "text-muted-foreground" : "text-warning"}`}>{x.status}{x.pago_em ? ` em ${new Date(x.pago_em).toLocaleDateString("pt-BR")}` : ""}</td>
                <td className="whitespace-nowrap text-right">
                  {x.link && <a href={x.link} target="_blank" rel="noreferrer" className="mr-2 text-primary underline">link</a>}
                  {["aberta", "atrasada"].includes(x.status) && <>
                    <Button size="sm" variant="ghost" className="h-6 text-xs" disabled={ocupado === x.id} data-testid="cob-baixa" onClick={() => void fazer(x.id, async () => { const { error } = await rpcLivre("plataforma_fatura_status", { p_id: x.id, p_status: "paga", p_forma: "manual" }); if (error) throw new Error(error.message); return "Baixa registrada."; })}>Dar baixa</Button>
                    <Button size="sm" variant="ghost" className="h-6 text-xs text-danger" disabled={ocupado === x.id} onClick={() => { if (window.confirm("Cancelar esta fatura?")) void fazer(x.id, async () => { const { error } = await rpcLivre("plataforma_fatura_status", { p_id: x.id, p_status: "cancelada" }); if (error) throw new Error(error.message); return "Fatura cancelada."; }); }}>Cancelar</Button>
                  </>}
                </td>
              </tr>))}</tbody>
          </table></div>
        )}
      </CardContent>
    </Card>
  );
}
