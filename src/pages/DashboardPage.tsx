import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Banknote,
  CalendarClock,
  Car,
  CircleDollarSign,
  ClipboardList,
  Fuel,
  Gauge,
  Users,
} from 'lucide-react'
import { Link } from 'react-router'
import { ErrorState, LoadingState } from '@/components/DataState'
import { StatCard } from '@/components/StatCard'
import { StatusBadge } from '@/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useConfigOficina } from '@/hooks/useConfigOficina'
import { currency, formatDate, safeNumber } from '@/lib/format'
import { calcularPrecificacao } from '@/lib/pricing'
import { supabase } from '@/lib/supabase'
import type { ContaPagar, ContaReceber, OrdemServico, Veiculo } from '@/types/database'

interface DashboardData {
  clientesAtivos: number
  veiculos: Veiculo[]
  ordens: OrdemServico[]
  contasReceber: ContaReceber[]
  contasPagar: ContaPagar[]
}

async function fetchDashboard(): Promise<DashboardData> {
  const [clientes, veiculos, ordens, receber, pagar] = await Promise.all([
    supabase.from('clientes').select('id', { count: 'exact', head: true }).eq('ativo', true),
    supabase.from('veiculos').select('id,placa,marca,modelo,combustivel,categoria,is_diesel_leve,ativo').eq('ativo', true),
    supabase
      .from('ordens_servico')
      .select('id,numero,status,data_abertura,data_prevista,total_geral,prioridade,clientes(id,nome,telefone),veiculos(id,placa,marca,modelo,is_diesel_leve)')
      .order('created_at', { ascending: false })
      .limit(20),
    supabase.from('contas_receber').select('id,numero_documento,descricao,valor_original,valor_saldo,data_vencimento,status,clientes(nome)'),
    supabase.from('contas_pagar').select('id,numero_documento,descricao,categoria,favorecido,valor_original,valor_saldo,data_vencimento,status'),
  ])

  for (const result of [clientes, veiculos, ordens, receber, pagar]) {
    if (result.error) throw result.error
  }

  return {
    clientesAtivos: clientes.count ?? 0,
    veiculos: (veiculos.data ?? []) as unknown as Veiculo[],
    ordens: (ordens.data ?? []) as unknown as OrdemServico[],
    contasReceber: (receber.data ?? []) as unknown as ContaReceber[],
    contasPagar: (pagar.data ?? []) as unknown as ContaPagar[],
  }
}

