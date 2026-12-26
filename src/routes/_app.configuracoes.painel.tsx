// FEAT-DASH-001 — Configurações → Painel: por perfil, quais blocos aparecem e em que ordem; meta de faturamento.
// Blocos com valores financeiros só aparecem como opção para gestão e financeiro (o banco também recusa).
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Lock, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCatalogoPainel, usePainelConfig, useSalvarPainelConfig } from "@/hooks/usePainel";
import { ROLE_LABEL, ROLES } from "@/lib/permissoes";
import type { UserRole } from "@/types/database";

export const Route = createFileRoute("/_app/configuracoes/painel")({
  head: () => ({ meta: [{ title: "Painel | Configurações | OficinaCalc Pro" }] }),
  component: ConfigPainelPage,
});

function ConfigPainelPage() {
  const catalogo = useCatalogoPainel();
  const cfg = usePainelConfig();
  const salvar = useSalvarPainelConfig();
  const [papel, setPapel] = useState<UserRole>("gerencial");
  const [porPapel, setPorPapel] = useState<Partial<Record<UserRole, string[]>>>({});
  const [alterados, setAlterados] = useState<Set<UserRole>>(new Set());
  const [meta, setMeta] = useState("");

  const padrao = (r: UserRole) => (catalogo.data ?? []).filter((c) => c.padrao.includes(r)).map((c) => c.id);
  useEffect(() => {
    if (!catalogo.data || !cfg.data) return;
    const inicial: Partial<Record<UserRole, string[]>> = {};
    for (const r of ROLES) inicial[r] = cfg.data.porPapel[r] ?? padrao(r);
    setPorPapel(inicial); setAlterados(new Set());
    setMeta(cfg.data.meta != null ? String(cfg.data.meta).replace(".", ",") : "");
  }, [catalogo.data, cfg.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const disponiveis = useMemo(() => (catalogo.data ?? []).filter((c) => c.papeis.includes(papel)), [catalogo.data, papel]);
  const escolhidos = porPapel[papel] ?? [];
  const titulo = (id: string) => catalogo.data?.find((c) => c.id === id)?.titulo ?? id;
  const mudar = (lista: string[]) => { setPorPapel((m) => ({ ...m, [papel]: lista })); setAlterados((s) => new Set(s).add(papel)); };
  const alternar = (id: string, on: boolean) => mudar(on ? [...escolhidos, id] : escolhidos.filter((b) => b !== id));
  const mover = (i: number, d: -1 | 1) => { const l = [...escolhidos]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j]!, l[i]!]; mudar(l); };

  const gravar = async () => {
    const v = meta.trim() ? Number(meta.replace(/\./g, "").replace(",", ".")) : null;
    if (v != null && (!Number.isFinite(v) || v < 0)) { toast.error("Meta inválida."); return; }
    const mudou: Partial<Record<UserRole, string[]>> = {};
    for (const r of alterados) mudou[r] = porPapel[r] ?? [];
    try { await salvar.mutateAsync({ filial: cfg.data!.filial, porPapel: mudou, meta: v }); toast.success("Painel salvo. Cada perfil já vê a nova seleção."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao salvar"); }
  };

  const grupos = [...new Set(disponiveis.map((c) => c.grupo))];
  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader title="Painel" description="Escolha o que cada perfil vê no Painel. Blocos com valores financeiros (🔒) só podem ser ligados para gestão e financeiro."
        breadcrumbs={[{ label: "Configurações" }, { label: "Painel" }]}
        action={<div className="flex gap-2"><Button variant="outline" asChild><Link to="/dashboard">Ver o painel</Link></Button>
          <Button onClick={() => void gravar()} disabled={salvar.isPending || !cfg.data} data-testid="cfg-painel-salvar"><Save className="mr-1 size-4" /> Salvar</Button></div>} />

      <div className="flex flex-wrap gap-1 rounded-md border p-1" data-testid="cfg-painel-perfis">
        {ROLES.map((r) => (
          <Button key={r} size="sm" variant={papel === r ? "default" : "ghost"} onClick={() => setPapel(r)} data-testid={`cfg-perfil-${r}`}>
            {ROLE_LABEL[r]} <Badge variant="secondary" className="ml-1.5 h-4 px-1 text-[10px]">{(porPapel[r] ?? []).length}</Badge>
            {!cfg.data?.porPapel[r] && !alterados.has(r) && <span className="ml-1 text-[10px] opacity-70">padrão</span>}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Blocos disponíveis para {ROLE_LABEL[papel]}</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {grupos.map((g) => (
              <div key={g}>
                <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">{g}</p>
                {disponiveis.filter((c) => c.grupo === g).map((c) => (
                  <label key={c.id} className="flex cursor-pointer items-center gap-2 py-1" data-testid={`cfg-bloco-${c.id}`}>
                    <Checkbox checked={escolhidos.includes(c.id)} onCheckedChange={(v) => alternar(c.id, v === true)} />
                    <span className="flex-1">{c.titulo}</span>
                    {c.financeiro && <Lock className="size-3.5 text-warning-soft" aria-label="valores financeiros" />}
                  </label>
                ))}
              </div>
            ))}
            {(catalogo.data ?? []).length > disponiveis.length && (
              <p className="border-t pt-2 text-xs text-muted-foreground">{(catalogo.data ?? []).length - disponiveis.length} bloco(s) não aparecem para {ROLE_LABEL[papel]} por mostrarem dados que esse perfil não pode ver.</p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm">Ordem no painel</CardTitle>
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => mudar(padrao(papel))} data-testid="cfg-painel-padrao"><RotateCcw className="mr-1 size-3" /> Usar o padrão</Button>
            </CardHeader>
            <CardContent className="text-sm" data-testid="cfg-painel-ordem">
              {!escolhidos.length ? <p className="py-3 text-center text-xs text-muted-foreground">Nenhum bloco: este perfil verá o painel vazio.</p> : (
                <ol className="space-y-1">{escolhidos.map((id, i) => (
                  <li key={id} className="flex items-center gap-2 rounded border px-2 py-1">
                    <span className="w-5 text-xs text-muted-foreground">{i + 1}.</span><span className="flex-1">{titulo(id)}</span>
                    <Button size="icon" variant="ghost" className="size-6" disabled={i === 0} onClick={() => mover(i, -1)} aria-label="Subir"><ArrowUp className="size-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="size-6" disabled={i === escolhidos.length - 1} onClick={() => mover(i, 1)} aria-label="Descer"><ArrowDown className="size-3.5" /></Button>
                  </li>))}</ol>)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Meta de faturamento mensal</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <Label htmlFor="cfg-meta" className="sr-only">Meta</Label>
              <Input id="cfg-meta" inputMode="decimal" placeholder="Ex.: 500.000,00" value={meta} onChange={(e) => setMeta(e.target.value)} data-testid="cfg-painel-meta" />
              <p className="text-xs text-muted-foreground">Aparece no bloco "Faturamento do mês" como barra de progresso. Deixe vazio para não usar.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
