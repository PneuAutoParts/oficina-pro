// FEAT-ORC-OS-001 — na OS: orçamentos feitos a partir dela (diagnóstico), resposta do cliente por item e
// itens recusados (oportunidade de retorno). Botão para montar o orçamento com cliente e veículo da OS.
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FileText, Plus, RotateCcw } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency, formatDate } from "@/lib/format";
import { supabase } from "@/lib/supabase";

interface OrcItem { id: string; nome_servico: string; subtotal: number | null; decisao: string | null; tipo: string | null }
interface Orc { id: string; numero: string; status: string; created_at: string; total_geral: number | null; aprovacao_respondida_em: string | null; aprovacao_token: string | null; orcamento_itens: OrcItem[] }

export function OrcamentosDaOS({ osId, podeCriar }: { osId: string; podeCriar: boolean }) {
  const q = useQuery({
    queryKey: ["os-orcamentos", osId],
    queryFn: async () => {
      const { data, error } = await supabase.from("orcamentos")
        .select("id,numero,status,created_at,total_geral,aprovacao_respondida_em,aprovacao_token,orcamento_itens(id,nome_servico,subtotal,decisao,tipo)")
        .eq("os_id", osId).order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as Orc[];
    },
  });
  const lista = q.data ?? [];
  const recusados = lista.flatMap((o) => o.orcamento_itens.filter((i) => i.decisao === "recusado").map((i) => ({ ...i, orc: o.numero, data: o.created_at })));
  const soma = (l: OrcItem[]) => l.reduce((t, i) => t + Number(i.subtotal ?? 0), 0);

  if (!podeCriar && lista.length === 0) return null;
  return (
    <Card data-testid="orcamentos-da-os">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-semibold"><FileText className="size-4" /> Orçamento para o cliente</p>
          {podeCriar && (
            <Button asChild size="sm" variant={lista.length ? "outline" : "default"}>
              <Link to="/orcamentos/novo" search={{ os: osId }}><Plus className="mr-1 size-4" /> {lista.length ? "Novo orçamento" : "Fazer orçamento do diagnóstico"}</Link>
            </Button>
          )}
        </div>
        {lista.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Depois do diagnóstico, monte o orçamento e mande o link de aprovação ao cliente (ou marque você mesmo o que ele aprovar ou recusar). Ao lançar, os itens entram nesta OS (os recusados ficam fora). A OS fica “Aguardando aprovação” no pátio enquanto isso.
          </p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {lista.map((o) => {
              const ap = o.orcamento_itens.filter((i) => i.decisao === "aprovado");
              const rc = o.orcamento_itens.filter((i) => i.decisao === "recusado");
              const pe = o.orcamento_itens.filter((i) => !i.decisao || i.decisao === "pendente");
              return (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <Link to="/orcamentos/$id" params={{ id: o.id }} className="font-medium hover:underline">{o.numero}</Link>
                  <span className="text-xs text-muted-foreground">{formatDate(o.created_at)} · {formatCurrency(Number(o.total_geral ?? 0))}</span>
                  <span className="text-xs">
                    <span className="text-success">{ap.length} aprovado(s) {formatCurrency(soma(ap))}</span> ·{" "}
                    <span className="text-destructive">{rc.length} recusado(s)</span> · <span className="text-muted-foreground">{pe.length} pendente(s)</span>
                  </span>
                  {/* FEAT-ORC-OS-001 4b: resposta pelo link */}
                  {o.aprovacao_respondida_em ? <span className="text-xs font-medium text-info" data-testid="os-orc-respondeu">cliente respondeu pelo link</span>
                    : o.aprovacao_token ? <span className="text-xs text-muted-foreground">link enviado</span> : null}
                  <StatusBadge status={o.status} />
                </li>
              );
            })}
          </ul>
        )}
        {recusados.length > 0 && (
          <div className="space-y-1 rounded-lg border border-warning-strong/40 bg-warning-strong/5 p-3" data-testid="oportunidades">
            <p className="flex items-center gap-2 text-xs font-semibold"><RotateCcw className="size-3.5" /> Recusados pelo cliente: oportunidade de retorno ({formatCurrency(soma(recusados))})</p>
            <ul className="text-xs text-muted-foreground">
              {recusados.map((i) => <li key={i.id}>• {i.nome_servico} — {formatCurrency(Number(i.subtotal ?? 0))} <span className="opacity-70">({i.orc})</span></li>)}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
