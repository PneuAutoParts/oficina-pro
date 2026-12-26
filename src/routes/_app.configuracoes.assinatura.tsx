// PLANO-GATE-001 — "Meu plano": plano atual, limites, uso de usuários e pedido de troca de plano.
// A troca em si é feita pelo administrador da plataforma; aqui a oficina só pede (vai para Plataforma → Contatos do site).
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Loader2, Minus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { usePlano } from "@/hooks/usePlano";
import { useUso } from "@/hooks/useUso";
import { UsoDoMes } from "@/components/plano/UsoDoMes";
import { MinhasFaturas } from "@/components/plano/MinhasFaturas";
import { supabase } from "@/lib/supabase";
import { COMPARACAO, ORDEM, PLANOS, incluiNoPlano, mensalNoAnual, nivelPlano, nomePlano, reais, type PlanoId } from "@/lib/planos";

export const Route = createFileRoute("/_app/configuracoes/assinatura")({
  validateSearch: (s: Record<string, unknown>): { plano?: PlanoId | undefined } => ({ plano: ORDEM.includes(s["plano"] as PlanoId) ? (s["plano"] as PlanoId) : undefined }),
  component: MeuPlanoPage,
});

const STATUS: Record<string, [string, string]> = {
  teste: ["Em teste", "bg-info-strong/15 text-info"], ativa: ["Ativa", "bg-success-strong/15 text-success"],
  atrasada: ["Pagamento atrasado", "bg-warning-strong/15 text-warning"], cancelada: ["Cancelada", "bg-danger-strong/15 text-danger"],
};

function MeuPlanoPage() {
  const { plano: sugerido } = Route.useSearch();
  const { data, isLoading, plano } = usePlano();
  const uso = useUso(); // USO-001
  const { user } = useAuth();
  const { config } = useConfigOficina();
  const [enviando, setEnviando] = useState<PlanoId | null>(null);
  const [pedido, setPedido] = useState<PlanoId | null>(null);
  const oficina = (config as { nome_oficina?: string | null } | null)?.nome_oficina ?? "Oficina";

  const pedir = async (alvo: PlanoId) => {
    if (!user?.email) return;
    setEnviando(alvo);
    const { error } = await (supabase.rpc as unknown as (fn: string, a: Record<string, unknown>) => Promise<{ error: { message: string } | null }>)("site_lead_registrar", {
      p_nome: user.email.split("@")[0] ?? "Usuário", p_oficina: oficina, p_telefone: null, p_email: user.email, p_cidade: null,
      p_mensagem: `Pedido de troca de plano: de ${plano ? nomePlano(plano) : "?"} para ${nomePlano(alvo)}.`, p_origem: `troca-plano:${alvo}`, p_site: null,
    });
    setEnviando(null);
    if (error) { toast.error("Não foi possível enviar o pedido. Tente de novo."); return; }
    setPedido(alvo);
    toast.success(`Pedido enviado. Vamos falar com você para liberar o plano ${nomePlano(alvo)}.`);
  };

  if (isLoading || !data) return <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Carregando plano…</div>;
  const [stTxt, stCor] = STATUS[data.status] ?? [data.status, ""];
  let grupoAnterior = "";

  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader title="Meu plano" description="O plano da oficina define quais telas e limites estão liberados. Para mudar de plano, peça aqui: a troca é feita pela nossa equipe." breadcrumbs={[{ label: "Configurações" }, { label: "Meu plano" }]} />

      <Card data-testid="meu-plano-atual">
        <CardContent className="flex flex-wrap items-center gap-x-8 gap-y-3 p-5 text-sm">
          <div><p className="text-xs text-muted-foreground">Plano</p><p className="text-2xl font-bold">{nomePlano(data.plano)}</p></div>
          <div><p className="text-xs text-muted-foreground">Situação</p><span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${stCor}`}>{stTxt}</span></div>
          {data.periodo && <div><p className="text-xs text-muted-foreground">Cobrança</p><p className="font-medium">{data.periodo === "anual" ? "Anual" : "Mensal"}</p></div>}
          {data.proximo_vencimento && <div><p className="text-xs text-muted-foreground">Próximo vencimento</p><p className="font-medium">{new Date(`${data.proximo_vencimento}T12:00:00`).toLocaleDateString("pt-BR")}</p></div>}
          <div><p className="text-xs text-muted-foreground">Usuários ativos</p><p className="font-medium" data-testid="meu-plano-usuarios">{data.usuarios_ativos} {data.limite_usuarios ? `de ${data.limite_usuarios}` : "(ilimitado)"}</p></div>
          {data.limite_notas > 0 && <div><p className="text-xs text-muted-foreground">Notas por mês</p><p className="font-medium">até {data.limite_notas}</p></div>}
          {data.limite_consultas > 0 && <div><p className="text-xs text-muted-foreground">Consultas de placa/CPF por mês</p><p className="font-medium">até {data.limite_consultas}</p></div>}
        </CardContent>
      </Card>

      {uso.data && uso.data.notas !== undefined && <UsoDoMes uso={uso.data} />}
      <MinhasFaturas />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PLANOS.map((p) => {
          const atual = p.id === data.plano, acima = nivelPlano(p.id) > nivelPlano(data.plano);
          return (
            <Card key={p.id} data-testid={`mp-plano-${p.id}`} className={atual ? "border-primary ring-1 ring-primary" : sugerido === p.id ? "border-warning-strong" : ""}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-base">{p.nome}{atual && <Badge>Seu plano</Badge>}</CardTitle>
                <p className="text-xs text-muted-foreground">{p.resumo}</p>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p><span className="text-2xl font-bold">{reais(p.mensal)}</span><span className="text-muted-foreground">/mês</span><span className="block text-xs text-muted-foreground">ou {reais(mensalNoAnual(p))}/mês no anual · {p.usuarios}</span></p>
                {!atual && (
                  <Button className="w-full" size="sm" variant={acima ? "default" : "outline"} disabled={enviando !== null || pedido === p.id} onClick={() => void pedir(p.id)} data-testid={`mp-pedir-${p.id}`}>
                    {enviando === p.id && <Loader2 className="mr-1 size-3.5 animate-spin" />}
                    {pedido === p.id ? "Pedido enviado" : acima ? `Quero o ${p.nome}` : `Mudar para o ${p.nome}`}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">O que cada plano libera</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto" tabIndex={0} role="region" aria-label="Faturas">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="text-xs text-muted-foreground"><th className="py-1 text-left font-medium">Funcionalidade</th>{PLANOS.map((p) => <th key={p.id} className={`py-1 text-center font-medium ${p.id === data.plano ? "text-primary" : ""}`}>{p.nome}</th>)}</tr></thead>
            <tbody>
              {COMPARACAO.map(([grupo, item, minimo, obs]) => {
                const cab = grupo !== grupoAnterior; grupoAnterior = grupo;
                return [
                  cab && <tr key={`g-${grupo}`}><td colSpan={5} className="pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-primary">{grupo}</td></tr>,
                  <tr key={item} className="border-t border-border/50">
                    <td className="py-1.5">{item}{obs && <span className="ml-2 text-[11px] text-warning-strong">({obs})</span>}</td>
                    {ORDEM.map((id) => <td key={id} className="text-center">{incluiNoPlano(minimo, id) ? <Check className="mx-auto size-4 text-success-strong" /> : <Minus className="mx-auto size-3.5 text-muted-foreground/40" />}</td>)}
                  </tr>,
                ];
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
