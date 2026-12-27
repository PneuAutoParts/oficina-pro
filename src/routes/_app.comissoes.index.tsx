// FEAT-COM-001 — comissões do mês: total por colaborador, detalhe por OS/item, marcar como pagas e exportar CSV.
// A gestão vê todos; mecânico, atendente e financeiro veem só as próprias (o banco filtra pela RLS).
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, ChevronLeft, ChevronRight, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/context/AuthContext";
import { useColaboradores, useRegraComissao, type Comissao } from "@/hooks/useComissoes";
import { formatCurrency } from "@/lib/format";
import { podeAcessar } from "@/lib/permissoes";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/comissoes/")({
  head: () => ({ meta: [{ title: "Comissões | OficinaCalc Pro" }, { name: "description", content: "Comissões por colaborador e por OS." }] }),
  component: ComissoesPage,
});

const PAPEL: Record<string, string> = { mecanico: "Mão de obra", vendedor: "Peças", consultor: "Consultor" };
const STATUS: Record<string, { rotulo: string; cls: string }> = {
  pendente: { rotulo: "A pagar", cls: "bg-warning-strong/15 text-warning-soft" },
  paga: { rotulo: "Paga", cls: "bg-success-strong/15 text-success-soft" },
  estornada: { rotulo: "Estornada", cls: "bg-muted text-muted-foreground line-through" },
};
const mesISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;

