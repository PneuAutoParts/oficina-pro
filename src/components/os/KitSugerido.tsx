// FEAT-OS-KIT-001 — "kit" de cada serviço: peças que costumam acompanhar o serviço, tiradas do histórico
// (RPC sugerir_pecas_servico, migration 042): primeiro as usadas neste veículo, depois no mesmo modelo, depois geral.
// Usado no orçamento (novo e edição) e na OS. Quem chama decide o que "adicionar" faz (linha do orçamento ou peça na OS).
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Loader2, PackagePlus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { formatCurrency, formatDate } from "@/lib/format";
import { supabase } from "@/lib/supabase";

export interface PecaSugerida {
  peca_id: string;
  codigo: string | null;
  nome: string;
  valor_venda: number | null;
  estoque: number | null;
  origem: "este_veiculo" | "mesmo_modelo" | "geral";
  vezes: number;
  base: number;
  pct: number;
  qtd_sugerida: number;
  ultima_vez: string | null;
}
export interface PecaParaAdicionar { peca_id: string; codigo: string | null; nome: string; valor_venda: number; quantidade: number }

const ORIGEM: Record<PecaSugerida["origem"], string> = {
  este_veiculo: "neste veículo",
  mesmo_modelo: "no mesmo modelo",
  geral: "em todos os veículos",
};

