import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const styles: Record<string, string> = {
  aberta: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  em_execucao: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  aguardando_peca: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  aguardando_aprovacao: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
  concluida: 'border-blue-500/30 bg-blue-500/10 text-blue-300',
  faturada: 'border-teal-500/30 bg-teal-500/10 text-teal-300',
  cancelada: 'border-red-500/30 bg-red-500/10 text-red-300',
  pendente: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  pago: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  parcial: 'border-blue-500/30 bg-blue-500/10 text-blue-300',
  atrasado: 'border-red-500/30 bg-red-500/10 text-red-300',
  rascunho: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
  enviado: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  aprovado: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
}

const labels: Record<string, string> = {
  aberta: 'Aberta',
  em_execucao: 'Em execução',
  aguardando_peca: 'Aguardando peça',
  aguardando_aprovacao: 'Aguardando aprovação',
  concluida: 'Concluída',
  faturada: 'Faturada',
  cancelada: 'Cancelada',
  pendente: 'Pendente',
  pago: 'Pago',
  parcial: 'Parcial',
  atrasado: 'Atrasado',
  rascunho: 'Rascunho',
  enviado: 'Enviado',
  aprovado: 'Aprovado',
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge variant="outline" className={cn('font-medium', styles[status] ?? styles.rascunho, className)}>
      {labels[status] ?? status.replaceAll('_', ' ')}
    </Badge>
  )
}
