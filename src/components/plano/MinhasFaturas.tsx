// COBRANCA-001 — faturas da oficina (tela Meu plano): valor, vencimento, situação e link de pagamento.
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";

type Fatura = { id: string; competencia: string; descricao: string | null; valor_total: number; vencimento: string; status: string; link: string | null; pago_em: string | null };
const COR: Record<string, string> = { paga: "text-emerald-400", aberta: "text-amber-400", atrasada: "text-red-400" };
const TXT: Record<string, string> = { paga: "paga", aberta: "em aberto", atrasada: "atrasada" };

export function MinhasFaturas() {
  const { data = [] } = useQuery({ queryKey: ["minhas_faturas"], staleTime: 60_000, queryFn: async () => {
    const { data, error } = await supabase.rpc("minhas_faturas" as never); if (error) throw new Error(error.message); return (data ?? []) as unknown as Fatura[]; } });
  if (!data.length) return null;
  return (
    <Card data-testid="minhas-faturas">
      <CardHeader className="pb-2"><CardTitle className="text-base">Faturas</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="text-xs text-muted-foreground"><tr><th className="py-1 text-left font-normal">Mês</th><th className="text-left font-normal">Descrição</th><th className="text-right font-normal">Valor</th><th className="text-right font-normal">Vencimento</th><th className="text-right font-normal">Situação</th><th /></tr></thead>
          <tbody>{data.map((f) => (
            <tr key={f.id} className="border-t border-border/50">
              <td className="py-1.5">{f.competencia.slice(5, 7)}/{f.competencia.slice(0, 4)}</td>
              <td className="text-xs text-muted-foreground">{f.descricao}</td>
              <td className="text-right">{Number(f.valor_total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
              <td className="text-right">{new Date(`${f.vencimento}T12:00:00`).toLocaleDateString("pt-BR")}</td>
              <td className={`text-right ${COR[f.status] ?? ""}`}>{TXT[f.status] ?? f.status}{f.pago_em ? ` em ${new Date(f.pago_em).toLocaleDateString("pt-BR")}` : ""}</td>
              <td className="pl-2 text-right">{f.link && f.status !== "paga" && <a href={f.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline">Pagar <ExternalLink className="size-3" /></a>}</td>
            </tr>))}</tbody>
        </table>
        <p className="pt-2 text-[11px] text-muted-foreground">Pagamento por boleto, Pix ou cartão no link. Dúvidas sobre a cobrança? Fale com a gente.</p>
      </CardContent>
    </Card>
  );
}
