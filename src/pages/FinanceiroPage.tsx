import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownCircle, ArrowUpCircle, Banknote, ReceiptText, Wallet } from 'lucide-react'
import { ErrorState, LoadingState } from '@/components/DataState'
import { StatCard } from '@/components/StatCard'
import { StatusBadge } from '@/components/StatusBadge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { currency, formatDate, formatDateTime, safeNumber } from '@/lib/format'
import { supabase } from '@/lib/supabase'
import type { ContaPagar, ContaReceber } from '@/types/database'

interface Movimentacao {
  id: string
  tipo: 'entrada' | 'saida' | 'transferencia'
  categoria: string
  descricao: string
  valor: number
  origem: 'caixa' | 'banco' | 'pix'
  data_movimentacao: string
}

async function fetchFinanceiro() {
  const [receber, pagar, movimentacoes, notas] = await Promise.all([
    supabase.from('contas_receber').select('*,clientes(nome)').order('data_vencimento'),
    supabase.from('contas_pagar').select('*').order('data_vencimento'),
    supabase.from('movimentacoes_caixa').select('*').order('data_movimentacao', { ascending: false }).limit(20),
    supabase.from('notas_fiscais').select('id,numero_nfe,cliente_nome,valor_total_nfe,status,data_emissao').order('created_at', { ascending: false }).limit(10),
  ])
  for (const result of [receber, pagar, movimentacoes, notas]) if (result.error) throw result.error
  return {
    receber: (receber.data ?? []) as ContaReceber[],
    pagar: (pagar.data ?? []) as ContaPagar[],
    movimentacoes: (movimentacoes.data ?? []) as Movimentacao[],
    notas: (notas.data ?? []) as Array<Record<string, unknown>>,
  }
}

