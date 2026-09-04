import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, Clock3, Edit, Loader2, Plus, RotateCcw, Search, Wrench } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState, ErrorState, LoadingState } from '@/components/DataState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useConfigOficina } from '@/hooks/useConfigOficina'
import { currency, safeNumber } from '@/lib/format'
import { calcularPrecificacao } from '@/lib/pricing'
import { supabase } from '@/lib/supabase'
import type { CatalogoServico } from '@/types/database'

interface ServicoFormState {
  codigo: string
  nome: string
  descricao: string
  categoria: CatalogoServico['categoria']
  tempo_padrao: string
  complexidade: CatalogoServico['complexidade']
  fator_diesel_leve: string
}

const emptyForm: ServicoFormState = {
  codigo: '',
  nome: '',
  descricao: '',
  categoria: 'motor',
  tempo_padrao: '1',
  complexidade: 'basico',
  fator_diesel_leve: '1.25',
}

function servicoToForm(servico: CatalogoServico): ServicoFormState {
  return {
    codigo: servico.codigo,
    nome: servico.nome,
    descricao: servico.descricao ?? '',
    categoria: servico.categoria,
    tempo_padrao: String(servico.tempo_padrao),
    complexidade: servico.complexidade,
    fator_diesel_leve: String(servico.fator_diesel_leve),
  }
}

const categorias = ['motor', 'transmissao', 'freios', 'suspensao', 'eletrica', 'injecao', 'lubrificacao', 'arrefecimento', 'outros'] as const
const complexidades = ['basico', 'intermediario', 'avancado', 'especializado'] as const

