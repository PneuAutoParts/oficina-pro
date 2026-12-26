// FEAT-OS-STATUS-001 — Configurações > Status: status da OS (colunas do pátio) e dos serviços, quantos forem precisos.
// Cada status pertence a uma fase fixa do sistema (financeiro, relatórios e cronômetro seguem a fase).
// Gestão cria, renomeia, troca a cor, reordena e desativa; o status padrão de cada fase só muda nome/cor/ordem.
// Sem exclusão: status sai de uso desativado (OS antigas continuam mostrando o nome).
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/context/AuthContext";
import { corTexto, FASES, useStatusConfig, type StatusConfig, type TipoStatus } from "@/hooks/useStatusConfig";
import { podeGerirEstoque } from "@/lib/permissoes";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/configuracoes/status")({
  head: () => ({ meta: [{ title: "Status e pátio | OficinaCalc Pro" }] }),
  component: ConfigStatusPage,
});

const MAX_POR_FASE = 9;
const CORES = ["#64748b", "#3b82f6", "#0ea5e9", "#14b8a6", "#10b981", "#84cc16", "#f59e0b", "#f97316", "#ef4444", "#ec4899", "#a855f7", "#8b5cf6"];

function ConfigStatusPage() {
  const { role } = useAuth();
  const podeEditar = podeGerirEstoque(role); // gestão: super_admin, gerencial, gestor (igual à regra do banco)
  const { data, isLoading, error } = useStatusConfig();
  const qc = useQueryClient();
  const recarregar = () => qc.invalidateQueries({ queryKey: ["os_status_config"] });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader
        title="Status e pátio"
        description="Crie quantos status precisar para a OS (colunas do pátio) e para os serviços. Cada status fica dentro de uma fase fixa do sistema, que é o que o financeiro, os relatórios e o cronômetro usam."
        breadcrumbs={[{ label: "Configurações" }, { label: "Status e pátio" }]}
        action={<Button asChild variant="outline"><Link to="/os">Ver o pátio</Link></Button>}
      />
      {!podeEditar && <p className="rounded-lg border border-warning-strong/40 bg-warning-strong/10 p-3 text-sm">Só a gestão altera os status.</p>}
      {error && <p className="text-sm text-destructive">{(error as Error).message}</p>}
      {isLoading ? <Skeleton className="h-96" /> : (
        <Tabs defaultValue="os">
          <TabsList>
            <TabsTrigger value="os">Status da OS (pátio)</TabsTrigger>
            <TabsTrigger value="servico">Status dos serviços</TabsTrigger>
          </TabsList>
          {(["os", "servico"] as TipoStatus[]).map((tipo) => (
            <TabsContent key={tipo} value={tipo} className="space-y-3">
              <p className="text-xs text-muted-foreground">
                {tipo === "os"
                  ? "Cada status ativo das fases Aberta a Concluída vira uma coluna do pátio, na ordem abaixo. Exemplos: “Na retífica” (em execução), “Aguardando autorização da seguradora” (aguardando aprovação), “Pronto – avisar cliente” (concluída)."
                  : "Os serviços da OS seguem o cronômetro (pendente, em execução, pausado, concluído). Aqui você detalha cada fase, ex.: “Terceirizado” ou “Aguardando retífica” (pausado)."}
              </p>
              {FASES[tipo].map((f) => (
                <GrupoFase key={f.fase} tipo={tipo} fase={f.fase} nomeFase={f.nome} ajuda={f.ajuda}
                  itens={(data ?? []).filter((c) => c.tipo === tipo && c.fase === f.fase).sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome))}
                  podeEditar={podeEditar} recarregar={recarregar} />
              ))}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}

function GrupoFase({ tipo, fase, nomeFase, ajuda, itens, podeEditar, recarregar }: {
  tipo: TipoStatus; fase: string; nomeFase: string; ajuda: string; itens: StatusConfig[]; podeEditar: boolean; recarregar: () => Promise<void>;
}) {
  const [novo, setNovo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const base = itens.find((c) => c.padrao)?.ordem ?? 0;

  const atualizar = async (id: string, patch: Partial<StatusConfig>) => {
    const { error } = await supabase.from("os_status_config").update(patch as never).eq("id", id);
    if (error) { toast.error(error.message.includes("os_status_config_nome_uniq") ? "Já existe um status com esse nome." : error.message); return false; }
    await recarregar();
    return true;
  };
  const criar = async () => {
    const nome = novo.trim();
    if (!nome) return;
    if (itens.length >= MAX_POR_FASE) { toast.error(`Máximo de ${MAX_POR_FASE} status por fase.`); return; }
    setSalvando(true);
    const ordem = Math.max(base, ...itens.map((c) => c.ordem)) + 1;
    const cor = itens.find((c) => c.padrao)?.cor ?? "#64748b";
    const { error } = await supabase.from("os_status_config").insert({ tipo, nome, fase, ordem, cor } as never);
    setSalvando(false);
    if (error) { toast.error(error.message.includes("os_status_config_nome_uniq") ? "Já existe um status com esse nome." : error.message); return; }
    setNovo("");
    toast.success(`Status “${nome}” criado em ${nomeFase}.`);
    await recarregar();
  };
  const mover = async (i: number, dir: -1 | 1) => {
    const a = itens[i], b = itens[i + dir];
    if (!a || !b) return;
    const oa = a.ordem === b.ordem ? a.ordem + dir : b.ordem;
    await atualizar(a.id, { ordem: oa });
    await atualizar(b.id, { ordem: a.ordem });
  };

  return (
    <section className="space-y-2 rounded-xl border border-border bg-card p-3" data-testid={`fase-${tipo}-${fase}`}>
      <div>
        <h3 className="text-sm font-semibold">{nomeFase}</h3>
        <p className="text-[11px] text-muted-foreground">Fase do sistema: {ajuda}</p>
      </div>
      <ul className="space-y-1.5">
        {itens.map((c, i) => (
          <LinhaStatus key={c.id} c={c} podeEditar={podeEditar} primeiro={i === 0} ultimo={i === itens.length - 1}
            atualizar={atualizar} mover={(d) => void mover(i, d)} />
        ))}
      </ul>
      {podeEditar && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void criar(); }}>
          <Input value={novo} maxLength={40} onChange={(e) => setNovo(e.target.value)} placeholder={`Novo status em “${nomeFase}”`} aria-label={`Novo status em ${nomeFase}`} className="h-8" />
          <Button type="submit" size="sm" variant="outline" disabled={salvando || !novo.trim()}>
            {salvando ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}<span className="ml-1">Adicionar</span>
          </Button>
        </form>
      )}
    </section>
  );
}

function LinhaStatus({ c, podeEditar, primeiro, ultimo, atualizar, mover }: {
  c: StatusConfig; podeEditar: boolean; primeiro: boolean; ultimo: boolean;
  atualizar: (id: string, patch: Partial<StatusConfig>) => Promise<boolean>; mover: (d: -1 | 1) => void;
}) {
  const [nome, setNome] = useState(c.nome);
  const [abrirCores, setAbrirCores] = useState(false);
  const salvarNome = async () => {
    const n = nome.trim();
    if (!n || n === c.nome) { setNome(c.nome); return; }
    if (await atualizar(c.id, { nome: n })) toast.success("Nome salvo.");
    else setNome(c.nome);
  };
  return (
    <li className={`flex flex-wrap items-center gap-2 rounded-lg border border-border px-2 py-1.5 ${c.ativo ? "" : "opacity-60"}`} data-status={c.nome}>
      <div className="relative">
        <button type="button" disabled={!podeEditar} onClick={() => setAbrirCores((v) => !v)} aria-label={`Cor de ${c.nome}`}
          className="size-6 rounded-md border border-border" style={{ background: c.cor }} />
        {abrirCores && (
          <div className="absolute left-0 top-8 z-20 grid w-40 grid-cols-6 gap-1 rounded-lg border border-border bg-popover p-2 shadow-lg">
            {CORES.map((cor) => (
              <button key={cor} type="button" aria-label={`cor ${cor}`} className={`size-5 rounded ${cor === c.cor ? "ring-2 ring-foreground" : ""}`} style={{ background: cor }}
                onClick={() => { setAbrirCores(false); void atualizar(c.id, { cor }); }} />
            ))}
          </div>
        )}
      </div>
      <Input value={nome} maxLength={40} disabled={!podeEditar} onChange={(e) => setNome(e.target.value)} onBlur={() => void salvarNome()}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} className="h-8 min-w-0 flex-1" aria-label="Nome do status" />
      <span className="hidden rounded px-2 py-0.5 text-xs sm:inline" style={{ background: c.cor, color: corTexto(c.cor) }}>{nome || c.nome}</span>
      {c.padrao && <Badge variant="secondary" title="Status padrão da fase: não pode ser desativado">padrão</Badge>}
      {podeEditar && (
        <div className="flex items-center gap-1">
          <Button type="button" size="icon" variant="ghost" className="size-7" disabled={primeiro} onClick={() => mover(-1)} aria-label="Subir"><ArrowUp className="size-4" /></Button>
          <Button type="button" size="icon" variant="ghost" className="size-7" disabled={ultimo} onClick={() => mover(1)} aria-label="Descer"><ArrowDown className="size-4" /></Button>
          <label className="flex items-center gap-1 text-xs text-muted-foreground" title={c.padrao ? "O padrão da fase fica sempre ativo" : "Desativado some do pátio e das opções"}>
            <Switch checked={c.ativo} disabled={c.padrao} onCheckedChange={(v) => void atualizar(c.id, { ativo: v })} aria-label={`Ativo: ${c.nome}`} /> ativo
          </label>
        </div>
      )}
    </li>
  );
}