export default function DashboardPage() {
  const dashboard = useQuery({ queryKey: ['dashboard'], queryFn: fetchDashboard })
  const config = useConfigOficina()

  const metrics = useMemo(() => {
    const data = dashboard.data
    const ordens = data?.ordens ?? []
    const veiculos = data?.veiculos ?? []
    const contasReceber = data?.contasReceber ?? []
    const contasPagar = data?.contasPagar ?? []

    const abertas = ordens.filter((os) => !['faturada', 'cancelada'].includes(os.status)).length
    const diesel = veiculos.filter((veiculo) => veiculo.is_diesel_leve).length
    const aReceber = contasReceber
      .filter((conta) => ['pendente', 'parcial', 'atrasado'].includes(conta.status))
      .reduce((acc, conta) => acc + safeNumber(conta.valor_saldo), 0)
    const aPagar = contasPagar
      .filter((conta) => ['pendente', 'parcial', 'atrasado'].includes(conta.status))
      .reduce((acc, conta) => acc + safeNumber(conta.valor_saldo), 0)
    const faturamentoMes = ordens
      .filter((os) => {
        if (os.status !== 'faturada' || !os.data_faturamento) return false
        const data = new Date(os.data_faturamento)
        const agora = new Date()
        return data.getMonth() === agora.getMonth() && data.getFullYear() === agora.getFullYear()
      })
      .reduce((acc, os) => acc + safeNumber(os.total_geral), 0)

    const statusCount = ordens.reduce<Record<string, number>>((acc, os) => {
      acc[os.status] = (acc[os.status] ?? 0) + 1
      return acc
    }, {})

    return { abertas, diesel, aReceber, aPagar, faturamentoMes, statusCount }
  }, [dashboard.data])

  if (dashboard.isLoading) return <LoadingState label="Carregando painel gerencial..." />
  if (dashboard.isError) return <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />

  const pricing = calcularPrecificacao(config.data)
  const ordens = dashboard.data?.ordens ?? []
  const recentes = ordens.slice(0, 6)
  const proximas = [...(dashboard.data?.contasReceber ?? []), ...(dashboard.data?.contasPagar ?? [])]
    .filter((item) => ['pendente', 'parcial', 'atrasado'].includes(item.status))
    .sort((a, b) => new Date(a.data_vencimento).getTime() - new Date(b.data_vencimento).getTime())
    .slice(0, 6)

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Faturamento do mês" value={currency.format(metrics.faturamentoMes)} description="OS faturadas no período" icon={CircleDollarSign} tone="emerald" />
        <StatCard title="OS em operação" value={String(metrics.abertas)} description="Abertas, execução ou aguardando" icon={ClipboardList} tone="blue" />
        <StatCard title="Clientes ativos" value={String(dashboard.data?.clientesAtivos ?? 0)} description="Base cadastrada no Supabase" icon={Users} tone="violet" />
        <StatCard title="Diesel leve" value={String(metrics.diesel)} description={`${dashboard.data?.veiculos.length ?? 0} veículos ativos`} icon={Fuel} tone="amber" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_.8fr]">
        <Card className="border-slate-800 bg-slate-900/60">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="text-white">Ordens de serviço recentes</CardTitle>
              <CardDescription className="text-slate-400">Dados reais da tabela ordens_servico</CardDescription>
            </div>
            <Button asChild variant="outline" className="border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800">
              <Link to="/os">
                Ver todas <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
                Nenhuma ordem de serviço encontrada.
              </div>
            ) : (
              recentes.map((os) => (
                <div key={os.id} className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-white">{os.numero}</p>
                      <StatusBadge status={os.status} />
                      {os.veiculos?.is_diesel_leve ? <Badge className="bg-amber-500/15 text-amber-300 hover:bg-amber-500/15">Diesel leve</Badge> : null}
                    </div>
                    <p className="mt-1 truncate text-sm text-slate-400">
                      {os.clientes?.nome ?? 'Cliente não informado'} • {os.veiculos?.placa ?? 'Sem placa'} • {os.veiculos?.modelo ?? ''}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:text-right">
                    <div>
                      <p className="text-sm text-slate-500">Abertura</p>
                      <p className="text-sm text-slate-300">{formatDate(os.data_abertura)}</p>
                    </div>
                    <p className="font-semibold text-white">{currency.format(safeNumber(os.total_geral))}</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-slate-800 bg-slate-900/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <Gauge className="h-5 w-5 text-blue-400" /> Precificação atual
              </CardTitle>
              <CardDescription className="text-slate-400">Calculada a partir da config_oficina</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <div className="rounded-2xl bg-slate-950/70 p-4">
                <p className="text-xs text-slate-500">Custo real da hora técnica</p>
                <p className="mt-1 text-2xl font-bold text-white">{currency.format(pricing.custoHora)}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4">
                  <p className="text-xs text-amber-200/80">Diesel leve</p>
                  <p className="mt-1 font-bold text-amber-200">{currency.format(pricing.valorDieselLeve)}</p>
                </div>
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4">
                  <p className="text-xs text-emerald-200/80">Linha leve</p>
                  <p className="mt-1 font-bold text-emerald-200">{currency.format(pricing.valorLinhaLeve)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-800 bg-slate-900/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <CalendarClock className="h-5 w-5 text-amber-400" /> Próximos vencimentos
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {proximas.length === 0 ? (
                <p className="text-sm text-slate-400">Nenhum título pendente no momento.</p>
              ) : (
                proximas.map((item) => {
                  const isReceber = 'clientes' in item
                  return (
                    <div key={item.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="truncate text-sm font-medium text-white">{item.descricao}</p>
                        <Badge variant="outline" className={isReceber ? 'border-emerald-500/30 text-emerald-300' : 'border-red-500/30 text-red-300'}>
                          {isReceber ? 'Receber' : 'Pagar'}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{formatDate(item.data_vencimento)}</p>
                      <p className="mt-1 text-sm font-semibold text-slate-200">{currency.format(safeNumber(item.valor_saldo))}</p>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-slate-800 bg-slate-900/60 md:col-span-2">
          <CardHeader>
            <CardTitle className="text-white">Distribuição das OS por status</CardTitle>
            <CardDescription className="text-slate-400">Visão operacional das últimas 20 ordens</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(metrics.statusCount).length === 0 ? (
              <p className="text-sm text-slate-400">Sem dados para montar o gráfico.</p>
            ) : (
              Object.entries(metrics.statusCount).map(([status, total]) => {
                const percent = Math.round((total / Math.max(ordens.length, 1)) * 100)
                return (
                  <div key={status}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <StatusBadge status={status} />
                      <span className="text-slate-400">{total} OS • {percent}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400" style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <Banknote className="h-5 w-5 text-emerald-400" /> Posição financeira
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-slate-500">A receber</p>
              <p className="text-xl font-bold text-emerald-300">{currency.format(metrics.aReceber)}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">A pagar</p>
              <p className="text-xl font-bold text-red-300">{currency.format(metrics.aPagar)}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <p className="text-sm text-slate-500">Resultado projetado</p>
              <p className="text-lg font-bold text-white">{currency.format(metrics.aReceber - metrics.aPagar)}</p>
            </div>
            <Button asChild variant="outline" className="w-full border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800">
              <Link to="/financeiro">
                <Car className="mr-2 h-4 w-4" /> Abrir financeiro
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
