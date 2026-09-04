import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Calendar, ClipboardList, Eye, Fuel, Search, Timer } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState } from '@/components/DataState'
import { StatusBadge } from '@/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { currency, formatDate, formatDateTime, safeNumber } from '@/lib/format'
import { supabase } from '@/lib/supabase'
import type { OrdemServico } from '@/types/database'

interface OsServico {
  id: string
  nome_servico: string
  tempo_estimado: number
  tempo_real: number
  valor_unitario: number
  quantidade: number
  subtotal: number
  status: string
}

interface OsPeca {
  id: string
  nome_peca: string
  quantidade: number
  valor_unitario: number
  subtotal: number
}

interface Historico {
  id: string
  usuario_nome: string
  tipo_alteracao: string
  descricao: string
  diferenca_valor: number | null
  status_os_na_alteracao: string
  motivo_alteracao: string | null
  created_at: string
}

const statusOptions = ['todos', 'aberta', 'em_execucao', 'aguardando_peca', 'aguardando_aprovacao', 'concluida', 'faturada', 'cancelada']

export default function OsPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('todos')
  const [selected, setSelected] = useState<OrdemServico | null>(null)

  const osQuery = useQuery({
    queryKey: ['ordens_servico', status],
    queryFn: async () => {
      let query = supabase
        .from('ordens_servico')
        .select('*,clientes(id,nome,telefone),veiculos(id,placa,marca,modelo,is_diesel_leve)')
        .order('created_at', { ascending: false })
      if (status !== 'todos') query = query.eq('status', status)
      const { data, error } = await query
      if (error) throw error
      return (data ?? []) as OrdemServico[]
    },
  })

  const detailsQuery = useQuery({
    queryKey: ['ordem_servico_detalhes', selected?.id],
    enabled: Boolean(selected?.id),
    queryFn: async () => {
      const [servicos, pecas, historico] = await Promise.all([
        supabase.from('os_servicos').select('*').eq('os_id', selected!.id).order('ordem'),
        supabase.from('os_pecas').select('*').eq('os_id', selected!.id),
        supabase.from('os_historico_alteracoes').select('*').eq('os_id', selected!.id).order('created_at', { ascending: false }),
      ])
      for (const result of [servicos, pecas, historico]) if (result.error) throw result.error
      return {
        servicos: (servicos.data ?? []) as OsServico[],
        pecas: (pecas.data ?? []) as OsPeca[],
        historico: (historico.data ?? []) as Historico[],
      }
    },
  })

  const ordens = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (osQuery.data ?? []).filter((os) =>
      !term ||
      [os.numero, os.clientes?.nome, os.veiculos?.placa, os.veiculos?.modelo]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    )
  }, [osQuery.data, search])

  if (osQuery.isLoading) return <LoadingState label="Carregando ordens de serviço..." />
  if (osQuery.isError) return <ErrorState error={osQuery.error} onRetry={() => osQuery.refetch()} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Ordens de serviço</h2>
          <p className="text-sm text-slate-400">Base operacional já conectada; edição avançada/timer entram na próxima feature.</p>
        </div>
        <Badge variant="outline" className="border-blue-500/30 bg-blue-500/10 text-blue-300">FE-007 em continuação</Badge>
      </div>

      <Card className="border-slate-800 bg-slate-900/60">
        <CardHeader className="gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-white">Lista de OS</CardTitle>
            <CardDescription className="text-slate-400">{ordens.length} ordem(ns) encontrada(s)</CardDescription>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar OS, cliente ou placa" className="border-slate-700 bg-slate-950 pl-9 text-white placeholder:text-slate-600 sm:w-80" />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="border-slate-700 bg-slate-950 text-white sm:w-56"><SelectValue /></SelectTrigger>
              <SelectContent className="border-slate-700 bg-slate-950 text-white">
                {statusOptions.map((item) => <SelectItem key={item} value={item}>{item === 'todos' ? 'Todos os status' : item.replaceAll('_', ' ')}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {ordens.length === 0 ? (
            <EmptyState title="Nenhuma OS encontrada" description="Ajuste o filtro ou crie uma OS quando a FE-006 estiver habilitada." />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-800">
              <Table>
                <TableHeader className="bg-slate-950/80">
                  <TableRow className="border-slate-800 hover:bg-slate-950/80">
                    <TableHead className="text-slate-400">OS</TableHead>
                    <TableHead className="text-slate-400">Cliente / Veículo</TableHead>
                    <TableHead className="text-slate-400">Status</TableHead>
                    <TableHead className="hidden text-slate-400 md:table-cell">Abertura</TableHead>
                    <TableHead className="text-right text-slate-400">Total</TableHead>
                    <TableHead className="text-right text-slate-400">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ordens.map((os) => (
                    <TableRow key={os.id} className="border-slate-800 hover:bg-slate-800/30">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300">
                            <ClipboardList className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-semibold text-white">{os.numero}</p>
                            <p className="text-xs capitalize text-slate-500">{os.prioridade ?? 'normal'}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm text-slate-300">{os.clientes?.nome ?? '—'}</p>
                        <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                          {os.veiculos?.placa ?? 'Sem placa'} • {os.veiculos?.modelo ?? ''}
                          {os.veiculos?.is_diesel_leve ? <Fuel className="h-3 w-3 text-amber-400" /> : null}
                        </p>
                      </TableCell>
                      <TableCell><StatusBadge status={os.status} /></TableCell>
                      <TableCell className="hidden text-sm text-slate-400 md:table-cell">{formatDate(os.data_abertura)}</TableCell>
                      <TableCell className="text-right font-semibold text-white">{currency.format(safeNumber(os.total_geral))}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => setSelected(os)} className="text-slate-400 hover:bg-slate-800 hover:text-white">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto border-slate-800 bg-slate-950 text-slate-100 sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2 text-white">
              {selected?.numero} {selected ? <StatusBadge status={selected.status} /> : null}
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              {selected?.clientes?.nome} • {selected?.veiculos?.placa} • abertura {formatDateTime(selected?.data_abertura)}
            </DialogDescription>
          </DialogHeader>

          {detailsQuery.isLoading ? (
            <div className="py-10 text-center text-slate-400">Carregando detalhes...</div>
          ) : detailsQuery.isError ? (
            <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">Não foi possível carregar os detalhes.</div>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-2xl bg-slate-900 p-4">
                  <p className="text-xs text-slate-500">Mão de obra</p>
                  <p className="mt-1 text-lg font-bold text-white">{currency.format(safeNumber(selected?.total_mao_obra))}</p>
                </div>
                <div className="rounded-2xl bg-slate-900 p-4">
                  <p className="text-xs text-slate-500">Peças</p>
                  <p className="mt-1 text-lg font-bold text-white">{currency.format(safeNumber(selected?.total_pecas))}</p>
                </div>
                <div className="rounded-2xl bg-blue-500/10 p-4">
                  <p className="text-xs text-blue-300">Total geral</p>
                  <p className="mt-1 text-lg font-bold text-white">{currency.format(safeNumber(selected?.total_geral))}</p>
                </div>
              </div>

              <div>
                <h3 className="mb-3 flex items-center gap-2 font-semibold text-white"><Timer className="h-4 w-4 text-blue-400" /> Serviços</h3>
                <div className="space-y-2">
                  {(detailsQuery.data?.servicos ?? []).map((servico) => (
                    <div key={servico.id} className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-medium text-slate-100">{servico.nome_servico}</p>
                        <p className="text-xs text-slate-500">Estimado {servico.tempo_estimado}h • Real {servico.tempo_real}h</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={servico.status} />
                        <span className="font-semibold text-white">{currency.format(safeNumber(servico.subtotal))}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-semibold text-white">Peças</h3>
                <div className="space-y-2">
                  {(detailsQuery.data?.pecas ?? []).length === 0 ? (
                    <p className="text-sm text-slate-500">Nenhuma peça vinculada.</p>
                  ) : (
                    detailsQuery.data?.pecas.map((peca) => (
                      <div key={peca.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                        <p className="text-sm text-slate-200">{peca.quantidade}× {peca.nome_peca}</p>
                        <p className="font-semibold text-white">{currency.format(safeNumber(peca.subtotal))}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div>
                <h3 className="mb-3 flex items-center gap-2 font-semibold text-white"><Calendar className="h-4 w-4 text-violet-400" /> Histórico de alterações</h3>
                <div className="space-y-2">
                  {(detailsQuery.data?.historico ?? []).length === 0 ? (
                    <p className="text-sm text-slate-500">Nenhuma alteração registrada ainda.</p>
                  ) : (
                    detailsQuery.data?.historico.map((item) => (
                      <div key={item.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-white">{item.tipo_alteracao.replaceAll('_', ' ')}</p>
                          <p className="text-xs text-slate-500">{formatDateTime(item.created_at)}</p>
                        </div>
                        <p className="mt-1 text-sm text-slate-400">{item.descricao}</p>
                        <p className="mt-1 text-xs text-slate-500">{item.usuario_nome} • status {item.status_os_na_alteracao}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
