import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, Save, Settings2 } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorState, LoadingState } from '@/components/DataState'
import { StatCard } from '@/components/StatCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useConfigOficina } from '@/hooks/useConfigOficina'
import { currency, safeNumber } from '@/lib/format'
import { calcularPrecificacao } from '@/lib/pricing'
import { supabase } from '@/lib/supabase'
import type { ConfigOficina } from '@/types/database'

interface ConfigForm {
  nome_oficina: string
  cnpj: string
  telefone: string
  email: string
  endereco: string
  municipio: string
  num_mecanicos: string
  salario_medio: string
  encargos_percentual: string
  beneficios_por_func: string
  dias_uteis: string
  horas_dia: string
  eficiencia_percentual: string
  absenteismo_percentual: string
  margem_lucro: string
  fator_diesel_leve: string
  fator_linha_leve: string
  fator_injecao_diesel: string
  limite_reaprovacao_percentual: string
  aliquota_iss: string
}

function toForm(config: ConfigOficina | null | undefined): ConfigForm {
  return {
    nome_oficina: config?.nome_oficina ?? '',
    cnpj: config?.cnpj ?? '',
    telefone: config?.telefone ?? '',
    email: config?.email ?? '',
    endereco: config?.endereco ?? '',
    municipio: config?.municipio ?? '',
    num_mecanicos: String(config?.num_mecanicos ?? 2),
    salario_medio: String(config?.salario_medio ?? 2800),
    encargos_percentual: String(config?.encargos_percentual ?? 40),
    beneficios_por_func: String(config?.beneficios_por_func ?? 400),
    dias_uteis: String(config?.dias_uteis ?? 22),
    horas_dia: String(config?.horas_dia ?? 8),
    eficiencia_percentual: String(config?.eficiencia_percentual ?? 75),
    absenteismo_percentual: String(config?.absenteismo_percentual ?? 5),
    margem_lucro: String(config?.margem_lucro ?? 45),
    fator_diesel_leve: String(config?.fator_diesel_leve ?? 1.25),
    fator_linha_leve: String(config?.fator_linha_leve ?? 1),
    fator_injecao_diesel: String(config?.fator_injecao_diesel ?? 1.15),
    limite_reaprovacao_percentual: String(config?.limite_reaprovacao_percentual ?? 20),
    aliquota_iss: String(config?.aliquota_iss ?? 2),
  }
}

