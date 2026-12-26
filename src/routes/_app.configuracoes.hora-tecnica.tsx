// CFG-HUB-002 — Assistente da hora técnica: Custos → Horas produtivas → Precificação, numa tela só, com o resultado
// (custo da hora e preço de venda) sempre visível no topo. Reaproveita as três telas como estão (cada passo salva
// pelo seu próprio botão Salvar); as três ficam montadas, então trocar de passo não perde o que foi digitado.
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { formatCurrency } from "@/lib/format";
import { ConfiguracoesCustosPage } from "./_app.configuracoes.custos";
import { ConfiguracoesEquipePage } from "./_app.configuracoes.equipe";
import { ConfiguracoesPrecificacaoPage } from "./_app.configuracoes.precificacao";

export const Route = createFileRoute("/_app/configuracoes/hora-tecnica")({
  head: () => ({ meta: [{ title: "Hora técnica | OficinaCalc Pro" }] }),
  component: AssistenteHoraTecnica,
});

const PASSOS = [
  { titulo: "Custos da oficina", ajuda: "Tudo o que a oficina gasta por mês, fixo e variável." },
  { titulo: "Horas produtivas", ajuda: "Quantas horas a equipe tem para vender no mês." },
  { titulo: "Precificação", ajuda: "Margem e fatores: transformam o custo da hora no preço de venda." },
];

function AssistenteHoraTecnica() {
  const [passo, setPasso] = useState(0);
  const { precificacao: p } = useConfigOficina();
  const custoMes = p ? p.custo_fixo_total + p.custo_variavel_total + p.custo_pessoal_total : null;
  const n = (v: number | null | undefined, f: (x: number) => string) => (v == null || !Number.isFinite(v) ? "—" : f(v));

  return (
    <div className="space-y-4">
      <PageHeader title="Hora técnica" description="Monte o custo da hora técnica e o preço de venda em 3 passos. Salve em cada passo; o resultado no topo atualiza na hora."
        breadcrumbs={[{ label: "Configurações" }, { label: "Hora técnica" }]} />

      <Card className="sticky top-0 z-10 border-primary/40 bg-card/95 backdrop-blur" data-testid="ht-resumo">
        <CardContent className="grid grid-cols-2 gap-3 p-3 text-sm sm:grid-cols-4">
          <div><p className="text-xs text-muted-foreground">Custo da oficina / mês</p><p className="font-semibold tabular-nums">{n(custoMes, formatCurrency)}</p></div>
          <div><p className="text-xs text-muted-foreground">Horas produtivas / mês</p><p className="font-semibold tabular-nums">{n(p?.horas_produtivas, (x) => `${x.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`)}</p></div>
          <div><p className="text-xs text-muted-foreground">Custo da hora técnica</p><p className="text-lg font-semibold tabular-nums text-warning-soft">{n(p?.custo_hora, formatCurrency)}</p></div>
          <div><p className="text-xs text-muted-foreground">Preço de venda da hora</p><p className="text-lg font-semibold tabular-nums text-success">{n(p?.valor_venda_base, formatCurrency)}</p></div>
        </CardContent>
      </Card>

      <ol className="grid gap-2 sm:grid-cols-3" data-testid="ht-passos">
        {PASSOS.map((x, i) => (
          <li key={x.titulo}>
            <button type="button" onClick={() => setPasso(i)} data-testid={`ht-passo-${i + 1}`}
              className={`flex w-full items-start gap-2 rounded-lg border p-3 text-left transition-colors ${i === passo ? "border-primary bg-primary/10" : "hover:bg-muted"}`}>
              <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${i < passo ? "bg-success-solid text-white" : i === passo ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                {i < passo ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span><span className="block text-sm font-medium">{x.titulo}</span><span className="block text-xs text-muted-foreground">{x.ajuda}</span></span>
            </button>
          </li>
        ))}
      </ol>

      {/* as três telas ficam montadas; só a do passo atual aparece */}
      <div className={passo === 0 ? "" : "hidden"}><ConfiguracoesCustosPage embutido /></div>
      <div className={passo === 1 ? "" : "hidden"}><ConfiguracoesEquipePage embutido /></div>
      <div className={passo === 2 ? "" : "hidden"}><ConfiguracoesPrecificacaoPage embutido /></div>

      <div className="flex items-center justify-between border-t pt-3">
        <Button variant="outline" disabled={passo === 0} onClick={() => setPasso((x) => x - 1)}><ArrowLeft className="mr-1 size-4" /> Voltar</Button>
        <p className="hidden text-xs text-muted-foreground sm:block">Lembre de clicar em <b>Salvar</b> no passo antes de avançar.</p>
        {passo < PASSOS.length - 1
          ? <Button onClick={() => setPasso((x) => x + 1)} data-testid="ht-avancar">Próximo: {PASSOS[passo + 1]!.titulo} <ArrowRight className="ml-1 size-4" /></Button>
          : <Button variant="outline" asChild><Link to="/configuracoes">Concluir</Link></Button>}
      </div>
    </div>
  );
}
