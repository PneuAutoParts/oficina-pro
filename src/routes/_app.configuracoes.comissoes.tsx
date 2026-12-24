// FEAT-COM-001 — regras de comissão da empresa e cadastro da equipe (colaboradores), inclusive quem não usa o sistema.
// Cada empresa define os próprios percentuais; o colaborador pode ter % próprio (vazio = usa o da empresa).
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FUNCOES, REGRA_PADRAO, useColaboradores, useRegraComissao, type Colaborador, type FuncaoColaborador, type RegraComissao } from "@/hooks/useComissoes";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/configuracoes/comissoes")({
  head: () => ({ meta: [{ title: "Comissões e equipe | OficinaCalc Pro" }, { name: "description", content: "Regras de comissão e colaboradores da oficina." }] }),
  component: ConfigComissoesPage,
});

const pct = (v: string) => { const n = Number(v.replace(",", ".")); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0; };
const pctOuNulo = (v: string) => (v.trim() === "" ? null : pct(v));

function Opcoes<T extends string>({ valor, opcoes, onChange, testid }: { valor: T; opcoes: Array<{ id: T; nome: string }>; onChange: (v: T) => void; testid?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5" data-testid={testid}>
      {opcoes.map((o) => <Button key={o.id} type="button" size="sm" variant={valor === o.id ? "default" : "outline"} onClick={() => onChange(o.id)}>{o.nome}</Button>)}
    </div>
  );
}

function TipoComissao({ titulo, quem, ligado, onLigado, children, testid }: { titulo: string; quem: string; ligado: boolean; onLigado: (v: boolean) => void; children: React.ReactNode; testid: string }) {
  return (
    <div className={`space-y-2 rounded-lg border p-3 ${ligado ? "" : "opacity-60"}`} data-testid={testid}>
      <label className="flex items-center gap-2 font-medium"><Switch checked={ligado} onCheckedChange={onLigado} /> {titulo}</label>
      <p className="text-[11px] text-muted-foreground">Para: {quem}</p>
      {ligado && <div className="space-y-1.5">{children}</div>}
    </div>
  );
}

