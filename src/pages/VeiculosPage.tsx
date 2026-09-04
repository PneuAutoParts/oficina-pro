import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, Car, Edit, Fuel, Loader2, Plus, RotateCcw, Search, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState, ErrorState, LoadingState } from '@/components/DataState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { detectarDieselLeve } from '@/lib/diesel'
import { isValidPlaca, normalizePlaca } from '@/lib/format'
import { supabase } from '@/lib/supabase'
import type { Cliente, Veiculo } from '@/types/database'

interface VeiculoFormState {
  placa: string
  marca: string
  modelo: string
  ano: string
  ano_modelo: string
  cor: string
  combustivel: Veiculo['combustivel']
  categoria: Veiculo['categoria']
  renavam: string
  chassi: string
  quilometragem: string
  cliente_id: string
  is_diesel_leve: boolean
  observacoes: string
}

const emptyForm: VeiculoFormState = {
  placa: '',
  marca: '',
  modelo: '',
  ano: '',
  ano_modelo: '',
  cor: '',
  combustivel: 'diesel',
  categoria: 'passeio',
  renavam: '',
  chassi: '',
  quilometragem: '',
  cliente_id: '',
  is_diesel_leve: false,
  observacoes: '',
}

function veiculoToForm(veiculo: Veiculo): VeiculoFormState {
  return {
    placa: veiculo.placa,
    marca: veiculo.marca,
    modelo: veiculo.modelo,
    ano: veiculo.ano ? String(veiculo.ano) : '',
    ano_modelo: veiculo.ano_modelo ? String(veiculo.ano_modelo) : '',
    cor: veiculo.cor ?? '',
    combustivel: veiculo.combustivel,
    categoria: veiculo.categoria,
    renavam: veiculo.renavam ?? '',
    chassi: veiculo.chassi ?? '',
    quilometragem: veiculo.quilometragem ? String(veiculo.quilometragem) : '',
    cliente_id: veiculo.cliente_id ?? '',
    is_diesel_leve: veiculo.is_diesel_leve,
    observacoes: veiculo.observacoes ?? '',
  }
}

