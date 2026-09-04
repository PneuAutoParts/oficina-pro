import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, Building2, Edit, Loader2, Phone, Plus, RotateCcw, Search, User, Users } from 'lucide-react'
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
import { formatDate } from '@/lib/format'
import { supabase } from '@/lib/supabase'
import type { Cliente } from '@/types/database'

interface ClienteFormState {
  nome: string
  tipo_pessoa: 'fisica' | 'juridica'
  cpf_cnpj: string
  telefone: string
  telefone2: string
  email: string
  endereco: string
  numero: string
  complemento: string
  bairro: string
  cidade: string
  uf: string
  cep: string
  observacoes: string
}

const emptyForm: ClienteFormState = {
  nome: '',
  tipo_pessoa: 'fisica',
  cpf_cnpj: '',
  telefone: '',
  telefone2: '',
  email: '',
  endereco: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
  cep: '',
  observacoes: '',
}

function clienteToForm(cliente: Cliente): ClienteFormState {
  return {
    nome: cliente.nome ?? '',
    tipo_pessoa: cliente.tipo_pessoa ?? 'fisica',
    cpf_cnpj: cliente.cpf_cnpj ?? '',
    telefone: cliente.telefone ?? '',
    telefone2: cliente.telefone2 ?? '',
    email: cliente.email ?? '',
    endereco: cliente.endereco ?? '',
    numero: cliente.numero ?? '',
    complemento: cliente.complemento ?? '',
    bairro: cliente.bairro ?? '',
    cidade: cliente.cidade ?? '',
    uf: cliente.uf ?? '',
    cep: cliente.cep ?? '',
    observacoes: cliente.observacoes ?? '',
  }
}