function ConfigComissoesPage() {
  const qc = useQueryClient();
  const regra = useRegraComissao();
  const { perfil } = useAuth();
  const filial = (perfil as { filial_id?: string | null } | null)?.filial_id ?? null;
  const { lista, isLoading } = useColaboradores();
  const [r, setR] = useState<RegraComissao>(REGRA_PADRAO);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { if (regra.data) setR(regra.data); }, [regra.data]);

  const individuais = useQuery({
    queryKey: ["colaborador_comissao"],
    queryFn: async () => {
      const { data, error } = await supabase.from("colaborador_comissao").select("colaborador_id,pct_mao_obra,pct_pecas,pct_consultor");
      if (error) throw new Error(error.message);
      return new Map((data ?? []).map((x) => [x.colaborador_id, x as unknown as { pct_mao_obra: number | null; pct_pecas: number | null; pct_consultor: number | null }]));
    },
  });
  const usuarios = useQuery({
    queryKey: ["comissao_usuarios"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("comissao_usuarios");
      if (error) throw new Error(error.message);
      return (data ?? []) as Array<{ user_id: string; email: string; role: string }>;
    },
  });

  const salvarRegra = async () => {
    setSalvando(true);
    try {
      const payload = { ...r, updated_at: new Date().toISOString() };
      const { error } = regra.data
        ? await supabase.from("comissao_regras").update(payload as never).eq("filial_id", filial!)
        : await supabase.from("comissao_regras").insert({ ...payload, filial_id: filial } as never);
      if (error) throw new Error(error.message);
      await qc.invalidateQueries({ queryKey: ["comissao_regras"] });
      toast.success(r.ativo ? "Salvo. Vale para as OS faturadas daqui em diante." : "Salvo. Comissão desligada: nada será lançado.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao salvar"); } finally { setSalvando(false); }
  };

  // novo colaborador
  const [novo, setNovo] = useState<{ nome: string; funcao: FuncaoColaborador; user_id: string }>({ nome: "", funcao: "mecanico", user_id: "" });
  const adicionar = async () => {
    if (novo.nome.trim().length < 2) { toast.error("Informe o nome."); return; }
    const { error } = await supabase.from("colaboradores").insert({ nome: novo.nome.trim(), funcao: novo.funcao, user_id: novo.user_id || null } as never);
    if (error) { toast.error(error.message.includes("colaboradores_user_uk") ? "Esse login já está ligado a outro colaborador." : error.message); return; }
    setNovo({ nome: "", funcao: "mecanico", user_id: "" });
    await qc.invalidateQueries({ queryKey: ["colaboradores"] });
    toast.success("Colaborador cadastrado.");
  };

  const ligados = new Set(lista.map((c) => c.user_id).filter(Boolean));
  return (
    <div className="max-w-4xl space-y-4">
      <PageHeader title="Comissões e equipe" description="Cada empresa cadastra a própria equipe e decide se usa comissão, e de quê." breadcrumbs={[{ label: "Configurações", to: "/configuracoes/oficina" }, { label: "Comissões" }]} />

      <Card data-testid="com-regras">
        <CardHeader className="pb-2"><CardTitle className="text-base">Comissão desta empresa</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <label className="flex items-center gap-3 rounded-lg border p-3" data-testid="com-ativo">
            <Switch checked={r.ativo} onCheckedChange={(v) => setR({ ...r, ativo: v })} />
            <span><b>Usar comissão</b><span className="block text-xs text-muted-foreground">{r.ativo ? "Ligada: a comissão é lançada quando a OS é faturada." : "Desligada: nenhuma comissão é lançada. Os responsáveis da OS continuam servindo para registrar quem executou cada serviço."}</span></span>
          </label>
          {r.ativo && (<>
            <p className="text-muted-foreground">Ligue só os tipos que a sua oficina paga. Se a OS for reaberta ou cancelada, a comissão é estornada (se já tinha sido paga, entra um desconto no próximo acerto). OS do histórico importado não geram comissão.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <TipoComissao testid="com-tipo-mo" titulo="Por serviço (mão de obra)" quem="mecânico de cada serviço" ligado={r.usar_mao_obra} onLigado={(v) => setR({ ...r, usar_mao_obra: v })}>
                <Label htmlFor="com-mo" className="text-xs">% da mão de obra</Label><Input id="com-mo" inputMode="decimal" value={r.pct_mao_obra} onChange={(e) => setR({ ...r, pct_mao_obra: pct(e.target.value) })} />
                <label className="flex items-center gap-2 text-xs"><Switch checked={r.usar_timer} onCheckedChange={(v) => setR({ ...r, usar_timer: v })} /> Sem mecânico escolhido: vai para quem marcou o tempo</label>
              </TipoComissao>
              <TipoComissao testid="com-tipo-pc" titulo="Por peças" quem="quem vendeu cada peça" ligado={r.usar_pecas} onLigado={(v) => setR({ ...r, usar_pecas: v })}>
                <Label htmlFor="com-pc" className="text-xs">% das peças</Label><Input id="com-pc" inputMode="decimal" value={r.pct_pecas} onChange={(e) => setR({ ...r, pct_pecas: pct(e.target.value) })} />
                <Opcoes valor={r.base_pecas} onChange={(v) => setR({ ...r, base_pecas: v })} testid="com-base-pecas" opcoes={[{ id: "venda", nome: "Sobre a venda" }, { id: "margem", nome: "Sobre a margem" }]} />
                {r.base_pecas === "margem" && <p className="text-[11px] text-muted-foreground">Margem = venda − custo. Peça avulsa não tem custo e fica de fora.</p>}
              </TipoComissao>
              <TipoComissao testid="com-tipo-cs" titulo="Consultor" quem="consultor(es) da OS" ligado={r.usar_consultor} onLigado={(v) => setR({ ...r, usar_consultor: v })}>
                <Label htmlFor="com-cs" className="text-xs">% da OS</Label><Input id="com-cs" inputMode="decimal" value={r.pct_consultor} onChange={(e) => setR({ ...r, pct_consultor: pct(e.target.value) })} />
                <Opcoes valor={r.base_consultor} onChange={(v) => setR({ ...r, base_consultor: v })} testid="com-base-consultor" opcoes={[{ id: "total", nome: "Total" }, { id: "mao_obra", nome: "Mão de obra" }, { id: "pecas", nome: "Peças" }]} />
              </TipoComissao>
            </div>
            <label className="flex items-center gap-2"><Switch checked={r.desconto_rateado} onCheckedChange={(v) => setR({ ...r, desconto_rateado: v })} /> Descontar o desconto da OS antes de calcular (proporcional em cada item)</label>
          </>)}
          <div className="flex justify-end"><Button onClick={() => void salvarRegra()} disabled={salvando} data-testid="com-salvar-regras">{salvando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Save className="mr-1 size-4" />} Salvar</Button></div>
        </CardContent>
      </Card>

      <Card data-testid="com-equipe">
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Equipe</CardTitle>
          <Link to="/comissoes" className="text-sm text-primary underline">Ver comissões do mês</Link>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">Cadastre todos que podem ser responsáveis numa OS, mesmo quem não usa o sistema. Ligando ao login, a pessoa vê as próprias comissões. Os % próprios vazios usam os da empresa.</p>
          <div className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_auto_200px_auto] sm:items-end" data-testid="com-novo">
            <div className="space-y-1"><Label htmlFor="com-nome">Nome</Label><Input id="com-nome" value={novo.nome} maxLength={80} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} /></div>
            <div className="space-y-1"><Label>Função</Label><Opcoes valor={novo.funcao} opcoes={FUNCOES.slice(0, 3)} onChange={(v) => setNovo({ ...novo, funcao: v })} /></div>
            <div className="space-y-1"><Label htmlFor="com-login">Login (opcional)</Label>
              <select id="com-login" className="h-9 w-full rounded-md border bg-background px-2" value={novo.user_id} onChange={(e) => setNovo({ ...novo, user_id: e.target.value })}>
                <option value="">— sem login —</option>
                {(usuarios.data ?? []).filter((u) => !ligados.has(u.user_id)).map((u) => <option key={u.user_id} value={u.user_id}>{u.email}</option>)}
              </select></div>
            <Button onClick={() => void adicionar()} data-testid="com-adicionar"><UserPlus className="mr-1 size-4" /> Adicionar</Button>
          </div>
          {isLoading ? <Loader2 className="size-4 animate-spin" /> : lista.length === 0 ? <p className="text-muted-foreground">Ninguém cadastrado ainda.</p> : (
            <div className="space-y-2">
              {lista.map((c) => <LinhaColaborador key={c.id} c={c} usuarios={usuarios.data ?? []} ligados={ligados} individual={individuais.data?.get(c.id) ?? null} />)}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function LinhaColaborador({ c, usuarios, ligados, individual }: {
  c: Colaborador; usuarios: Array<{ user_id: string; email: string }>; ligados: Set<string | null>;
  individual: { pct_mao_obra: number | null; pct_pecas: number | null; pct_consultor: number | null } | null;
}) {
  const qc = useQueryClient();
  const [f, setF] = useState({ nome: c.nome, funcao: c.funcao, user_id: c.user_id ?? "", ativo: c.ativo,
    mo: individual?.pct_mao_obra?.toString() ?? "", pc: individual?.pct_pecas?.toString() ?? "", cs: individual?.pct_consultor?.toString() ?? "" });
  const [salvando, setSalvando] = useState(false);
  const salvar = async () => {
    if (f.nome.trim().length < 2) { toast.error("Informe o nome."); return; }
    setSalvando(true);
    try {
      const { error } = await supabase.from("colaboradores").update({ nome: f.nome.trim(), funcao: f.funcao, user_id: f.user_id || null, ativo: f.ativo } as never).eq("id", c.id);
      if (error) throw new Error(error.message.includes("colaboradores_user_uk") ? "Esse login já está ligado a outro colaborador." : error.message);
      const ind = { colaborador_id: c.id, pct_mao_obra: pctOuNulo(f.mo), pct_pecas: pctOuNulo(f.pc), pct_consultor: pctOuNulo(f.cs), updated_at: new Date().toISOString() };
      const { error: e2 } = individual
        ? await supabase.from("colaborador_comissao").update(ind as never).eq("colaborador_id", c.id)
        : (ind.pct_mao_obra ?? ind.pct_pecas ?? ind.pct_consultor) != null ? await supabase.from("colaborador_comissao").insert(ind as never) : { error: null };
      if (e2) throw new Error(e2.message);
      await Promise.all([qc.invalidateQueries({ queryKey: ["colaboradores"] }), qc.invalidateQueries({ queryKey: ["colaborador_comissao"] })]);
      toast.success("Salvo.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao salvar"); } finally { setSalvando(false); }
  };
  return (
    <div className={`grid gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_130px_170px_60px_60px_60px_auto_auto] sm:items-end ${f.ativo ? "" : "opacity-60"}`} data-testid="com-colaborador">
      <div className="space-y-1"><Label className="text-xs text-muted-foreground">Nome</Label><Input value={f.nome} maxLength={80} onChange={(e) => setF({ ...f, nome: e.target.value })} /></div>
      <div className="space-y-1"><Label className="text-xs text-muted-foreground">Função</Label>
        <select className="h-9 w-full rounded-md border bg-background px-2" value={f.funcao} onChange={(e) => setF({ ...f, funcao: e.target.value as FuncaoColaborador })}>
          {FUNCOES.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select></div>
      <div className="space-y-1"><Label className="text-xs text-muted-foreground">Login</Label>
        <select className="h-9 w-full rounded-md border bg-background px-2" value={f.user_id} onChange={(e) => setF({ ...f, user_id: e.target.value })}>
          <option value="">— sem login —</option>
          {usuarios.filter((u) => u.user_id === c.user_id || !ligados.has(u.user_id)).map((u) => <option key={u.user_id} value={u.user_id}>{u.email}</option>)}
        </select></div>
      <div className="space-y-1"><Label className="text-xs text-muted-foreground">% MO</Label><Input inputMode="decimal" placeholder="—" title="Vazio = usa o % da empresa" value={f.mo} onChange={(e) => setF({ ...f, mo: e.target.value })} /></div>
      <div className="space-y-1"><Label className="text-xs text-muted-foreground">% peças</Label><Input inputMode="decimal" placeholder="—" title="Vazio = usa o % da empresa" value={f.pc} onChange={(e) => setF({ ...f, pc: e.target.value })} /></div>
      <div className="space-y-1"><Label className="text-xs text-muted-foreground">% consult.</Label><Input inputMode="decimal" placeholder="—" title="Vazio = usa o % da empresa" value={f.cs} onChange={(e) => setF({ ...f, cs: e.target.value })} /></div>
      <label className="flex items-center gap-1.5 pb-2 text-xs"><Switch checked={f.ativo} onCheckedChange={(v) => setF({ ...f, ativo: v })} />{f.ativo ? "Ativo" : <Badge variant="outline">Inativo</Badge>}</label>
      <Button size="sm" variant="outline" onClick={() => void salvar()} disabled={salvando}>{salvando && <Loader2 className="mr-1 size-4 animate-spin" />}Salvar</Button>
    </div>
  );
}
