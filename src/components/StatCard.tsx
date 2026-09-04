import type { LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface StatCardProps {
  title: string
  value: string
  description?: string
  icon: LucideIcon
  tone?: 'blue' | 'amber' | 'emerald' | 'red' | 'slate' | 'violet'
}

const toneStyles = {
  blue: 'from-blue-500/20 to-blue-500/5 text-blue-300 border-blue-500/20',
  amber: 'from-amber-500/20 to-amber-500/5 text-amber-300 border-amber-500/20',
  emerald: 'from-emerald-500/20 to-emerald-500/5 text-emerald-300 border-emerald-500/20',
  red: 'from-red-500/20 to-red-500/5 text-red-300 border-red-500/20',
  slate: 'from-slate-500/20 to-slate-500/5 text-slate-300 border-slate-500/20',
  violet: 'from-violet-500/20 to-violet-500/5 text-violet-300 border-violet-500/20',
}

export function StatCard({ title, value, description, icon: Icon, tone = 'blue' }: StatCardProps) {
  return (
    <Card className={cn('overflow-hidden border bg-gradient-to-br', toneStyles[tone])}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-slate-400">{title}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-white">{value}</p>
            {description ? <p className="mt-1 text-xs text-slate-400">{description}</p> : null}
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