function nullable(value: string) {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

export default function ClientesPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Cliente | null>(null)
  const [form, setForm] = useState<ClienteFormState>(emptyForm)

  const clientesQuery = useQuery({
    queryKey: ['clientes', showInactive],
    queryFn: async () => {
      let query = supabase.from('clientes').select('*').order('created_at', { ascending: false })
      if (!showInactive) query = query.eq('ativo', true)
      const { data, error } = await query
      if (error) throw error
      return (data ?? []) as Cliente[]
    },
  })

  const saveMutation = useMutation({
    mutationFn: async (payload: ClienteFormState) => {
      const body = {
        nome: payload.nome.trim(),
        tipo_pessoa: payload.tipo_pessoa,
        cpf_cnpj: nullable(payload.cpf_cnpj),
        telefone: payload.telefone.trim(),
        telefone2: nullable(payload.telefone2),
        email: nullable(payload.email),
        endereco: nullable(payload.endereco),
        numero: nullable(payload.numero),
        complemento: nullable(payload.complemento),
        bairro: nullable(payload.bairro),
        cidade: nullable(payload.cidade),
        uf: nullable(payload.uf.toUpperCase()),
        cep: nullable(payload.cep),
        observacoes: nullable(payload.observacoes),
        updated_at: new Date().toISOString(),
      }

      if (editing) {
        const { error } = await supabase.from('clientes').update(body).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('clientes').insert({ ...body, ativo: true })
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast.success(editing ? 'Cliente atualizado' : 'Cliente cadastrado')
      setDialogOpen(false)
      setEditing(null)
      setForm(emptyForm)
      queryClient.invalidateQueries({ queryKey: ['clientes'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Erro ao salvar cliente'),
  })

  const archiveMutation = useMutation({
    mutationFn: async ({ cliente, ativo }: { cliente: Cliente; ativo: boolean }) => {
      const { error } = await supabase
        .from('clientes')
        .update({ ativo, updated_at: new Date().toISOString() })
        .eq('id', cliente.id)
      if (error) throw error
    },
    onSuccess: (_data, variables) => {
      toast.success(variables.ativo ? 'Cliente reativado' : 'Cliente arquivado')
      queryClient.invalidateQueries({ queryKey: ['clientes'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Erro ao alterar cliente'),
  })

  const clientes = useMemo(() => {
    const term = search.trim().toLowerCase()
    const base = clientesQuery.data ?? []
    if (!term) return base
    return base.filter((cliente) =>
      [cliente.nome, cliente.cpf_cnpj, cliente.telefone, cliente.email, cliente.cidade]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    )
  }, [clientesQuery.data, search])

  function openNew() {
    setEditing(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  function openEdit(cliente: Cliente) {
    setEditing(cliente)
    setForm(clienteToForm(cliente))
    setDialogOpen(true)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.nome.trim() || !form.telefone.trim()) {
      toast.error('Nome e telefone são obrigatórios')
      return
    }
    saveMutation.mutate(form)
  }

  if (clientesQuery.isLoading) return <LoadingState label="Carregando clientes..." />
  if (clientesQuery.isError) return <ErrorState error={clientesQuery.error} onRetry={() => clientesQuery.refetch()} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Clientes</h2>
          <p className="text-sm text-slate-400">FE-003 • CRUD conectado à tabela public.clientes</p>
        </div>
        <Button onClick={openNew} className="bg-blue-600 text-white hover:bg-blue-500">
          <Plus className="mr-2 h-4 w-4" /> Novo cliente
        </Button>
      </div>

      <Card className="border-slate-800 bg-slate-900/60">
        <CardHeader className="gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-white">Base de clientes</CardTitle>
            <CardDescription className="text-slate-400">
              {clientes.length} registro(s) exibido(s) • {showInactive ? 'incluindo inativos' : 'somente ativos'}
            </CardDescription>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar nome, CPF/CNPJ ou telefone"
                className="w-full border-slate-700 bg-slate-950 pl-9 text-white placeholder:text-slate-600 sm:w-80"
              />
            </div>
            <Button
              variant="outline"
              onClick={() => setShowInactive((value) => !value)}
              className="border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            >
              {showInactive ? 'Ocultar inativos' : 'Mostrar inativos'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {clientes.length === 0 ? (
            <EmptyState
              title="Nenhum cliente encontrado"
              description="Cadastre o primeiro cliente ou ajuste a busca atual."
              action={<Button onClick={openNew} className="bg-blue-600 text-white hover:bg-blue-500"><Plus className="mr-2 h-4 w-4" /> Cadastrar cliente</Button>}
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-800">
              <Table>
                <TableHeader className="bg-slate-950/80">
                  <TableRow className="border-slate-800 hover:bg-slate-950/80">
                    <TableHead className="text-slate-400">Cliente</TableHead>
                    <TableHead className="text-slate-400">Contato</TableHead>
                    <TableHead className="hidden text-slate-400 lg:table-cell">Localização</TableHead>
                    <TableHead className="hidden text-slate-400 md:table-cell">Cadastro</TableHead>
                    <TableHead className="text-slate-400">Status</TableHead>
                    <TableHead className="text-right text-slate-400">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clientes.map((cliente) => (
                    <TableRow key={cliente.id} className="border-slate-800 hover:bg-slate-800/30">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300">
                            {cliente.tipo_pessoa === 'juridica' ? <Building2 className="h-4 w-4" /> : <User className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-white">{cliente.nome}</p>
                            <p className="truncate text-xs text-slate-500">{cliente.cpf_cnpj ?? 'Documento não informado'}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1 text-sm">
                          <p className="flex items-center gap-2 text-slate-300"><Phone className="h-3.5 w-3.5 text-slate-500" /> {cliente.telefone}</p>
                          <p className="max-w-56 truncate text-xs text-slate-500">{cliente.email ?? '—'}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <p className="text-sm text-slate-300">{[cliente.cidade, cliente.uf].filter(Boolean).join('/') || '—'}</p>
                        <p className="max-w-52 truncate text-xs text-slate-500">{cliente.endereco ?? ''}</p>
                      </TableCell>
                      <TableCell className="hidden text-sm text-slate-400 md:table-cell">{formatDate(cliente.created_at)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cliente.ativo ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-slate-600 bg-slate-800 text-slate-400'}>
                          {cliente.ativo ? 'Ativo' : 'Inativo'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(cliente)} className="text-slate-400 hover:bg-slate-800 hover:text-white">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => archiveMutation.mutate({ cliente, ativo: !cliente.ativo })}
                            className={cliente.ativo ? 'text-red-400 hover:bg-red-500/10' : 'text-emerald-400 hover:bg-emerald-500/10'}
                          >
                            {cliente.ativo ? <Archive className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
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
        <DialogContent className="max-h-[90vh] overflow-y-auto border-slate-800 bg-slate-950 text-slate-100 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-white">{editing ? 'Editar cliente' : 'Novo cliente'}</DialogTitle>
            <DialogDescription className="text-slate-400">Os dados são gravados diretamente no Supabase.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="nome">Nome completo / Razão social *</Label>
                <Input id="nome" value={form.nome} onChange={(event) => setForm({ ...form, nome: event.target.value })} className="border-slate-700 bg-slate-900 text-white" required />
              </div>
              <div className="space-y-2">
                <Label>Tipo de pessoa</Label>
                <Select value={form.tipo_pessoa} onValueChange={(value: 'fisica' | 'juridica') => setForm({ ...form, tipo_pessoa: value })}>
                  <SelectTrigger className="border-slate-700 bg-slate-900 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="border-slate-700 bg-slate-950 text-white">
                    <SelectItem value="fisica">Pessoa física</SelectItem>
                    <SelectItem value="juridica">Pessoa jurídica</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cpf_cnpj">CPF/CNPJ</Label>
                <Input id="cpf_cnpj" value={form.cpf_cnpj} onChange={(event) => setForm({ ...form, cpf_cnpj: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="telefone">Telefone principal *</Label>
                <Input id="telefone" value={form.telefone} onChange={(event) => setForm({ ...form, telefone: event.target.value })} className="border-slate-700 bg-slate-900 text-white" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="telefone2">Telefone secundário</Label>
                <Input id="telefone2" value={form.telefone2} onChange={(event) => setForm({ ...form, telefone2: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endereco">Endereço</Label>
                <Input id="endereco" value={form.endereco} onChange={(event) => setForm({ ...form, endereco: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="numero">Número</Label>
                  <Input id="numero" value={form.numero} onChange={(event) => setForm({ ...form, numero: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="complemento">Complemento</Label>
                  <Input id="complemento" value={form.complemento} onChange={(event) => setForm({ ...form, complemento: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="bairro">Bairro</Label>
                <Input id="bairro" value={form.bairro} onChange={(event) => setForm({ ...form, bairro: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="cidade">Cidade</Label>
                  <Input id="cidade" value={form.cidade} onChange={(event) => setForm({ ...form, cidade: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="uf">UF</Label>
                  <Input id="uf" maxLength={2} value={form.uf} onChange={(event) => setForm({ ...form, uf: event.target.value.toUpperCase() })} className="border-slate-700 bg-slate-900 text-white" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cep">CEP</Label>
                <Input id="cep" value={form.cep} onChange={(event) => setForm({ ...form, cep: event.target.value })} className="border-slate-700 bg-slate-900 text-white" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="observacoes">Observações</Label>
                <Textarea id="observacoes" value={form.observacoes} onChange={(event) => setForm({ ...form, observacoes: event.target.value })} className="min-h-24 border-slate-700 bg-slate-900 text-white" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} className="border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800">Cancelar</Button>
              <Button type="submit" disabled={saveMutation.isPending} className="bg-blue-600 text-white hover:bg-blue-500">
                {saveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Users className="mr-2 h-4 w-4" />}
                Salvar cliente
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
