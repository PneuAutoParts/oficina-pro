import type { StatusOS, TipoVeiculo } from "@/types/database";

export interface OsRecente {
  numero: string;
  cliente: string;
  veiculo: string;
  tipo: TipoVeiculo;
  status: StatusOS;
  valor: number;
  data: string;
}

export const tipoVeiculoMix = [
  { name: "Diesel Leve", value: 62 },
  { name: "Linha Leve", value: 38 },
];

export const faturamentoCategoria = [
  { categoria: "Injeção", valor: 52400 },
  { categoria: "Motor", valor: 41800 },
  { categoria: "Freios", valor: 22350 },
  { categoria: "Suspensão", valor: 18900 },
  { categoria: "Elétrica", valor: 15600 },
  { categoria: "Revisão", valor: 33270 },
];

export const faturamentoMensal = [
  { mes: "Mar", valor: 132400 },
  { mes: "Abr", valor: 145800 },
  { mes: "Mai", valor: 138900 },
  { mes: "Jun", valor: 161200 },
  { mes: "Jul", valor: 163950 },
  { mes: "Ago", valor: 184320 },
];

export const topServicos = [
  { servico: "Bicos injetores", quantidade: 34 },
  { servico: "Troca de óleo", quantidade: 29 },
  { servico: "Bomba injetora", quantidade: 21 },
  { servico: "Freios dianteiros", quantidade: 18 },
  { servico: "Turbina", quantidade: 12 },
];

export const osRecentes: OsRecente[] = [
  {
    numero: "1042",
    cliente: "Transportes Vale Sul",
    veiculo: "Iveco Daily 35-150",
    tipo: "diesel_leve",
    status: "em_execucao",
    valor: 4820,
    data: "2026-08-11",
  },
  {
    numero: "1041",
    cliente: "Carlos Menezes",
    veiculo: "Fiat Ducato 2.3",
    tipo: "diesel_leve",
    status: "aguardando_peca",
    valor: 3190,
    data: "2026-08-11",
  },
  {
    numero: "1040",
    cliente: "Padaria Estrela",
    veiculo: "Renault Master",
    tipo: "diesel_leve",
    status: "concluida",
    valor: 2760,
    data: "2026-08-10",
  },
  {
    numero: "1039",
    cliente: "Ana Beatriz Lima",
    veiculo: "VW Gol 1.6",
    tipo: "linha_leve",
    status: "faturada",
    valor: 890,
    data: "2026-08-10",
  },
  {
    numero: "1038",
    cliente: "Log Express",
    veiculo: "Mercedes Sprinter 415",
    tipo: "diesel_leve",
    status: "em_execucao",
    valor: 6240,
    data: "2026-08-09",
  },
  {
    numero: "1037",
    cliente: "Marcos Pereira",
    veiculo: "Toyota Hilux SRV",
    tipo: "diesel_leve",
    status: "aberta",
    valor: 1980,
    data: "2026-08-09",
  },
  {
    numero: "1036",
    cliente: "Distribuidora Norte",
    veiculo: "Peugeot Boxer",
    tipo: "diesel_leve",
    status: "concluida",
    valor: 5310,
    data: "2026-08-08",
  },
  {
    numero: "1035",
    cliente: "Juliana Rocha",
    veiculo: "Honda Civic",
    tipo: "linha_leve",
    status: "faturada",
    valor: 1240,
    data: "2026-08-08",
  },
  {
    numero: "1034",
    cliente: "Frigorífico Bom Corte",
    veiculo: "Ford Transit",
    tipo: "diesel_leve",
    status: "cancelada",
    valor: 0,
    data: "2026-08-07",
  },
  {
    numero: "1033",
    cliente: "Rafael Antunes",
    veiculo: "Chevrolet S10 2.8",
    tipo: "diesel_leve",
    status: "faturada",
    valor: 3670,
    data: "2026-08-07",
  },
];
