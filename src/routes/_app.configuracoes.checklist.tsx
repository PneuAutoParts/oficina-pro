// FEAT-OS-CHECKLIST-001 — modelo do checklist de entrada (cada empresa configura o seu). Grava config_oficina.checklist_modelo (migration 047).
// Checklists já preenchidos guardam a cópia do modelo da época: mudar aqui só vale para os próximos.
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Loader2, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { CHECKLIST_PADRAO, LIMITES_CHECKLIST, lerChecklistModelo, novoId, type ChecklistModelo, type ChecklistSecao } from "@/lib/checklist";

export const Route = createFileRoute("/_app/configuracoes/checklist")({ component: ConfigChecklistPage });

function Chips({ itens, onChange, max, placeholder, testid }: { itens: string[]; onChange: (v: string[]) => void; max: number; placeholder: string; testid: string }) {
  const [novo, setNovo] = useState("");
  const add = () => {
    const v = novo.trim().slice(0, LIMITES_CHECKLIST.nome);
    if (!v) return;
    if (itens.some((x) => x.toLowerCase() === v.toLowerCase())) { toast.error("Já está na lista."); return; }
    if (itens.length >= max) { toast.error(`Máximo de ${max}.`); return; }
    onChange([...itens, v]);
    setNovo("");
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {itens.map((l) => (
          <span key={l} className="flex items-center gap-1 rounded-full border px-2.5 py-1 text-sm">
            {l}
            <button type="button" aria-label={`Tirar ${l}`} onClick={() => onChange(itens.filter((x) => x !== l))} className="text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
          </span>
        ))}
        {itens.length === 0 && <span className="text-xs text-muted-foreground">Nenhum.</span>}
      </div>
      <div className="flex gap-2">
        <Input className="h-8 max-w-xs text-sm" placeholder={placeholder} value={novo} maxLength={LIMITES_CHECKLIST.nome} data-testid={testid}
          onChange={(e) => setNovo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <Button type="button" size="sm" variant="outline" onClick={add}><Plus className="mr-1 h-3.5 w-3.5" /> Adicionar</Button>
      </div>
    </div>
  );
}

function ConfigChecklistPage() {
  const { config, isLoading, update } = useConfigOficina();
  const [m, setM] = useState<ChecklistModelo>(CHECKLIST_PADRAO);
  const [alterado, setAlterado] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => { if (config) setM(lerChecklistModelo(config.checklist_modelo)); }, [config]);

  const mudar = (p: Partial<ChecklistModelo>) => { setM((v) => ({ ...v, ...p })); setAlterado(true); };
  const secao = (id: string, p: Partial<ChecklistSecao>) => mudar({ secoes: m.secoes.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const mover = <T,>(arr: T[], i: number, d: -1 | 1) => { const a = [...arr]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j]!, a[i]!]; return a; };

  const salvar = async () => {
    const semNome = m.secoes.find((s) => !s.titulo.trim() || s.itens.some((i) => !i.nome.trim()));
    if (semNome) { toast.error(`A seção "${semNome.titulo || "sem título"}" tem título ou item em branco.`); return; }
    setSalvando(true);
    try {
      await update({ checklist_modelo: lerChecklistModelo(m) });
      setAlterado(false);
      toast.success("Modelo do checklist salvo. Vale para os próximos checklists.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const chave = (rotulo: string, checked: boolean, onChange: (v: boolean) => void, testid?: string) => (
    <label className="flex items-center justify-between gap-3 rounded-md border p-2 text-sm">
      <span>{rotulo}</span>
      <Switch checked={checked} onCheckedChange={onChange} data-testid={testid} />
    </label>
  );

  if (isLoading) return <div className="p-6 text-sm text-muted-foreground">Carregando…</div>;

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-10">
      <PageHeader title="Checklist de entrada" description="Monte o checklist que a equipe preenche na chegada do veículo. Cada empresa configura o seu; checklists já feitos não mudam." />

      <div className="flex flex-wrap gap-2">
        <Button onClick={salvar} disabled={salvando || !alterado} data-testid="ckcfg-salvar">{salvando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />} Salvar modelo</Button>
        <Button variant="outline" onClick={() => { setM(CHECKLIST_PADRAO); setAlterado(true); }}><RotateCcw className="mr-1 h-4 w-4" /> Voltar ao padrão</Button>
        {alterado && <span className="self-center text-xs text-amber-600">Alterações não salvas</span>}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Chegada</CardTitle></CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {chave("KM no painel", m.km, (v) => mudar({ km: v }))}
          {chave("Nível de combustível", m.combustivel, (v) => mudar({ combustivel: v }))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Luzes do painel</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {chave("Perguntar quais luzes estão acesas", m.luzes.ativo, (v) => mudar({ luzes: { ...m.luzes, ativo: v } }))}
          {m.luzes.ativo && <Chips itens={m.luzes.itens} max={LIMITES_CHECKLIST.luzes} placeholder="ex.: Pastilha de freio" testid="ckcfg-luz" onChange={(v) => mudar({ luzes: { ...m.luzes, itens: v } })} />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
          <CardTitle className="text-base">Itens a conferir</CardTitle>
          <Button type="button" size="sm" variant="outline" disabled={m.secoes.length >= LIMITES_CHECKLIST.secoes} data-testid="ckcfg-nova-secao"
            onClick={() => mudar({ secoes: [...m.secoes, { id: novoId("s"), titulo: "Nova seção", itens: [] }] })}><Plus className="mr-1 h-3.5 w-3.5" /> Seção</Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">Cada item é respondido com <b>OK</b>, <b>Com problema</b> (com campo para dizer qual) ou <b>Não tem</b>.</p>
          {m.secoes.map((s, si) => (
            <div key={s.id} className="space-y-2 rounded-md border p-3" data-testid="ckcfg-secao">
              <div className="flex items-center gap-1">
                <Input className="h-8 font-medium" value={s.titulo} maxLength={LIMITES_CHECKLIST.nome} aria-label="Título da seção" onChange={(e) => secao(s.id, { titulo: e.target.value })} />
                <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Subir seção" disabled={si === 0} onClick={() => mudar({ secoes: mover(m.secoes, si, -1) })}><ArrowUp className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Descer seção" disabled={si === m.secoes.length - 1} onClick={() => mudar({ secoes: mover(m.secoes, si, 1) })}><ArrowDown className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Tirar seção"
                  onClick={() => { if (s.itens.length === 0 || window.confirm(`Tirar a seção "${s.titulo}" e seus ${s.itens.length} itens do modelo?`)) mudar({ secoes: m.secoes.filter((x) => x.id !== s.id) }); }}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <div className="space-y-1 pl-2">
                {s.itens.map((it, ii) => (
                  <div key={it.id} className="flex items-center gap-1">
                    <Input className="h-8 text-sm" value={it.nome} maxLength={LIMITES_CHECKLIST.nome} aria-label="Nome do item"
                      onChange={(e) => secao(s.id, { itens: s.itens.map((x) => (x.id === it.id ? { ...x, nome: e.target.value } : x)) })} />
                    <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Subir item" disabled={ii === 0} onClick={() => secao(s.id, { itens: mover(s.itens, ii, -1) })}><ArrowUp className="h-3.5 w-3.5" /></Button>
                    <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Descer item" disabled={ii === s.itens.length - 1} onClick={() => secao(s.id, { itens: mover(s.itens, ii, 1) })}><ArrowDown className="h-3.5 w-3.5" /></Button>
                    <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Tirar item" onClick={() => secao(s.id, { itens: s.itens.filter((x) => x.id !== it.id) })}><X className="h-3.5 w-3.5" /></Button>
                  </div>
                ))}
                <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" disabled={s.itens.length >= LIMITES_CHECKLIST.itens} data-testid="ckcfg-novo-item"
                  onClick={() => secao(s.id, { itens: [...s.itens, { id: novoId("i"), nome: "" }] })}><Plus className="mr-1 h-3.5 w-3.5" /> Item</Button>
              </div>
            </div>
          ))}
          {m.secoes.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma seção: o checklist fica só com chegada, avarias, fotos e ciência.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Avarias, fotos e anotações</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {chave("Marcar avarias no desenho do veículo", m.avarias, (v) => mudar({ avarias: v }))}
            {chave("Objetos pessoais no veículo", m.objetos, (v) => mudar({ objetos: v }))}
            {chave("Observações", m.observacoes, (v) => mudar({ observacoes: v }))}
            {chave("Fotos", m.fotos.ativo, (v) => mudar({ fotos: { ...m.fotos, ativo: v } }))}
          </div>
          {m.fotos.ativo && (
            <div className="space-y-3 rounded-md border p-3">
              <div className="flex items-center gap-2">
                <Label htmlFor="ckcfg-min" className="text-sm">Mínimo de fotos para concluir</Label>
                <Input id="ckcfg-min" type="number" className="h-8 w-20" min={LIMITES_CHECKLIST.minimo_fotos[0]} max={LIMITES_CHECKLIST.minimo_fotos[1]} value={m.fotos.minimo}
                  onChange={(e) => mudar({ fotos: { ...m.fotos, minimo: Math.min(12, Math.max(0, Number(e.target.value) || 0)) } })} />
              </div>
              <div className="space-y-1">
                <p className="text-sm">Fotos sugeridas (viram botões de atalho)</p>
                <Chips itens={m.fotos.sugeridas} max={LIMITES_CHECKLIST.sugeridas} placeholder="ex.: Motor" testid="ckcfg-foto" onChange={(v) => mudar({ fotos: { ...m.fotos, sugeridas: v } })} />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Ciência do cliente</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="ckcfg-termo">Texto que o cliente lê antes de assinar</Label>
            <Textarea id="ckcfg-termo" rows={3} maxLength={LIMITES_CHECKLIST.termo} value={m.termo} onChange={(e) => mudar({ termo: e.target.value })} />
          </div>
          {chave("Pedir assinatura na tela (com o dedo)", m.assinatura, (v) => mudar({ assinatura: v }))}
        </CardContent>
      </Card>
    </div>
  );
}