function SecaoServico({ servicoId, nome, veiculoId, jaIncluidas, aberta, alternar, onAdicionar }: {
  servicoId: string | null; nome: string; veiculoId: string | null; jaIncluidas: Set<string>;
  aberta: boolean; alternar: () => void; onAdicionar: (itens: PecaParaAdicionar[]) => Promise<void> | void;
}) {
  const q = useQuery({
    queryKey: ["kit-sugerido", servicoId, nome, veiculoId],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("sugerir_pecas_servico", {
        p_servico_id: servicoId as string, p_nome_servico: nome, p_veiculo_id: (veiculoId ?? undefined) as string, p_limite: 8,
      });
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as PecaSugerida[];
    },
  });
  const lista = q.data ?? [];
  const [marcadas, setMarcadas] = useState<Record<string, boolean>>({});
  const [qtd, setQtd] = useState<Record<string, number>>({});
  const [salvando, setSalvando] = useState(false);
  // padrão: marcadas as que aparecem em ≥ 40% (ou já usadas neste veículo em ≥ 2 visitas) e ainda não incluídas
  useEffect(() => {
    const m: Record<string, boolean> = {};
    const qq: Record<string, number> = {};
    for (const p of lista) {
      m[p.peca_id] = !jaIncluidas.has(p.peca_id) && (p.pct >= 40 || (p.origem === "este_veiculo" && p.vezes >= 2));
      qq[p.peca_id] = Number(p.qtd_sugerida) || 1;
    }
    setMarcadas(m); setQtd(qq);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data]);

  const escolhidas = lista.filter((p) => marcadas[p.peca_id] && !jaIncluidas.has(p.peca_id));
  const adicionar = async () => {
    setSalvando(true);
    try {
      await onAdicionar(escolhidas.map((p) => ({ peca_id: p.peca_id, codigo: p.codigo, nome: p.nome, valor_venda: Number(p.valor_venda ?? 0), quantidade: qtd[p.peca_id] || 1 })));
    } finally {
      setSalvando(false);
    }
  };
  const origemTopo = lista[0]?.origem;

  return (
    <div className="rounded-lg border border-border" data-kit={nome}>
      <button type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm" onClick={alternar}>
        <span className="flex items-center gap-2 font-medium">
          {aberta ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}{nome}
        </span>
        <span className="text-xs text-muted-foreground">
          {q.isLoading ? "buscando…" : lista.length ? `${lista.length} peça(s) · ${ORIGEM[origemTopo!]}` : "sem histórico de peças"}
        </span>
      </button>
      {aberta && (
        <div className="space-y-2 border-t border-border px-3 py-2">
          {q.error && <p className="text-xs text-destructive">{(q.error as Error).message}</p>}
          {!q.isLoading && lista.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma peça do estoque costuma acompanhar este serviço no histórico.</p>}
          {lista.length > 0 && (
            <ul className="space-y-1.5">
              {lista.map((p) => {
                const ja = jaIncluidas.has(p.peca_id);
                const q1 = qtd[p.peca_id] ?? 1;
                const semEstoque = p.estoque != null && Number(p.estoque) < q1;
                return (
                  <li key={p.peca_id} className={`flex flex-wrap items-center gap-2 text-sm ${ja ? "opacity-60" : ""}`} data-sugestao={p.codigo ?? p.nome}>
                    <Checkbox checked={!ja && !!marcadas[p.peca_id]} disabled={ja} onCheckedChange={(v) => setMarcadas((m) => ({ ...m, [p.peca_id]: v === true }))} aria-label={`Incluir ${p.nome}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{p.codigo && <span className="mr-1 font-mono text-xs text-muted-foreground">{p.codigo}</span>}{p.nome}</p>
                      <p className="text-xs sm:text-[11px] text-muted-foreground">
                        {ja ? "já incluída · " : ""}em {p.vezes} de {p.base} ({String(p.pct).replace(".", ",")}%) {ORIGEM[p.origem]}
                        {p.ultima_vez ? ` · última ${formatDate(p.ultima_vez)}` : ""} · estoque {Number(p.estoque ?? 0).toLocaleString("pt-BR")}
                        {semEstoque && <span className="ml-1 font-medium text-warning">(insuficiente)</span>}
                      </p>
                    </div>
                    <input type="number" min={1} step={1} value={q1} disabled={ja} aria-label={`Quantidade de ${p.nome}`}
                      onChange={(e) => setQtd((x) => ({ ...x, [p.peca_id]: Math.max(1, Number(e.target.value) || 1) }))}
                      className="h-7 w-16 rounded-md border border-border bg-background px-2 text-right text-sm" />
                    <span className="w-20 text-right text-xs">{formatCurrency(Number(p.valor_venda ?? 0) * q1)}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {lista.length > 0 && (
            <div className="flex justify-end">
              <Button size="sm" disabled={salvando || escolhidas.length === 0} onClick={() => void adicionar()}>
                {salvando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <PackagePlus className="mr-1 size-4" />}
                Adicionar {escolhidas.length} peça(s)
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** quadro com uma seção por serviço (só serviços distintos) */
export function KitSugerido({ servicos, veiculoId, pecasJaIncluidas, onAdicionar, titulo = "Peças que costumam acompanhar" }: {
  servicos: Array<{ servico_id: string | null; nome: string }>;
  veiculoId: string | null;
  pecasJaIncluidas: string[];
  onAdicionar: (itens: PecaParaAdicionar[]) => Promise<void> | void;
  titulo?: string;
}) {
  const unicos = useMemo(() => {
    const vistos = new Set<string>();
    return servicos.filter((s) => {
      const k = s.servico_id ?? s.nome.trim().toUpperCase();
      if (!k || vistos.has(k)) return false;
      vistos.add(k);
      return true;
    });
  }, [servicos]);
  const ja = useMemo(() => new Set(pecasJaIncluidas), [pecasJaIncluidas]);
  const [aberta, setAberta] = useState<string | null>(null);
  const chave = (s: { servico_id: string | null; nome: string }) => s.servico_id ?? s.nome;
  // abre automaticamente o último serviço incluído
  const ultimo = unicos.length ? chave(unicos[unicos.length - 1]!) : null;
  useEffect(() => { setAberta(ultimo); }, [ultimo]);

  if (!unicos.length) return null;
  return (
    <Card data-testid="kit-sugerido">
      <CardContent className="space-y-2 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-warning-strong" /> {titulo}</p>
        <p className="text-xs sm:text-[11px] text-muted-foreground">
          Pelo histórico de OS: primeiro o que este veículo já usou nesse serviço, depois o mesmo modelo. Confira antes de adicionar.
          {!veiculoId && " Selecione o veículo para sugestões mais precisas."}
        </p>
        {unicos.map((s) => (
          <SecaoServico key={chave(s)} servicoId={s.servico_id} nome={s.nome} veiculoId={veiculoId} jaIncluidas={ja}
            aberta={aberta === chave(s)} alternar={() => setAberta((a) => (a === chave(s) ? null : chave(s)))} onAdicionar={onAdicionar} />
        ))}
      </CardContent>
    </Card>
  );
}