export default function FinanceiroPage() {
  const [tab, setTab] = useState('receber')
  const query = useQuery({ queryKey: ['financeiro'], queryFn: fetchFinanceiro })

  const metrics = useMemo(() => {
    const receber = (query.data?.receber ?? []).filter((item) => ['pendente', 'parcial', 'atrasado'].includes(item.status))
    const pagar = (query.data?.pagar ?? []).filter((item) => ['pendente', 'parcial', 'atrasado'].includes(item.status))
    const movimentacoes = query.data?.movimentacoes ?? []
    const entradas = movimentacoes.filter((item) => item.tipo === 'entrada').reduce((acc, item) => acc + safeNumber(item.valor), 0)
    const saidas = movimentacoes.filter((item) => item.tipo === 'saida').reduce((acc, item) => acc + safeNumber(item.valor), 0)
    return {
      aReceber: receber.reduce((acc, item) => acc + safeNumber(item.valor_saldo), 0),
      aPagar: pagar.reduce((acc, item) => acc + safeNumber(item.valor_saldo), 0),
      saldo: entradas - saidas,
      titulosReceber: receber.length,
      titulosPagar: pagar.length,
    }
  }, [query.data])

  if (query.isLoading) return <LoadingState label="Carregando módulo financeiro..." />
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Financeiro</h2>
        <p className="text-sm text-slate-400">Contas a receber, contas a pagar, caixa e notas fiscais no Supabase.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard title="A receber" value={currency.format(metrics.aReceber)} description={`${metrics.titulosReceber} título(s) em aberto`} icon={ArrowUpCircle} tone="emerald" />
        <StatCard title="A pagar" value={currency.format(metrics.aPagar)} description={`${metrics.titulosPagar} título(s) em aberto`} icon={ArrowDownCircle} tone="red" />
        <StatCard title="Saldo de caixa" value={currency.format(metrics.saldo)} description="Entradas menos saídas registradas" icon={Banknote} tone="blue" />
      </div>

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-3 border border-slate-800 bg-slate-900/60 lg:w-auto lg:grid-cols-3">
          <TabsTrigger value="receber">Contas a receber</TabsTrigger>
          <TabsTrigger value="pagar">Contas a pagar</TabsTrigger>
          <TabsTrigger value="caixa">Caixa e NFS-e</TabsTrigger>
        </TabsList>

        <TabsContent value="receber">
          <Card className="border-slate-800 bg-slate-900/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white"><ArrowUpCircle className="h-5 w-5 text-emerald-400" /> Títulos a receber</CardTitle>
              <CardDescription className="text-slate-400">Tabela public.contas_receber</CardDescription>
            </CardHeader>
            <CardContent>
              <FinanceiroTable tipo="receber" data={query.data?.receber ?? []} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pagar">
          <Card className="border-slate-800 bg-slate-900/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white"><ArrowDownCircle className="h-5 w-5 text-red-400" /> Títulos a pagar</CardTitle>
              <CardDescription className="text-slate-400">Tabela public.contas_pagar</CardDescription>
            </CardHeader>
            <CardContent>
              <FinanceiroTable tipo="pagar" data={query.data?.pagar ?? []} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="caixa">
          <div className="grid gap-6 xl:grid-cols-2">
            <Card className="border-slate-800 bg-slate-900/60">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-white"><Wallet className="h-5 w-5 text-blue-400" /> Últimas movimentações</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {(query.data?.movimentacoes ?? []).length === 0 ? (
                  <p className="text-sm text-slate-400">Nenhuma movimentação registrada.</p>
                ) : (
                  query.data?.movimentacoes.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{item.descricao}</p>
                        <p className="mt-1 text-xs capitalize text-slate-500">{item.origem} • {formatDateTime(item.data_movimentacao)}</p>
                      </div>
                      <p className={item.tipo === 'entrada' ? 'font-semibold text-emerald-300' : 'font-semibold text-red-300'}>
                        {item.tipo === 'entrada' ? '+' : '-'} {currency.format(safeNumber(item.valor))}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="border-slate-800 bg-slate-900/60">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-white"><ReceiptText className="h-5 w-5 text-violet-400" /> Notas fiscais</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {(query.data?.notas ?? []).length === 0 ? (
                  <p className="text-sm text-slate-400">Nenhuma nota fiscal registrada.</p>
                ) : (
                  query.data?.notas.map((nota) => (
                    <div key={String(nota.id)} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-medium text-white">NFS-e {String(nota.numero_nfe ?? 'sem número')}</p>
                        <StatusBadge status={String(nota.status ?? 'rascunho')} />
                      </div>
                      <p className="mt-1 text-sm text-slate-400">{String(nota.cliente_nome ?? 'Cliente não informado')}</p>
                      <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="text-slate-500">{formatDate(String(nota.data_emissao ?? ''))}</span>
                        <span className="font-semibold text-white">{currency.format(safeNumber(nota.valor_total_nfe))}</span>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function FinanceiroTable({ tipo, data }: { tipo: 'receber' | 'pagar'; data: Array<ContaReceber | ContaPagar> }) {
  if (data.length === 0) return <p className="text-sm text-slate-400">Nenhum título encontrado.</p>

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800">
      <Table>
        <TableHeader className="bg-slate-950/80">
          <TableRow className="border-slate-800 hover:bg-slate-950/80">
            <TableHead className="text-slate-400">Documento</TableHead>
            <TableHead className="text-slate-400">{tipo === 'receber' ? 'Cliente' : 'Favorecido'}</TableHead>
            <TableHead className="hidden text-slate-400 md:table-cell">Vencimento</TableHead>
            <TableHead className="text-slate-400">Status</TableHead>
            <TableHead className="text-right text-slate-400">Saldo</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((item) => (
            <TableRow key={item.id} className="border-slate-800 hover:bg-slate-800/30">
              <TableCell>
                <p className="font-medium text-white">{item.numero_documento}</p>
                <p className="mt-1 max-w-64 truncate text-xs text-slate-500">{item.descricao}</p>
              </TableCell>
              <TableCell className="text-sm text-slate-300">
                {tipo === 'receber' ? (item as ContaReceber).clientes?.nome ?? '—' : (item as ContaPagar).favorecido}
              </TableCell>
              <TableCell className="hidden text-sm text-slate-400 md:table-cell">{formatDate(item.data_vencimento)}</TableCell>
              <TableCell><StatusBadge status={item.status} /></TableCell>
              <TableCell className="text-right font-semibold text-white">{currency.format(safeNumber(item.valor_saldo))}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
