// FE-009 (parte 1) — histórico de alterações da OS: quem mudou o quê, quando e quanto.
// Registrado pelo próprio banco (migration 106) ao mexer em serviços, peças, desconto, cliente, veículo e km;
// junta as trocas de status (os_status_historico). Só leitura; fechado por padrão para não poluir a tela.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, History } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import { FASES } from "@/hooks/useStatusConfig";
import { supabase } from "@/lib/supabase";

interface Evento { id: string; quando: string; texto: string; quem: string | null; dif: number | null; tipo: string }

const nomeStatus = (s: string) => FASES.os.find((f) => f.fase === s)?.nome ?? s;

export function HistoricoOS({ osId }: { osId: string }) {
  const [aberto, setAberto] = useState(false);
  const q = useQuery({
    queryKey: ["os-historico", osId],
    queryFn: async () => {
      const [alt, st] = await Promise.all([
        supabase.from("os_historico_alteracoes" as never).select("id,created_at,descricao,usuario_nome,diferenca_valor,tipo_alteracao")
          .eq("os_id", osId).order("created_at", { ascending: false }).limit(300),
        supabase.from("os_status_historico" as never).select("id,entrou_em,status,origem").eq("os_id", osId).order("entrou_em", { ascending: false }).limit(100),
      ]);
      if (alt.error) throw new Error(alt.error.message);
      if (st.error) throw new Error(st.error.message);
      const a = ((alt.data ?? []) as Array<{ id: string; created_at: string; descricao: string; usuario_nome: string | null; diferenca_valor: number | null; tipo_alteracao: string }>)
        .map((r): Evento => ({ id: r.id, quando: r.created_at, texto: r.descricao, quem: r.usuario_nome, dif: r.diferenca_valor == null ? null : Number(r.diferenca_valor), tipo: r.tipo_alteracao }));
      const s = ((st.data ?? []) as Array<{ id: string; entrou_em: string; status: string }>)
        .map((r): Evento => ({ id: r.id, quando: r.entrou_em, texto: `Status: ${nomeStatus(r.status)}`, quem: null, dif: null, tipo: "STATUS" }));
      return [...a, ...s].sort((x, y) => y.quando.localeCompare(x.quando));
    },
  });
  const eventos = q.data ?? [];
  // desconto: a diferença é o desconto (reduz o total), então mostra com o sinal invertido
  const efeito = (e: Evento) => (e.dif == null || e.dif === 0 ? null : e.tipo === "ALTERAR_VALOR" ? -e.dif : e.dif);

  return (
    <Card data-testid="historico-os">
      <CardContent className="p-0">
        <button type="button" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}
          className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold">
          <span className="flex items-center gap-2"><History className="size-4" aria-hidden /> Histórico de alterações {eventos.length > 0 && <span className="font-normal text-muted-foreground">({eventos.length})</span>}</span>
          <ChevronDown className={`size-4 transition-transform ${aberto ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {aberto && (
          <div className="border-t border-border px-4 py-3">
            {q.isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p>
              : eventos.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma alteração registrada ainda. O sistema registra sozinho, a partir de agora, cada serviço ou peça adicionado, removido ou alterado, e o desconto.</p>
              : (
                <ol className="space-y-2 text-sm" data-testid="historico-lista">
                  {eventos.map((e) => {
                    const v = efeito(e);
                    return (
                      <li key={e.tipo + e.id} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-border/50 pb-2 last:border-0">
                        <span>{e.texto}{e.quem ? <span className="text-muted-foreground"> · {e.quem}</span> : null}</span>
                        <span className="flex items-baseline gap-3 text-xs text-muted-foreground">
                          {v != null && <span className={v > 0 ? "font-semibold text-success" : "font-semibold text-danger"}>{v > 0 ? "+" : "−"}{formatCurrency(Math.abs(v))}</span>}
                          {new Date(e.quando).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            <p className="pt-2 text-[11px] text-muted-foreground">Valores: efeito no total da OS. O registro não pode ser alterado nem apagado.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
