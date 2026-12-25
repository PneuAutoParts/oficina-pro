// PRECO-001 — preço dos serviços pelo custo da oficina (fonte única para orçamento, Nova OS, OS e catálogo).
//   sugerido = tempo padrão × valor da hora da oficina × ajuste da complexidade × ajuste do tipo de veículo
//   preço fixo do catálogo (valor_venda), conforme a escolha da oficina (config_oficina.modo_preco_fixo):
//     'todos' → o fixo vale igual para qualquer veículo (padrão)
//     'carro' → o fixo é o do carro; os outros tipos recebem o ajuste do tipo (relativo ao do carro)
import { fatorDoTipo } from "@/lib/tipoVeiculo";

export const COMPLEXIDADES_INFO = [
  { id: "basico", nome: "Básico", padrao: 1 },
  { id: "intermediario", nome: "Intermediário", padrao: 1.15 },
  { id: "avancado", nome: "Avançado", padrao: 1.3 },
  { id: "especializado", nome: "Especializado", padrao: 1.5 },
] as const;

type Mapa = Record<string, number> | null | undefined;
export interface ConfigPreco { fatores_tipo?: Mapa; fatores_complexidade?: Mapa; modo_preco_fixo?: string | null }
export interface ServicoPreco { tempo_padrao: number; complexidade?: string | null; valor_venda?: number | null; fatores_tipo?: unknown }

export function fatorComplexidade(c: string | null | undefined, cfg: ConfigPreco | null | undefined): number {
  if (!c) return 1;
  const v = Number(cfg?.fatores_complexidade?.[c] ?? COMPLEXIDADES_INFO.find((x) => x.id === c)?.padrao ?? 1);
  return Number.isFinite(v) && v > 0 ? v : 1;
}

export interface Preco { sugerido: number; fixo: number | null; aplicado: number; fatorTipo: number; fatorComplexidade: number; tempo: number; origem: "fixo" | "fixo_ajustado" | "sugerido" }

/** preço do serviço para um veículo de determinado tipo (null = tipo não informado → sem ajuste de tipo) */
export function precoServico(s: ServicoPreco, tipo: string | null | undefined, valorHora: number, cfg: ConfigPreco | null | undefined): Preco {
  const ft = fatorDoTipo(tipo, s.fatores_tipo as Mapa, cfg?.fatores_tipo);
  const fc = fatorComplexidade(s.complexidade, cfg);
  const sugerido = round2(Number(s.tempo_padrao || 0) * valorHora * fc * ft);
  const fixo = s.valor_venda != null && Number(s.valor_venda) > 0 ? Number(s.valor_venda) : null;
  const tempo = round2(Number(s.tempo_padrao || 0) * ft);
  if (fixo == null) return { sugerido, fixo, aplicado: sugerido, fatorTipo: ft, fatorComplexidade: fc, tempo, origem: "sugerido" };
  if (cfg?.modo_preco_fixo === "carro" && tipo) {
    const fCarro = fatorDoTipo("carro", s.fatores_tipo as Mapa, cfg?.fatores_tipo) || 1;
    return { sugerido, fixo, aplicado: round2(fixo * (ft / fCarro)), fatorTipo: ft, fatorComplexidade: fc, tempo, origem: "fixo_ajustado" };
  }
  return { sugerido, fixo, aplicado: fixo, fatorTipo: ft, fatorComplexidade: fc, tempo, origem: "fixo" };
}

/** diferença do preço cobrado para o sugerido (−18 = 18% abaixo do sugerido) */
export function diferencaPercentual(cobrado: number, sugerido: number): number | null {
  if (!sugerido || !cobrado) return null;
  return Math.round(((cobrado - sugerido) / sugerido) * 100);
}

const round2 = (v: number) => Math.round(v * 100) / 100;
