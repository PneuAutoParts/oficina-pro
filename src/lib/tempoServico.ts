// TEMPO-001 — tempo sugerido de cada serviço, da fonte mais forte para a mais fraca:
//   1) 'real'  : tempo real mediano nas OS (cronômetro ou informado ao concluir), com 5+ execuções
//   2) 'preco' : estimado pelo preço mais cobrado ÷ (valor da hora × complexidade), com 3+ execuções
//   (o tempo 'informado' à mão fica no catálogo e passa na frente das sugestões)
// Por tipo de veículo: quando há 5+ execuções reais no tipo e no carro, mede quanto o tipo demora a mais.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { fatorComplexidade, type ConfigPreco } from "@/lib/precoServico";

export const MIN_REAL = 5;
// Obs.: o fallback de preço usa todos os veículos quando o carro tem poucas execuções. Na oficina principal o preço
// cobrado foi o mesmo para carro e van/caminhão (mediana 1,00 em 159 serviços), então não infla a base.
export const MIN_PRECO = 3;

export interface EstatServico { servico_id: string; tipo_veiculo: string | null; n_preco: number; preco_mediano: number | null; n_real: number; tempo_real_mediano: number | null }
export type MapaEstat = Map<string, Record<string, EstatServico>>;

export const ORIGEM_TEMPO: Record<string, string> = { informado: "informado", preco: "estimado pelo preço", real: "aprendido nas OS" };

/** carrega as estatísticas da filial (a API devolve no máximo 1000 linhas por vez) */
export function useServicosEstatisticas(enabled = true) {
  return useQuery({
    queryKey: ["servicos_estatisticas"],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<MapaEstat> => {
      // uma chamada só (a função devolve tudo em jsonb)
      const { data, error } = await (supabase.rpc as unknown as (f: string) => Promise<{ data: Array<{ s: string; t: string; np: number; pm: number | null; nr: number; tr: number | null }> | null; error: { message: string } | null }>)("servicos_estatisticas");
      if (error) throw new Error(error.message);
      const mapa: MapaEstat = new Map();
      for (const r of data ?? []) {
        const m = mapa.get(r.s) ?? {};
        m[r.t] = { servico_id: r.s, tipo_veiculo: r.t, n_preco: Number(r.np), preco_mediano: r.pm == null ? null : Number(r.pm), n_real: Number(r.nr), tempo_real_mediano: r.tr == null ? null : Number(r.tr) };
        mapa.set(r.s, m);
      }
      return mapa;
    },
  });
}

export interface TempoSugerido { horas: number; origem: "real" | "preco"; base: number; detalhe: string }

const quarto = (h: number) => Math.max(0.25, Math.round(h * 4) / 4); // arredonda em 15 min

/** tempo sugerido para o serviço (base carro) */
export function tempoSugerido(
  s: { id: string; complexidade?: string | null },
  estat: MapaEstat | undefined, valorHora: number, cfg: ConfigPreco | null | undefined,
): TempoSugerido | null {
  const e = estat?.get(s.id); if (!e) return null;
  const tot = e["todos"];
  // tempo real com base carro: usa o do carro; o geral só se quase tudo (80%+) foi carro ou sem tipo,
  // para não somar o "a mais" de van/caminhão duas vezes (o ajuste por tipo entra depois)
  const realCarro = e["carro"];
  if (realCarro && realCarro.n_real >= MIN_REAL && realCarro.tempo_real_mediano) {
    return { horas: quarto(realCarro.tempo_real_mediano), origem: "real", base: realCarro.n_real, detalhe: `aprendido em ${realCarro.n_real} OS de carro` };
  }
  const leves = (realCarro?.n_real ?? 0) + (e["sem_tipo"]?.n_real ?? 0);
  if (tot && tot.n_real >= MIN_REAL && tot.tempo_real_mediano && leves / tot.n_real >= 0.8) {
    return { horas: quarto(tot.tempo_real_mediano), origem: "real", base: tot.n_real, detalhe: `aprendido em ${tot.n_real} OS` };
  }
  if (!(valorHora > 0)) return null;
  const carro = e["carro"];
  const ref = carro && carro.n_preco >= MIN_PRECO && carro.preco_mediano ? carro : tot && tot.n_preco >= MIN_PRECO && tot.preco_mediano ? tot : null;
  if (!ref?.preco_mediano) return null;
  const horas = ref.preco_mediano / (valorHora * fatorComplexidade(s.complexidade, cfg));
  if (!(horas > 0) || horas > 40) return null;
  return { horas: quarto(horas), origem: "preco", base: ref.n_preco, detalhe: `pelo preço mais cobrado (R$ ${ref.preco_mediano.toFixed(2).replace(".", ",")}, ${ref.n_preco} OS)` };
}

/** quanto o tipo demora em relação ao carro, medido nas OS (null = ainda sem dados suficientes) */
export function fatorTipoMedido(servicoId: string, tipo: string, estat: MapaEstat | undefined): { fator: number; base: number } | null {
  const e = estat?.get(servicoId); const c = e?.["carro"]; const t = e?.[tipo];
  if (!c || !t || c.n_real < MIN_REAL || t.n_real < MIN_REAL || !c.tempo_real_mediano || !t.tempo_real_mediano) return null;
  return { fator: Math.round((t.tempo_real_mediano / c.tempo_real_mediano) * 100) / 100, base: Math.min(c.n_real, t.n_real) };
}

/** fator medido por tipo juntando todos os serviços (mediana dos fatores por serviço) */
export function fatoresTipoMedidosGerais(estat: MapaEstat | undefined, tipos: readonly string[]): Record<string, { fator: number; servicos: number } | null> {
  const out: Record<string, { fator: number; servicos: number } | null> = {};
  for (const tipo of tipos) {
    if (tipo === "carro") { out[tipo] = null; continue; }
    const fs: number[] = [];
    for (const id of estat?.keys() ?? []) { const f = fatorTipoMedido(id, tipo, estat); if (f) fs.push(f.fator); }
    fs.sort((a, b) => a - b);
    out[tipo] = fs.length >= 3 ? { fator: fs[Math.floor(fs.length / 2)]!, servicos: fs.length } : null;
  }
  return out;
}
