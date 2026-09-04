import type { ReactNode } from 'react'
import { AlertTriangle, Database, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export function LoadingState({ label = 'Carregando dados do Supabase...' }: { label?: string }) {
  return (
    <Card className="border-slate-800 bg-slate-900/60">
      <CardContent className="flex items-center justify-center gap-3 py-14 text-slate-300">
        <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
        <span>{label}</span>
      </CardContent>
    </Card>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Não foi possível carregar os dados.'
  return (
    <Card className="border-red-500/20 bg-red-500/5">
      <CardContent className="flex flex-col items-center justify-center gap-4 py-14 text-center">
        <AlertTriangle className="h-8 w-8 text-red-400" />
        <div>
          <p className="font-semibold text-red-200">Erro ao consultar o banco</p>
          <p className="mt-1 max-w-xl text-sm text-red-300/80">{message}</p>
        </div>
        {onRetry ? (
          <Button variant="outline" onClick={onRetry} className="border-red-500/30 bg-transparent text-red-200 hover:bg-red-500/10">
            Tentar novamente
          </Button>
        ) : null}
      </CardContent>
    </Card>
  )
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <Card className="border-dashed border-slate-700 bg-slate-900/40">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
        <div className="rounded-full border border-slate-700 bg-slate-800/60 p-3">
          <Database className="h-6 w-6 text-slate-400" />
        </div>
        <div>
          <p className="font-semibold text-slate-100">{title}</p>
          <p className="mt-1 text-sm text-slate-400">{description}</p>
        </div>
        {action}
      </CardContent>
    </Card>
  )
}