function ComissoesPage() {
  const qc = useQueryClient();
  const { role } = useAuth();
  const gestao = !!role && ["super_admin", "gerencial", "gestor"].includes(role);
  const { lista: colaboradores } = useColaboradores();
  const regra = useRegraComissao();
  const [mes, setMes] = useState(() => mesISO(new Date()));
  const [aberto, setAberto] = useState<string | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [pagando, setPagando] = useState(false);
  const nome = useMemo(() => new Map(colaboradores.map((c) => [c.id, c.nome])), [colaboradores]);

  const q = useQuery({
    queryKey: ["comissoes", mes],
    queryFn: async () => {
      const { data, error } = await supabase.from("comissoes").select("*, ordens_servico(numero)").eq("competencia", mes).order("created_at");
      if (error) throw new Error(error.message);
      return (data ?? []).map((c) => ({ ...c, base: Number(c.base), valor: Number(c.valor), percentual: Number(c.percentual), rateio: Number(c.rateio) })) as unknown as Comissao[];
    },
  });
  const linhas = q.data ?? [];
  const validas = linhas.filter((c) => c.status !== "estornada");
  const porPessoa = useMemo(() => {
    const m = new Map<string, { total: number; pendente: number; paga: number; mo: number; pecas: number; consultor: number; os: Set<string> }>();
    for (const c of validas) {
      const p = m.get(c.colaborador_id) ?? { total: 0, pendente: 0, paga: 0, mo: 0, pecas: 0, consultor: 0, os: new Set<string>() };
      p.total += c.valor; p[c.status === "paga" ? "paga" : "pendente"] += c.valor; p.os.add(c.os_id);
      if (c.papel === "mecanico") p.mo += c.valor; else if (c.papel === "vendedor") p.pecas += c.valor; else p.consultor += c.valor;
      m.set(c.colaborador_id, p);
    }
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total);
  }, [validas]);
  const total = validas.reduce((s, c) => s + c.valor, 0);
  const aPagar = validas.filter((c) => c.status === "pendente").reduce((s, c) => s + c.valor, 0);

  const mudarMes = (delta: number) => { const d = new Date(`${mes}T12:00:00`); d.setMonth(d.getMonth() + delta); setMes(mesISO(d)); setAberto(null); setMarcados(new Set()); };
  const rotuloMes = ((t) => t.charAt(0).toUpperCase() + t.slice(1))(new Date(`${mes}T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }));

  const pagar = async (ids: string[]) => {
    if (!ids.length) return;
    const soma = linhas.filter((c) => ids.includes(c.id)).reduce((s, c) => s + c.valor, 0);
    if (!window.confirm(`Marcar ${ids.length} lançamento(s) como pagos (${formatCurrency(soma)})?`)) return;
    setPagando(true);
    try {
      const { data, error } = await supabase.rpc("comissao_marcar_pagas", { p_ids: ids });
      if (error) throw new Error(error.message);
      toast.success(`${data ?? 0} lançamento(s) marcados como pagos.`);
      setMarcados(new Set());
      await qc.invalidateQueries({ queryKey: ["comissoes"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setPagando(false); }
  };

  const exportar = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [["Colaborador", "OS", "Tipo", "Item", "Base", "%", "Rateio %", "Comissão", "Situação"].map(esc).join(";"),
      ...linhas.map((c) => [nome.get(c.colaborador_id) ?? "", c.ordens_servico?.numero ?? "", PAPEL[c.papel] ?? c.papel, c.descricao,
        c.base.toFixed(2).replace(".", ","), c.percentual.toString().replace(".", ","), c.rateio.toString().replace(".", ","), c.valor.toFixed(2).replace(".", ","), STATUS[c.status]?.rotulo ?? c.status].map(esc).join(";"))];
    const url = URL.createObjectURL(new Blob(["\ufeff" + rows.join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `comissoes-${mes.slice(0, 7)}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader title={gestao ? "Comissões" : "Minhas comissões"} breadcrumbs={[{ label: "Relatórios" }, { label: "Comissões" }]} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1" data-testid="com-mes">
          <Button size="icon" variant="outline" aria-label="Mês anterior" onClick={() => mudarMes(-1)}><ChevronLeft className="size-4" /></Button>
          <span className="w-44 text-center font-medium">{rotuloMes}</span>
          <Button size="icon" variant="outline" aria-label="Próximo mês" onClick={() => mudarMes(1)}><ChevronRight className="size-4" /></Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><Link to="/comissoes/manual">Como funciona</Link></Button>
          {podeAcessar("/configuracoes/comissoes", role) && <Button variant="outline" asChild><Link to="/configuracoes/comissoes">Regras e equipe</Link></Button>}
          <Button variant="outline" onClick={exportar} disabled={!linhas.length}><Download className="mr-1 size-4" /> CSV</Button>
        </div>
      </div>

      {gestao && regra.isSuccess && !regra.data?.ativo && (
        <Card data-testid="com-desligada"><CardContent className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
          <span>A comissão está <b>desligada</b> nesta empresa: nenhuma OS faturada gera comissão.</span>
          <Button size="sm" asChild><Link to="/configuracoes/comissoes">Configurar</Link></Button>
        </CardContent></Card>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Comissões do mês</p><p className="text-lg font-semibold" data-testid="com-total">{formatCurrency(total)}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">A pagar</p><p className="text-lg font-semibold text-warning-soft">{formatCurrency(aPagar)}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Pagas</p><p className="text-lg font-semibold text-success-soft">{formatCurrency(total - aPagar)}</p></CardContent></Card>
      </div>
      <p className="text-xs text-muted-foreground">Mês de competência = mês em que a OS foi faturada. Estornos de comissões já pagas aparecem com valor negativo e são descontados no próximo acerto.</p>

      {q.isLoading ? <Loader2 className="size-5 animate-spin" /> : porPessoa.length === 0 ? (
        <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">Nenhuma comissão neste mês. Elas aparecem quando uma OS com responsáveis é faturada{gestao ? " e há regra configurada" : ""}.</CardContent></Card>
      ) : porPessoa.map(([cid, p]) => {
        const itens = linhas.filter((c) => c.colaborador_id === cid);
        const pend = itens.filter((c) => c.status === "pendente").map((c) => c.id);
        return (
          <Card key={cid} data-testid="com-pessoa">
            <CardContent className="space-y-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button type="button" className="text-left" onClick={() => setAberto(aberto === cid ? null : cid)}>
                  <p className="font-semibold">{nome.get(cid) ?? "Colaborador"}</p>
                  <p className="text-xs text-muted-foreground">{p.os.size} OS · MO {formatCurrency(p.mo)} · peças {formatCurrency(p.pecas)} · consultor {formatCurrency(p.consultor)}</p>
                </button>
                <div className="flex items-center gap-3">
                  <div className="text-right"><p className="text-lg font-semibold">{formatCurrency(p.total)}</p><p className="text-xs text-warning-soft">a pagar {formatCurrency(p.pendente)}</p></div>
                  {gestao && pend.length > 0 && <Button size="sm" onClick={() => void pagar(pend)} disabled={pagando} data-testid="com-pagar-pessoa"><CheckCheck className="mr-1 size-4" /> Pagar tudo</Button>}
                </div>
              </div>
              {aberto === cid && (
                <div className="divide-y rounded-md border text-sm" data-testid="com-detalhe">
                  {itens.map((c) => (
                    <div key={c.id} className="flex flex-wrap items-center gap-2 px-2 py-1.5">
                      {gestao && <Checkbox disabled={c.status !== "pendente"} checked={marcados.has(c.id)} onCheckedChange={(v) => setMarcados((s) => { const n = new Set(s); if (v) n.add(c.id); else n.delete(c.id); return n; })} />}
                      <Link to="/os/$id" params={{ id: c.os_id }} className="w-24 text-primary underline">{c.ordens_servico?.numero ?? "OS"}</Link>
                      <span className="min-w-0 flex-1 truncate">{c.descricao}</span>
                      <span className="text-xs text-muted-foreground">{PAPEL[c.papel] ?? c.papel} · {formatCurrency(c.base)} × {c.percentual.toLocaleString("pt-BR")}%{c.rateio < 100 ? ` × ${c.rateio.toLocaleString("pt-BR")}%` : ""}</span>
                      <span className={`w-24 text-right font-medium ${c.valor < 0 ? "text-destructive" : ""}`}>{formatCurrency(c.valor)}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[11px] ${STATUS[c.status]?.cls ?? ""}`}>{STATUS[c.status]?.rotulo ?? c.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
      {gestao && marcados.size > 0 && (
        <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] flex justify-end lg:bottom-2">
          <Button onClick={() => void pagar([...marcados])} disabled={pagando}><CheckCheck className="mr-1 size-4" /> Marcar {marcados.size} como pagos</Button>
        </div>
      )}
      {!gestao && <Badge variant="outline">Você vê só as suas comissões.</Badge>}
    </div>
  );
}