export default function CatalogoPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [categoria, setCategoria] = useState('todas')
  const [showInactive, setShowInactive] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<CatalogoServico | null>(null)
  const [form, setForm] = useState<ServicoFormState>(emptyForm)
  const config = useConfigOficina()
  const pricing = calcularPrecificacao(config.data)

  const servicosQuery = useQuery({
    queryKey: ['catalogo_servicos', showInactive],
    queryFn: async () => {
      let query = supabase.from('catalogo_servicos').select('*').order('codigo')
      if (!showInactive) query = query.eq('ativo', true)
      const { data, error } = await query
      if (error) throw error
      return (data ?? []) as CatalogoServico[]
    },
  })

  const saveMutation = useMutation({
    mutationFn: async (payload: ServicoFormState) => {
      const tempo = Number(payload.tempo_padrao)
      const fator = Number(payload.fator_diesel_leve)
      if (!Number.isFinite(tempo) || tempo <= 0) throw new Error('Tempo padrão deve ser maior que zero')
      if (!Number.isFinite(fator) || fator <= 0) throw new Error('Fator diesel deve ser maior que zero')

      const body = {
        codigo: payload.codigo.trim().toUpperCase(),
        nome: payload.nome.trim(),
        descricao: payload.descricao.trim() || null,
        categoria: payload.categoria,
        tempo_padrao: tempo,
        complexidade: payload.complexidade,
        fator_diesel_leve: fator,
        updated_at: new Date().toISOString(),
      }

      if (editing) {
        const { error } = await supabase.from('catalogo_servicos').update(body).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('catalogo_servicos').insert({ ...body, ativo: true })
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast.success(editing ? 'Serviço atualizado' : 'Serviço cadastrado')
      setDialogOpen(false)
      setEditing(null)
      setForm(emptyForm)
      queryClient.invalidateQueries({ queryKey: ['catalogo_servicos'] })
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Erro ao salvar serviço'),
  })

  const archiveMutation = useMutation({
    mutationFn: async ({ servico, ativo }: { servico: CatalogoServico; ativo: boolean }) => {
      const { error } = await supabase
        .from('catalogo_servicos')
        .update({ ativo, updated_at: new Date().toISOString() })
        .eq('id', servico.id)
      if (error) throw error
    },
    onSuccess: (_data, variables) => {
      toast.success(variables.ativo ? 'Serviço reativado' : 'Serviço desativado')
      queryClient.invalidateQueries({ queryKey: ['catalogo_servicos'] })
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Erro ao alterar serviço'),
  })

  const servicos = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (servicosQuery.data ?? []).filter((servico) => {
      const matchesCategory = categoria === 'todas' || servico.categoria === categoria
      const matchesSearch =
        !term || [servico.codigo, servico.nome, servico.descricao].filter(Boolean).some((value) => String(value).toLowerCase().includes(term))
      return matchesCategory && matchesSearch
    })
  }, [categoria, search, servicosQuery.data])

  function openNew() {
    setEditing(null)
    setForm({
      ...emptyForm,
      fator_diesel_leve: String(config.data?.fator_diesel_leve ?? 1.25),
    })
    setDialogOpen(true)
  }

  function openEdit(servico: CatalogoServico) {
    setEditing(servico)
    setForm(servicoToForm(servico))
    setDialogOpen(true)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.codigo.trim() || !form.nome.trim()) {
      toast.error('Código e nome são obrigatórios')
      return
    }
    saveMutation.mutate(form)
  }

  if (servicosQuery.isLoading) return <LoadingState label="Carregando catálogo de serviços..." />
  if (servicosQuery.isError) return <ErrorState error={servicosQuery.error} onRetry={() => servicosQuery.refetch()} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Catálogo de serviços</h2>
          <p className="text-sm text-slate-400">Preços calculados com o custo hora atual da configuração</p>
        </div>
        <Button onClick={openNew} className="bg-blue-600 text-white hover:bg-blue-500">
          <Plus className="mr-2 h-4 w-4" /> Novo serviço
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-slate-800 bg-slate-900/60">
          <CardContent className="p-5">
            <p className="text-sm text-slate-500">Custo hora técnica</p>
            <p className="mt-1 text-2xl font-bold text-white">{currency.format(pricing.custoHora)}</p>
          </CardContent>
        </Card>
        <Card className="border-blue-500/20 bg-blue-500/5">
          <CardContent className="p-5">
            <p className="text-sm text-blue-200/70">Venda base</p>
            <p className="mt-1 text-2xl font-bold text-blue-200">{currency.format(pricing.valorVendaBase)}</p>
          </CardContent>
        </Card>
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardContent className="p-5">
            <p className="text-sm text-amber-200/70">Venda diesel leve</p>
            <p className="mt-1 text-2xl font-bold text-amber-200">{currency.format(pricing.valorDieselLeve)}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-800 bg-slate-900/60">
        <CardHeader className="gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <CardTitle className="text-white">Serviços cadastrados</CardTitle>
            <CardDescription className="text-slate-400">{servicos.length} serviço(s) exibido(s)</CardDescription>
          </div>
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por código ou nome"
                className="border-slate-700 bg-slate-950 pl-9 text-white placeholder:text-slate-600 md:w-80"
              />
            </div>
            <Select value={categoria} onValueChange={setCategoria}>
              <SelectTrigger className="border-slate-700 bg-slate-950 text-white md:w-48"><SelectValue /></SelectTrigger>
              <SelectContent className="border-slate-700 bg-slate-950 text-white">
                <SelectItem value="todas">Todas as categorias</SelectItem>
                {categorias.map((item) => <SelectItem key={item} value={item}>{item.replace('_', ' ')}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setShowInactive((value) => !value)} className="border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800">
              {showInactive ? 'Ocultar inativos' : 'Mostrar inativos'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {servicos.length === 0 ? (
            <EmptyState
              title="Nenhum serviço encontrado"
              description="Cadastre serviços para usar em orçamentos e ordens de serviço."
              action={<Button onClick={openNew} className="bg-blue-600 text-white hover:bg-blue-500"><Plus className="mr-2 h-4 w-4" /> Cadastrar serviço</Button>}
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-800">
              <Table>
                <TableHeader className="bg-slate-950/80">
                  <TableRow className="border-slate-800 hover:bg-slate-950/80">
                    <TableHead className="text-slate-400">Serviço</TableHead>
                    <TableHead className="text-slate-400">Categoria</TableHead>
                    <TableHead className="text-slate-400">Tempo</TableHead>
                    <TableHead className="hidden text-slate-400 lg:table-cell">Complexidade</TableHead>
                    <TableHead className="text-right text-slate-400">Linha leve</TableHead>
                    <TableHead className="text-right text-slate-400">Diesel leve</TableHead>
                    <TableHead className="text-slate-400">Status</TableHead>
                    <TableHead className="text-right text-slate-400">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {servicos.map((servico) => {
                    const precoBase = safeNumber(servico.tempo_padrao) * pricing.valorVendaBase
                    const precoDiesel = precoBase * safeNumber(servico.fator_diesel_leve, 1)
                    return (
                      <TableRow key={servico.id} className="border-slate-800 hover:bg-slate-800/30">
                        <TableCell>
                          <div className="min-w-64">
                            <p className="font-medium text-white"><span className="mr-2 text-xs text-blue-300">{servico.codigo}</span>{servico.nome}</p>
                            <p className="mt-1 truncate text-xs text-slate-500">{servico.descricao ?? 'Sem descrição'}</p>
                          </div>
                        </TableCell>
                        <TableCell><Badge variant="outline" className="border-slate-700 bg-slate-800/50 capitalize text-slate-300">{servico.categoria}</Badge></TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1 text-sm text-slate-300"><Clock3 className="h-3.5 w-3.5 text-slate-500" /> {safeNumber(servico.tempo_padrao).toLocaleString('pt-BR')}h</span>
                        </TableCell>
                        <TableCell className="hidden capitalize text-slate-400 lg:table-cell">{servico.complexidade}</TableCell>
                        <TableCell className="text-right font-medium text-emerald-300">{currency.format(precoBase)}</TableCell>
                        <TableCell className="text-right font-medium text-amber-300">{currency.format(precoDiesel)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={servico.ativo ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-slate-600 bg-slate-800 text-slate-400'}>
                            {servico.ativo ? 'Ativo' : 'Inativo'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => openEdit(servico)} className="text-slate-400 hover:bg-slate-800 hover:text-white">
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => archiveMutation.mutate({ servico, ativo: !servico.ativo })}
                              className={servico.ativo ? 'text-red-400 hover:bg-red-500/10' : 'text-emerald-400 hover:bg-emerald-500/10'}
                            >
                              {servico.ativo ? <Archive className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto border-slate-800 bg-slate-950 text-slate-100 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-white">{editing ? 'Editar serviço' : 'Novo serviço'}</DialogTitle>
            <DialogDescription className="text-slate-400">Os valores são calculados automaticamente pelo tempo e fator diesel.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="codigo">Código *</Label>
                <Input id="codigo" value={form.codigo} onChange={(event) => setForm({ ...form, codigo: event.target.value.toUpperCase() })} className="border-slate-700 bg-slate-900 text-white" required />
              </div>
              <div className="space-y-2">
                <Label>Categoria *</Label>
                <Select value={form.categoria} onValueChange={(value) => setForm({ ...form, categoria: value as CatalogoServico['categoria'] })}>
                  <SelectTrigger className="border-slate-700 bg-slate-900 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="border-slate-700 bg-slate-950 text-white">
                    {categorias.map((item) => <SelectItem key={item} value={item}>{item.replace('_', ' ')}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="nomeServico">Nome do serviço *</Label>
                <Input id="nomeServico" value={form.nome} onChange={(event) => setForm({ ...form, nome: event.target.value })} className="border-slate-700 bg-slate-900 text-white" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tempo">Tempo padrão (horas) *</Label>
                <Input id="tempo" type="number" min="0.25" step="0.25" value={form.tempo_padrao} onChange={(event) => setForm({ ...form, tempo_padrao: event.target.value })} className="border-slate-700 bg-slate-900 text-white" required />
              </div>
              <div className="space-y-2">
                <Label>Complexidade</Label>
                <Select value={form.complexidade} onValueChange={(value) => setForm({ ...form, complexidade: value as CatalogoServico['complexidade'] })}>
                  <SelectTrigger className="border-slate-700 bg-slate-900 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="border-slate-700 bg-slate-950 text-white">
                    {complexidades.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="fator">Fator diesel leve</Label>
                <Input id="fator" type="number" min="0.8" step="0.05" value={form.fator_diesel_leve} onChange={(event) => setForm({ ...form, fator_diesel_leve: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="descricao">Descrição</Label>
                <Textarea id="descricao" value={form.descricao} onChange={(event) => setForm({ ...form, descricao: event.target.value })} className="min-h-24 border-slate-700 bg-slate-900 text-white" />
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-sm text-slate-400">
              Prévia: linha leve <strong className="text-emerald-300">{currency.format(Number(form.tempo_padrao || 0) * pricing.valorVendaBase)}</strong> • diesel leve <strong className="text-amber-300">{currency.format(Number(form.tempo_padrao || 0) * pricing.valorVendaBase * Number(form.fator_diesel_leve || 1))}</strong>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} className="border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800">Cancelar</Button>
              <Button type="submit" disabled={saveMutation.isPending} className="bg-blue-600 text-white hover:bg-blue-500">
                {saveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wrench className="mr-2 h-4 w-4" />}
                Salvar serviço
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