function nullable(value: string) {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

function numberOrNull(value: string) {
  const parsed = Number(value)
  return value.trim() !== '' && Number.isFinite(parsed) ? parsed : null
}

export default function VeiculosPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'todos' | 'diesel' | 'leve'>('todos')
  const [showInactive, setShowInactive] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Veiculo | null>(null)
  const [form, setForm] = useState<VeiculoFormState>(emptyForm)
  const [consulting, setConsulting] = useState(false)

  const clientesQuery = useQuery({
    queryKey: ['clientes-ativos'],
    queryFn: async () => {
      const { data, error } = await supabase.from('clientes').select('id,nome').eq('ativo', true).order('nome')
      if (error) throw error
      return (data ?? []) as Array<Pick<Cliente, 'id' | 'nome'>>
    },
  })

  const veiculosQuery = useQuery({
    queryKey: ['veiculos', showInactive],
    queryFn: async () => {
      let query = supabase
        .from('veiculos')
        .select('*,clientes(id,nome)')
        .order('created_at', { ascending: false })
      if (!showInactive) query = query.eq('ativo', true)
      const { data, error } = await query
      if (error) throw error
      return (data ?? []) as Veiculo[]
    },
  })

  useEffect(() => {
    setForm((current) => ({
      ...current,
      is_diesel_leve: detectarDieselLeve(current.combustivel, current.modelo),
    }))
  }, [form.combustivel, form.modelo])

  const saveMutation = useMutation({
    mutationFn: async (payload: VeiculoFormState) => {
      const body = {
        placa: normalizePlaca(payload.placa),
        marca: payload.marca.trim(),
        modelo: payload.modelo.trim(),
        ano: numberOrNull(payload.ano),
        ano_modelo: numberOrNull(payload.ano_modelo),
        cor: nullable(payload.cor),
        combustivel: payload.combustivel,
        categoria: payload.categoria,
        renavam: nullable(payload.renavam),
        chassi: nullable(payload.chassi),
        quilometragem: numberOrNull(payload.quilometragem) ?? 0,
        cliente_id: payload.cliente_id || null,
        is_diesel_leve: detectarDieselLeve(payload.combustivel, payload.modelo),
        dados_api: { origem: editing ? 'edicao_manual' : 'cadastro_manual', consulta_externa: 'pendente_apibrasil' },
        observacoes: nullable(payload.observacoes),
        updated_at: new Date().toISOString(),
      }

      if (editing) {
        const { error } = await supabase.from('veiculos').update(body).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('veiculos').insert({ ...body, ativo: true })
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast.success(editing ? 'Veículo atualizado' : 'Veículo cadastrado')
      setDialogOpen(false)
      setEditing(null)
      setForm(emptyForm)
      queryClient.invalidateQueries({ queryKey: ['veiculos'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Erro ao salvar veículo'),
  })

  const archiveMutation = useMutation({
    mutationFn: async ({ veiculo, ativo }: { veiculo: Veiculo; ativo: boolean }) => {
      const { error } = await supabase
        .from('veiculos')
        .update({ ativo, updated_at: new Date().toISOString() })
        .eq('id', veiculo.id)
      if (error) throw error
    },
    onSuccess: (_data, variables) => {
      toast.success(variables.ativo ? 'Veículo reativado' : 'Veículo arquivado')
      queryClient.invalidateQueries({ queryKey: ['veiculos'] })
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Erro ao alterar veículo'),
  })

  const veiculos = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (veiculosQuery.data ?? []).filter((veiculo) => {
      const matchesFilter = filter === 'todos' || (filter === 'diesel' ? veiculo.is_diesel_leve : !veiculo.is_diesel_leve)
      const matchesSearch =
        !term ||
        [veiculo.placa, veiculo.marca, veiculo.modelo, veiculo.clientes?.nome]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term))
      return matchesFilter && matchesSearch
    })
  }, [filter, search, veiculosQuery.data])

  function openNew() {
    setEditing(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  function openEdit(veiculo: Veiculo) {
    setEditing(veiculo)
    setForm(veiculoToForm(veiculo))
    setDialogOpen(true)
  }

  async function consultarPlaca() {
    const placa = normalizePlaca(form.placa)
    if (!isValidPlaca(placa)) {
      toast.error('Informe uma placa válida no formato Mercosul ou antigo')
      return
    }

    setConsulting(true)
    try {
      const { data, error } = await supabase.from('veiculos').select('*').eq('placa', placa).maybeSingle()
      if (error) throw error
      if (data) {
        setEditing(data as Veiculo)
        setForm(veiculoToForm(data as Veiculo))
        toast.success('Veículo localizado na base atual')
      } else {
        toast.info('Placa válida. A consulta APIBrasil será conectada via Edge Function; preencha manualmente por enquanto.')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao consultar placa')
    } finally {
      setConsulting(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isValidPlaca(form.placa)) {
      toast.error('Placa inválida')
      return
    }
    if (!form.marca.trim() || !form.modelo.trim()) {
      toast.error('Marca e modelo são obrigatórios')
      return
    }
    saveMutation.mutate(form)
  }

  if (veiculosQuery.isLoading) return <LoadingState label="Carregando veículos..." />
  if (veiculosQuery.isError) return <ErrorState error={veiculosQuery.error} onRetry={() => veiculosQuery.refetch()} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Veículos</h2>
          <p className="text-sm text-slate-400">FE-003 • Placa, vínculo com cliente e detecção automática de diesel leve</p>
        </div>
        <Button onClick={openNew} className="bg-blue-600 text-white hover:bg-blue-500">
          <Plus className="mr-2 h-4 w-4" /> Novo veículo
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-slate-800 bg-slate-900/60">
          <CardContent className="p-5">
            <p className="text-sm text-slate-500">Total exibido</p>
            <p className="mt-1 text-2xl font-bold text-white">{veiculos.length}</p>
          </CardContent>
        </Card>
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardContent className="p-5">
            <p className="text-sm text-amber-200/70">Diesel leve</p>
            <p className="mt-1 text-2xl font-bold text-amber-200">{veiculos.filter((v) => v.is_diesel_leve).length}</p>
          </CardContent>
        </Card>
        <Card className="border-emerald-500/20 bg-emerald-500/5">
          <CardContent className="p-5">
            <p className="text-sm text-emerald-200/70">Linha leve / outros</p>
            <p className="mt-1 text-2xl font-bold text-emerald-200">{veiculos.filter((v) => !v.is_diesel_leve).length}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-800 bg-slate-900/60">
        <CardHeader className="gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <CardTitle className="text-white">Frota cadastrada</CardTitle>
            <CardDescription className="text-slate-400">Dados da tabela public.veiculos com cliente relacionado</CardDescription>
          </div>
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar placa, modelo ou cliente"
                className="border-slate-700 bg-slate-950 pl-9 text-white placeholder:text-slate-600 md:w-80"
              />
            </div>
            <Select value={filter} onValueChange={(value) => setFilter(value as typeof filter)}>
              <SelectTrigger className="border-slate-700 bg-slate-950 text-white md:w-44"><SelectValue /></SelectTrigger>
              <SelectContent className="border-slate-700 bg-slate-950 text-white">
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="diesel">Diesel leve</SelectItem>
                <SelectItem value="leve">Linha leve</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setShowInactive((value) => !value)} className="border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800">
              {showInactive ? 'Ocultar inativos' : 'Mostrar inativos'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {veiculos.length === 0 ? (
            <EmptyState
              title="Nenhum veículo encontrado"
              description="Cadastre um veículo ou ajuste os filtros."
              action={<Button onClick={openNew} className="bg-blue-600 text-white hover:bg-blue-500"><Plus className="mr-2 h-4 w-4" /> Cadastrar veículo</Button>}
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-800">
              <Table>
                <TableHeader className="bg-slate-950/80">
                  <TableRow className="border-slate-800 hover:bg-slate-950/80">
                    <TableHead className="text-slate-400">Veículo</TableHead>
                    <TableHead className="text-slate-400">Cliente</TableHead>
                    <TableHead className="hidden text-slate-400 lg:table-cell">Categoria</TableHead>
                    <TableHead className="hidden text-slate-400 md:table-cell">KM</TableHead>
                    <TableHead className="text-slate-400">Tipo</TableHead>
                    <TableHead className="text-slate-400">Status</TableHead>
                    <TableHead className="text-right text-slate-400">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {veiculos.map((veiculo) => (
                    <TableRow key={veiculo.id} className="border-slate-800 hover:bg-slate-800/30">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300">
                            <Car className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-semibold tracking-wide text-white">{veiculo.placa}</p>
                            <p className="text-xs text-slate-500">{veiculo.marca} {veiculo.modelo} {veiculo.ano ? `• ${veiculo.ano}` : ''}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-slate-300">{veiculo.clientes?.nome ?? '—'}</TableCell>
                      <TableCell className="hidden text-sm capitalize text-slate-300 lg:table-cell">{veiculo.categoria.replace('_', ' ')}</TableCell>
                      <TableCell className="hidden text-sm text-slate-400 md:table-cell">{veiculo.quilometragem?.toLocaleString('pt-BR') ?? '—'} km</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={veiculo.is_diesel_leve ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}>
                          <Fuel className="mr-1 h-3 w-3" /> {veiculo.is_diesel_leve ? 'Diesel leve' : 'Linha leve'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={veiculo.ativo ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-slate-600 bg-slate-800 text-slate-400'}>
                          {veiculo.ativo ? 'Ativo' : 'Inativo'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(veiculo)} className="text-slate-400 hover:bg-slate-800 hover:text-white">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => archiveMutation.mutate({ veiculo, ativo: !veiculo.ativo })}
                            className={veiculo.ativo ? 'text-red-400 hover:bg-red-500/10' : 'text-emerald-400 hover:bg-emerald-500/10'}
                          >
                            {veiculo.ativo ? <Archive className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto border-slate-800 bg-slate-950 text-slate-100 sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="text-white">{editing ? 'Editar veículo' : 'Novo veículo'}</DialogTitle>
            <DialogDescription className="text-slate-400">
              Validação de placa local e detecção automática de diesel leve. A APIBrasil será integrada por Edge Function para proteger o token.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-5">
            <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4">
              <div className="grid gap-3 md:grid-cols-[1fr_auto]">
                <div className="space-y-2">
                  <Label htmlFor="placa">Placa *</Label>
                  <Input
                    id="placa"
                    value={form.placa}
                    onChange={(event) => setForm({ ...form, placa: normalizePlaca(event.target.value) })}
                    placeholder="ABC1D23"
                    className="border-blue-500/30 bg-slate-950 text-lg font-semibold tracking-widest text-white"
                    required
                  />
                </div>
                <div className="flex items-end">
                  <Button type="button" variant="outline" onClick={consultarPlaca} disabled={consulting} className="border-blue-500/30 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20">
                    {consulting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                    Consultar base
                  </Button>
                </div>
              </div>
              {form.is_diesel_leve ? (
                <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                  Diesel leve detectado automaticamente: o fator configurado será aplicado nos orçamentos e serviços.
                </div>
              ) : null}
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="marca">Marca *</Label>
                <Input id="marca" value={form.marca} onChange={(event) => setForm({ ...form, marca: event.target.value })} className="border-slate-700 bg-slate-900 text-white" required />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="modelo">Modelo *</Label>
                <Input id="modelo" value={form.modelo} onChange={(event) => setForm({ ...form, modelo: event.target.value })} className="border-slate-700 bg-slate-900 text-white" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ano">Ano fabricação</Label>
                <Input id="ano" type="number" value={form.ano} onChange={(event) => setForm({ ...form, ano: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ano_modelo">Ano modelo</Label>
                <Input id="ano_modelo" type="number" value={form.ano_modelo} onChange={(event) => setForm({ ...form, ano_modelo: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cor">Cor</Label>
                <Input id="cor" value={form.cor} onChange={(event) => setForm({ ...form, cor: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="space-y-2">
                <Label>Combustível *</Label>
                <Select value={form.combustivel} onValueChange={(value) => setForm({ ...form, combustivel: value as Veiculo['combustivel'] })}>
                  <SelectTrigger className="border-slate-700 bg-slate-900 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="border-slate-700 bg-slate-950 text-white">
                    <SelectItem value="diesel">Diesel</SelectItem>
                    <SelectItem value="gasolina">Gasolina</SelectItem>
                    <SelectItem value="flex">Flex</SelectItem>
                    <SelectItem value="etanol">Etanol</SelectItem>
                    <SelectItem value="hibrido">Híbrido</SelectItem>
                    <SelectItem value="eletrico">Elétrico</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Categoria *</Label>
                <Select value={form.categoria} onValueChange={(value) => setForm({ ...form, categoria: value as Veiculo['categoria'] })}>
                  <SelectTrigger className="border-slate-700 bg-slate-900 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="border-slate-700 bg-slate-950 text-white">
                    <SelectItem value="passeio">Passeio</SelectItem>
                    <SelectItem value="furgao">Furgão</SelectItem>
                    <SelectItem value="van">Van</SelectItem>
                    <SelectItem value="caminhonete">Caminhonete</SelectItem>
                    <SelectItem value="suv">SUV</SelectItem>
                    <SelectItem value="caminhao">Caminhão</SelectItem>
                    <SelectItem value="onibus">Ônibus</SelectItem>
                    <SelectItem value="outros">Outros</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Cliente vinculado</Label>
                <Select value={form.cliente_id} onValueChange={(value) => setForm({ ...form, cliente_id: value === 'none' ? '' : value })}>
                  <SelectTrigger className="border-slate-700 bg-slate-900 text-white"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent className="border-slate-700 bg-slate-950 text-white">
                    <SelectItem value="none">Sem vínculo</SelectItem>
                    {(clientesQuery.data ?? []).map((cliente) => (
                      <SelectItem key={cliente.id} value={cliente.id}>{cliente.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="renavam">Renavam</Label>
                <Input id="renavam" value={form.renavam} onChange={(event) => setForm({ ...form, renavam: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="chassi">Chassi</Label>
                <Input id="chassi" value={form.chassi} onChange={(event) => setForm({ ...form, chassi: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quilometragem">Quilometragem</Label>
                <Input id="quilometragem" type="number" value={form.quilometragem} onChange={(event) => setForm({ ...form, quilometragem: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3 md:col-span-3">
                <Checkbox checked={form.is_diesel_leve} onCheckedChange={(checked) => setForm({ ...form, is_diesel_leve: checked === true })} id="diesel" />
                <div>
                  <Label htmlFor="diesel" className="text-slate-200">Marcar como diesel leve</Label>
                  <p className="text-xs text-slate-500">A detecção automática atualiza este campo conforme modelo e combustível.</p>
                </div>
              </div>
              <div className="space-y-2 md:col-span-3">
                <Label htmlFor="observacoes">Observações</Label>
                <Textarea id="observacoes" value={form.observacoes} onChange={(event) => setForm({ ...form, observacoes: event.target.value })} className="min-h-24 border-slate-700 bg-slate-900 text-white" />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} className="border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800">Cancelar</Button>
              <Button type="submit" disabled={saveMutation.isPending} className="bg-blue-600 text-white hover:bg-blue-500">
                {saveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Car className="mr-2 h-4 w-4" />}
                Salvar veículo
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
