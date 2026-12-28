// FEAT-DASH-001 — Painel por perfil. Os blocos vêm da configuração da empresa para o perfil do usuário
// (ou do padrão), e o banco só devolve os dados que o perfil pode ver (painel_dados).
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { RefreshCw, Settings2 } from "lucide-react";
import { BLOCOS } from "@/components/painel/BlocosPainel";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { AbasTela, ABAS_INICIO } from "@/components/shared/AbasTela";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { useCatalogoPainel, useMeusBlocos, usePainelDados } from "@/hooks/usePainel";
import { ROLE_LABEL } from "@/lib/permissoes";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({ meta: [{ title: "Painel | OficinaCalc Pro" }] }),
  component: PainelPage,
});

const iso = (d: Date) => d.toLocaleDateString("sv-SE");
function periodos() {
  const hoje = new Date();
  const lista: Array<{ value: string; label: string; inicio: string; fim: string }> = [];
  const ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  lista.push({ value: "mes", label: "Este mês (até hoje)", inicio: iso(ini), fim: iso(hoje) });
  const d7 = new Date(hoje); d7.setDate(d7.getDate() - 6);
  lista.push({ value: "7d", label: "Últimos 7 dias", inicio: iso(d7), fim: iso(hoje) });
  const d30 = new Date(hoje); d30.setDate(d30.getDate() - 29);
  lista.push({ value: "30d", label: "Últimos 30 dias", inicio: iso(d30), fim: iso(hoje) });
  for (let i = 1; i <= 12; i++) {
    const a = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1), b = new Date(hoje.getFullYear(), hoje.getMonth() - i + 1, 0);
    const nome = a.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    lista.push({ value: iso(a), label: nome.charAt(0).toUpperCase() + nome.slice(1), inicio: iso(a), fim: iso(b) });
  }
  return lista;
}

function PainelPage() {
  const { role } = useAuth();
  const opcoes = useMemo(periodos, []);
  const [periodo, setPeriodo] = useState("mes");
  const p = opcoes.find((o) => o.value === periodo) ?? opcoes[0]!;
  const catalogo = useCatalogoPainel();
  const meus = useMeusBlocos();
  const dados = usePainelDados(meus.data, p.inicio, p.fim);
  const titulos = Object.fromEntries((catalogo.data ?? []).map((c) => [c.id, c.titulo]));
  const liberados = new Set(dados.data?._blocos ?? []);
  const blocos = (meus.data ?? []).filter((b) => BLOCOS[b] && liberados.has(b) && dados.data?.[b] !== undefined);
  const podeConfigurar = role === "super_admin" || role === "gerencial";

  return (
    <div className="space-y-4">
      <AbasTela abas={ABAS_INICIO} rotulo="Início" />
      <PageHeader
        title="Painel"
        description={role ? `Visão de ${ROLE_LABEL[role]}. ${p.label}: ${new Date(`${p.inicio}T12:00:00`).toLocaleDateString("pt-BR")} a ${new Date(`${p.fim}T12:00:00`).toLocaleDateString("pt-BR")}.` : undefined}
        breadcrumbs={[{ label: "Início" }, { label: "Painel" }]}
        action={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Select value={periodo} onValueChange={setPeriodo}>
              <SelectTrigger className="min-w-0 flex-1 sm:w-52 sm:flex-none" data-testid="painel-periodo" aria-label="Período do painel"><SelectValue /></SelectTrigger>
              <SelectContent>{opcoes.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
            <Button variant="outline" size="icon" title="Atualizar" aria-label="Atualizar" onClick={() => void dados.refetch()}><RefreshCw className={`size-4 ${dados.isFetching ? "animate-spin" : ""}`} /></Button>
            {podeConfigurar && <Button variant="outline" asChild><Link to="/configuracoes/painel" data-testid="painel-configurar"><Settings2 className="mr-1 size-4" /> Configurar</Link></Button>}
          </div>
        }
      />
      {meus.isLoading || (dados.isLoading && (meus.data?.length ?? 0) > 0) ? <LoadingSkeleton cards={6} /> :
        dados.error ? <Card><CardContent className="p-4 text-sm text-danger">Não foi possível carregar o painel: {(dados.error as Error).message}</CardContent></Card> :
        !blocos.length ? (
          <Card><CardContent className="p-6 text-center text-sm text-muted-foreground" data-testid="painel-vazio">
            Nenhum bloco está ligado para o seu perfil. {podeConfigurar ? <Link to="/configuracoes/painel" className="text-primary underline">Escolher os blocos</Link> : "Peça ao administrador para configurar o painel."}
          </CardContent></Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="painel-blocos">
            {blocos.map((b) => {
              const def = BLOCOS[b]!;
              return <div key={b} className={def.largura === 2 ? "md:col-span-2" : ""}>{def.render(dados.data![b], titulos[b] ?? b)}</div>;
            })}
          </div>
        )}
    </div>
  );
}
