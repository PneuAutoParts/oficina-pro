// FEAT-EST-004 — lista de inventários + criação (gestão). O saldo do sistema é congelado na criação.
import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ClipboardList, Loader2, Plus, X } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { PecaSeletor } from "@/components/pecas/PecaSeletor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/context/AuthContext";
import { podeGerirEstoque } from "@/lib/permissoes";
import {
  ESCOPO_LABEL, STATUS_INVENTARIO_LABEL, useCriarInventario, useInventarios,
  type InventarioEscopo, type InventarioStatus,
} from "@/hooks/useInventario";

export const Route = createFileRoute("/_app/estoque/inventario/")({
  head: () => ({ meta: [{ title: "Inventário | OficinaCalc Pro" }] }),
  component: InventariosPage,
});

const STATUS_CLASS: Record<InventarioStatus, string> = {
  aberto: "bg-slate-500/20 text-slate-300",
  contando: "bg-blue-500/20 text-blue-300",
  em_revisao: "bg-warning-strong/20 text-warning-soft",
  finalizado: "bg-success-strong/20 text-success-soft",
  cancelado: "bg-danger-strong/20 text-danger-soft",
};

function InventariosPage() {
  const { role } = useAuth();
  const gestor = podeGerirEstoque(role);
  const navigate = useNavigate();
  const lista = useInventarios();
  const criar = useCriarInventario();
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [escopo, setEscopo] = useState<InventarioEscopo>("localizacao");
  const [valor, setValor] = useState("");
  const [cega, setCega] = useState(true);
  const [pecas, setPecas] = useState<Array<{ id: string; nome: string; codigo: string }>>([]);

  const podeCriar = nome.trim() && (escopo === "todas" || (escopo === "lista" ? pecas.length > 0 : valor.trim()));

  const salvar = () =>
    criar.mutate(
      { nome: nome.trim(), escopo, valor: valor.trim() || undefined, cega, pecas: pecas.map((p) => p.id) },
      {
        onSuccess: (id) => {
          setAberto(false);
          setNome(""); setValor(""); setPecas([]);
          navigate({ to: "/estoque/inventario/$id", params: { id } });
        },
      },
    );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventário"
        description="Contagem física do estoque: o saldo do sistema é congelado ao criar; ajustes só depois da aprovação do gestor."
        breadcrumbs={[{ label: "Estoque" }, { label: "Inventário" }]}
        action={gestor ? (
          <Button onClick={() => setAberto(true)}><Plus className="mr-2 size-4" /> Novo inventário</Button>
        ) : undefined}
      />

      {lista.isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : lista.error ? (
        <p className="text-sm text-destructive">{(lista.error as Error).message}</p>
      ) : !lista.data?.length ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          <ClipboardList className="mx-auto mb-2 size-8" />
          Nenhum inventário ainda.{gestor ? " Crie o primeiro por localização, categoria ou lista de peças." : ""}
        </div>
      ) : (
        <ul className="space-y-2">
          {lista.data.map((inv) => (
            <li key={inv.id}>
              <Link to="/estoque/inventario/$id" params={{ id: inv.id }}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent/40">
                <div className="min-w-0">
                  <p className="truncate font-medium">{inv.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {ESCOPO_LABEL[inv.escopo]}{inv.escopo_valor ? `: ${inv.escopo_valor}` : ""} · {inv.inventario_itens?.[0]?.count ?? 0} peças
                    · {new Date(inv.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                    {inv.contagem_cega ? " · contagem cega" : ""}
                  </p>
                </div>
                <Badge className={STATUS_CLASS[inv.status]}>{STATUS_INVENTARIO_LABEL[inv.status]}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>Novo inventário</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Prateleira 01.06 — dezembro" />
            </div>
            <div className="space-y-2">
              <Label>O que contar</Label>
              <Select value={escopo} onValueChange={(v) => { setEscopo(v as InventarioEscopo); setValor(""); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ESCOPO_LABEL) as InventarioEscopo[]).map((k) => <SelectItem key={k} value={k}>{ESCOPO_LABEL[k]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {escopo === "localizacao" && (
              <div className="space-y-2">
                <Label>Localização (começa com) *</Label>
                <Input value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex: 01.06" />
              </div>
            )}
            {escopo === "categoria" && (
              <div className="space-y-2">
                <Label>Categoria (exata) *</Label>
                <Input value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex: FILTROS DE OLEO" />
              </div>
            )}
            {escopo === "lista" && (
              <div className="space-y-2">
                <Label>Peças *</Label>
                <Popover>
                  <PopoverTrigger asChild><Button variant="outline" className="w-full"><Plus className="mr-2 size-4" /> Adicionar peça</Button></PopoverTrigger>
                  <PopoverContent className="w-[min(92vw,26rem)] p-0" align="start">
                    <PecaSeletor onSelecionar={(p) => setPecas((l) => (l.some((x) => x.id === p.id) ? l : [...l, { id: p.id, nome: p.nome, codigo: p.codigo }]))} />
                  </PopoverContent>
                </Popover>
                <ul className="space-y-1">
                  {pecas.map((p) => (
                    <li key={p.id} className="flex items-center justify-between rounded border border-border px-2 py-1 text-sm">
                      <span className="truncate">{p.codigo} · {p.nome}</span>
                      <button type="button" aria-label="Remover" onClick={() => setPecas((l) => l.filter((x) => x.id !== p.id))}><X className="size-4" /></button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex items-start gap-3 rounded-lg border border-border p-3">
              <Switch checked={cega} onCheckedChange={setCega} />
              <div>
                <Label>Contagem cega</Label>
                <p className="text-xs text-muted-foreground">Quem conta não vê o saldo do sistema (recomendado).</p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button disabled={!podeCriar || criar.isPending} onClick={salvar}>
              {criar.isPending && <Loader2 className="mr-2 size-4 animate-spin" />} Criar e congelar saldo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
