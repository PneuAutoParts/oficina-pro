// VEI-TIPO-001 — 5 tipos de veículo (no lugar de "diesel leve / linha leve") e ajuste de preço por tipo.
// O banco calcula veiculos.tipo_veiculo a partir da categoria detalhada (migration 091) — aqui ficam nomes, ícones,
// a categoria que cada tipo grava e a regra do preço. Fonte única para todas as telas.
import { Bike, Bus, Car, Truck, Package, type LucideIcon } from "lucide-react";

export type TipoVeiculo = "carro" | "picape" | "van" | "caminhao" | "moto";

export interface TipoInfo { id: TipoVeiculo; nome: string; curto: string; icone: LucideIcon; cor: string; categoria: string; categorias: string[]; exemplo: string }

export const TIPOS_VEICULO: TipoInfo[] = [
  { id: "carro", nome: "Carro", curto: "Carro", icone: Car, cor: "text-emerald-400", categoria: "passeio", categorias: ["passeio", "suv"], exemplo: "hatch, sedã, SUV" },
  { id: "picape", nome: "Picape e utilitário", curto: "Picape", icone: Package, cor: "text-sky-400", categoria: "picape", categorias: ["picape", "caminhonete", "utilitario"], exemplo: "Hilux, S10, Strada" },
  { id: "van", nome: "Van e furgão", curto: "Van", icone: Bus, cor: "text-amber-400", categoria: "van", categorias: ["van", "furgao"], exemplo: "Sprinter, Ducato, Master, Fiorino" },
  { id: "caminhao", nome: "Caminhão e ônibus", curto: "Caminhão", icone: Truck, cor: "text-red-400", categoria: "caminhao_leve", categorias: ["caminhao_leve", "caminhao", "micro_onibus", "onibus"], exemplo: "Daily, HR, Accelo, micro-ônibus" },
  { id: "moto", nome: "Moto", curto: "Moto", icone: Bike, cor: "text-purple-400", categoria: "moto", categorias: ["moto"], exemplo: "CG, Biz, Fazer" },
];

export const tipoInfo = (t: string | null | undefined): TipoInfo | null => TIPOS_VEICULO.find((x) => x.id === t) ?? null;
export const nomeTipo = (t: string | null | undefined) => tipoInfo(t)?.nome ?? "Tipo não informado";

/** mesmo mapeamento do banco (tipo_da_categoria) — para telas que ainda só têm a categoria */
export function tipoDaCategoria(categoria: string | null | undefined): TipoVeiculo | null {
  return TIPOS_VEICULO.find((x) => x.categorias.includes(String(categoria ?? "")))?.id ?? null;
}

/** ajustes padrão de uma oficina nova (a oficina muda em Configurações → Precificação) */
export const FATORES_PADRAO: Record<TipoVeiculo, number> = { carro: 1, picape: 1, van: 1.25, caminhao: 1.25, moto: 1 };

type Fatores = Partial<Record<string, number>> | null | undefined;
/** ajuste de preço do serviço para o tipo do veículo: o próprio do serviço → o da oficina → 1 (sem tipo = sem ajuste) */
export function fatorDoTipo(tipo: string | null | undefined, servicoFatores: Fatores, oficinaFatores: Fatores): number {
  if (!tipo) return 1;
  const s = Number(servicoFatores?.[tipo]);
  if (Number.isFinite(s) && s > 0) return s;
  const o = Number(oficinaFatores?.[tipo] ?? FATORES_PADRAO[tipo as TipoVeiculo]);
  return Number.isFinite(o) && o > 0 ? o : 1;
}

/** categoria pelo modelo — mesmo critério do banco (categoria_pelo_modelo, migration 091). null = não reconhecido */
export function categoriaPeloModelo(modelo: string | null | undefined, marca?: string | null): string | null {
  const t = ` ${`${marca ?? ""} ${modelo ?? ""}`.toLowerCase()} `;
  if (!t.trim()) return null;
  if (/(sprinter|master|ducato|jumper|boxer|transit|trafic|expert|vito|scudo|jumpy|kombi|furgao|furgão)/.test(t)) return "van";
  if (/(fiorino|kangoo|doblo|doblò|partner|berlingo)/.test(t)) return "furgao";
  if (/( hr |bongo|delivery|accelo|daily|cargo|atego|constellation|worker| vm |tector|actros|axor|scania|volvo fh|caminh)/.test(t)) return "caminhao_leve";
  if (/(onibus|ônibus|micro)/.test(t)) return "micro_onibus";
  if (/(l200|hilux|ranger|s10|s-10|amarok|triton|frontier|toro|strada|saveiro|montana|oroch|maverick|rampage|d-max|dmax| ram |navara)/.test(t)) return "picape";
  if (/(pajero|sw4|everest|mux|mu-x|land cruiser|trailblazer|compass|renegade|creta|tucson|sportage|ecosport|duster|tracker|kicks|hr-v|hrv|t-cross|nivus|tiggo)/.test(t)) return "suv";
  if (/( cg |biz|fazer|titan|bros|xre|factor|pop 110|cb |nmax|pcx|lander|crosser|neo )/.test(t)) return "moto";
  return null;
}