function numeric(value: string, fallback = 0) {
  const parsed = Number(value.replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : fallback
}

export default function ConfiguracoesPage() {
  const queryClient = useQueryClient()
  const configQuery = useConfigOficina()
  const [form, setForm] = useState<ConfigForm>(() => toForm(null))

  useEffect(() => {
    if (configQuery.data) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza o formulário quando a configuração chega do Supabase
      setForm(toForm(configQuery.data))
    }
  }, [configQuery.data])

  const preview = calcularPrecificacao({
    ...(configQuery.data ?? ({} as ConfigOficina)),
    num_mecanicos: numeric(form.num_mecanicos),
    salario_medio: numeric(form.salario_medio),
    encargos_percentual: numeric(form.encargos_percentual),
    beneficios_por_func: numeric(form.beneficios_por_func),
    dias_uteis: numeric(form.dias_uteis),
    horas_dia: numeric(form.horas_dia),
    eficiencia_percentual: numeric(form.eficiencia_percentual),
    absenteismo_percentual: numeric(form.absenteismo_percentual),
    margem_lucro: numeric(form.margem_lucro),
    fator_diesel_leve: numeric(form.fator_diesel_leve, 1.25),
    fator_linha_leve: numeric(form.fator_linha_leve, 1),
  })

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        nome_oficina: form.nome_oficina.trim() || null,
        cnpj: form.cnpj.trim() || null,
        telefone: form.telefone.trim() || null,
        email: form.email.trim() || null,
        endereco: form.endereco.trim() || null,
        municipio: form.municipio.trim() || null,
        num_mecanicos: numeric(form.num_mecanicos),
        salario_medio: numeric(form.salario_medio),
        encargos_percentual: numeric(form.encargos_percentual),
        beneficios_por_func: numeric(form.beneficios_por_func),
        dias_uteis: numeric(form.dias_uteis),
        horas_dia: numeric(form.horas_dia),
        eficiencia_percentual: numeric(form.eficiencia_percentual),
        absenteismo_percentual: numeric(form.absenteismo_percentual),
        margem_lucro: numeric(form.margem_lucro),
        fator_diesel_leve: numeric(form.fator_diesel_leve, 1.25),
        fator_linha_leve: numeric(form.fator_linha_leve, 1),
        fator_injecao_diesel: numeric(form.fator_injecao_diesel, 1.15),
        limite_reaprovacao_percentual: numeric(form.limite_reaprovacao_percentual, 20),
        aliquota_iss: numeric(form.aliquota_iss, 2),
        updated_at: new Date().toISOString(),
      }

      if (configQuery.data?.id) {
        const { error } = await supabase.from('config_oficina').update(body).eq('id', configQuery.data.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('config_oficina').insert(body)
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast.success('Configurações salvas')
      queryClient.invalidateQueries({ queryKey: ['config_oficina'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Erro ao salvar configuração'),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    saveMutation.mutate()
  }

  if (configQuery.isLoading) return <LoadingState label="Carregando configurações..." />
  if (configQuery.isError) return <ErrorState error={configQuery.error} onRetry={() => configQuery.refetch()} />

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Configurações da oficina</h2>
          <p className="text-sm text-slate-400">Dados e fatores usados no cálculo do custo real da hora técnica.</p>
        </div>
        <Button type="submit" disabled={saveMutation.isPending} className="bg-blue-600 text-white hover:bg-blue-500">
          {saveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Salvar configurações
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard title="Custo hora técnica" value={currency.format(preview.custoHora)} description={`${preview.horasProdutivas.toFixed(1)}h produtivas/mês`} icon={Settings2} tone="blue" />
        <StatCard title="Preço diesel leve" value={currency.format(preview.valorDieselLeve)} description={`Fator ${safeNumber(form.fator_diesel_leve, 1.25)}x`} icon={Settings2} tone="amber" />
        <StatCard title="Preço linha leve" value={currency.format(preview.valorLinhaLeve)} description={`Margem ${form.margem_lucro}%`} icon={Settings2} tone="emerald" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="border-slate-800 bg-slate-900/60">
          <CardHeader>
            <CardTitle className="text-white">Dados da oficina</CardTitle>
            <CardDescription className="text-slate-400">Informações exibidas em documentos e notas</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <Field label="Nome da oficina" value={form.nome_oficina} onChange={(value) => setForm({ ...form, nome_oficina: value })} />
            <Field label="CNPJ" value={form.cnpj} onChange={(value) => setForm({ ...form, cnpj: value })} />
            <Field label="Telefone" value={form.telefone} onChange={(value) => setForm({ ...form, telefone: value })} />
            <Field label="E-mail" type="email" value={form.email} onChange={(value) => setForm({ ...form, email: value })} />
            <Field label="Endereço" value={form.endereco} onChange={(value) => setForm({ ...form, endereco: value })} />
            <Field label="Município" value={form.municipio} onChange={(value) => setForm({ ...form, municipio: value })} />
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/60">
          <CardHeader>
            <CardTitle className="text-white">Equipe e capacidade</CardTitle>
            <CardDescription className="text-slate-400">Base do cálculo de horas produtivas</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <Field label="Nº de mecânicos" type="number" value={form.num_mecanicos} onChange={(value) => setForm({ ...form, num_mecanicos: value })} />
            <Field label="Salário médio" type="number" step="0.01" value={form.salario_medio} onChange={(value) => setForm({ ...form, salario_medio: value })} />
            <Field label="Encargos (%)" type="number" step="0.01" value={form.encargos_percentual} onChange={(value) => setForm({ ...form, encargos_percentual: value })} />
            <Field label="Benefícios por funcionário" type="number" step="0.01" value={form.beneficios_por_func} onChange={(value) => setForm({ ...form, beneficios_por_func: value })} />
            <Field label="Dias úteis/mês" type="number" value={form.dias_uteis} onChange={(value) => setForm({ ...form, dias_uteis: value })} />
            <Field label="Horas/dia" type="number" value={form.horas_dia} onChange={(value) => setForm({ ...form, horas_dia: value })} />
            <Field label="Eficiência (%)" type="number" step="0.01" value={form.eficiencia_percentual} onChange={(value) => setForm({ ...form, eficiencia_percentual: value })} />
            <Field label="Absenteísmo (%)" type="number" step="0.01" value={form.absenteismo_percentual} onChange={(value) => setForm({ ...form, absenteismo_percentual: value })} />
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-800 bg-slate-900/60">
        <CardHeader>
          <CardTitle className="text-white">Precificação e aprovações</CardTitle>
          <CardDescription className="text-slate-400">Margens, fatores diesel e limite de reaprovação</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <Field label="Margem de lucro (%)" type="number" step="0.01" value={form.margem_lucro} onChange={(value) => setForm({ ...form, margem_lucro: value })} />
          <Field label="Fator diesel leve" type="number" step="0.01" value={form.fator_diesel_leve} onChange={(value) => setForm({ ...form, fator_diesel_leve: value })} />
          <Field label="Fator linha leve" type="number" step="0.01" value={form.fator_linha_leve} onChange={(value) => setForm({ ...form, fator_linha_leve: value })} />
          <Field label="Fator injeção diesel" type="number" step="0.01" value={form.fator_injecao_diesel} onChange={(value) => setForm({ ...form, fator_injecao_diesel: value })} />
          <Field label="Limite reaprovação (%)" type="number" step="0.01" value={form.limite_reaprovacao_percentual} onChange={(value) => setForm({ ...form, limite_reaprovacao_percentual: value })} />
          <Field label="Alíquota ISS (%)" type="number" step="0.01" value={form.aliquota_iss} onChange={(value) => setForm({ ...form, aliquota_iss: value })} />
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <CostCard title="Custos fixos" items={configQuery.data?.custos_fixos ?? []} />
        <CostCard title="Custos variáveis" items={configQuery.data?.custos_variaveis ?? []} />
      </div>
    </form>
  )
}

function Field({ label, value, onChange, type = 'text', step }: { label: string; value: string; onChange: (value: string) => void; type?: string; step?: string }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input type={type} step={step} value={value} onChange={(event) => onChange(event.target.value)} className="border-slate-700 bg-slate-950 text-white" />
    </div>
  )
}

function CostCard({ title, items }: { title: string; items: Array<{ nome: string; valor: number }> }) {
  const total = items.reduce((acc, item) => acc + safeNumber(item.valor), 0)
  return (
    <Card className="border-slate-800 bg-slate-900/60">
      <CardHeader>
        <CardTitle className="text-white">{title}</CardTitle>
        <CardDescription className="text-slate-400">Total mensal: {currency.format(total)}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.nome} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-sm">
            <span className="text-slate-400">{item.nome}</span>
            <span className="font-medium text-white">{currency.format(safeNumber(item.valor))}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
