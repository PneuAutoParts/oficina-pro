import type { ConfigOficina } from '@/types/database'
import { safeNumber } from './format'

export interface PrecificacaoCalculada {
  custoFixoTotal: number
  custoVariavelTotal: number
  custoPessoalTotal: number
  horasProdutivas: number
  custoHora: number
  valorVendaBase: number
  valorDieselLeve: number
  valorLinhaLeve: number
}

export function calcularPrecificacao(config?: ConfigOficina | null): PrecificacaoCalculada {
  const custoFixoTotal = (config?.custos_fixos ?? []).reduce((acc, item) => acc + safeNumber(item.valor), 0)
  const custoVariavelTotal = (config?.custos_variaveis ?? []).reduce((acc, item) => acc + safeNumber(item.valor), 0)
  const custoPessoalTotal =
    safeNumber(config?.num_mecanicos, 0) *
    (safeNumber(config?.salario_medio) * (1 + safeNumber(config?.encargos_percentual) / 100) + safeNumber(config?.beneficios_por_func))
  const horasProdutivas =
    safeNumber(config?.num_mecanicos, 0) *
    safeNumber(config?.dias_uteis, 0) *
    safeNumber(config?.horas_dia, 0) *
    (safeNumber(config?.eficiencia_percentual) / 100) *
    (1 - safeNumber(config?.absenteismo_percentual) / 100)
  const custoHora = horasProdutivas > 0 ? (custoFixoTotal + custoVariavelTotal + custoPessoalTotal) / horasProdutivas : 0
  const valorVendaBase = custoHora > 0 ? custoHora / (1 - safeNumber(config?.margem_lucro, 45) / 100) : 0

  return {
    custoFixoTotal,
    custoVariavelTotal,
    custoPessoalTotal,
    horasProdutivas,
    custoHora,
    valorVendaBase,
    valorDieselLeve: valorVendaBase * safeNumber(config?.fator_diesel_leve, 1.25),
    valorLinhaLeve: valorVendaBase * safeNumber(config?.fator_linha_leve, 1),
  }
}
