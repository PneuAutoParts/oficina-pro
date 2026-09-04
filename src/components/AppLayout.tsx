import { NavLink, useLocation } from 'react-router'
import {
  BarChart3,
  Car,
  ClipboardList,
  LogOut,
  Menu,
  Settings,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { SUPABASE_PROJECT_REF } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'

const navigation = [
  { href: '/', label: 'Dashboard', icon: BarChart3 },
  { href: '/clientes', label: 'Clientes', icon: Users },
  { href: '/veiculos', label: 'Veículos', icon: Car },
  { href: '/catalogo', label: 'Catálogo', icon: Wrench },
  { href: '/os', label: 'Ordens de Serviço', icon: ClipboardList },
  { href: '/financeiro', label: 'Financeiro', icon: Wallet },
  { href: '/configuracoes', label: 'Configurações', icon: Settings },
]

const titles: Record<string, string> = {
  '/': 'Painel gerencial',
  '/clientes': 'Cadastro de clientes',
  '/veiculos': 'Cadastro de veículos',
  '/catalogo': 'Catálogo de serviços',
  '/os': 'Ordens de serviço',
  '/financeiro': 'Financeiro',
  '/configuracoes': 'Configurações da oficina',
}

function NavigationItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="space-y-1">
      {navigation.map((item) => (
        <NavLink
          key={item.href}
          to={item.href}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-white',
              isActive && 'bg-blue-500/15 text-blue-300 ring-1 ring-blue-500/20',
            )
          }
        >
          <item.icon className="h-4 w-4" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const title = titles[location.pathname] ?? 'OficinaCalc Pro'

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-slate-800 bg-slate-950/95 p-5 lg:block">
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 shadow-lg shadow-blue-500/20">
              <Wrench className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight text-white">OficinaCalc Pro</p>
              <p className="text-xs text-slate-500">Gestão inteligente de oficina</p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/50 p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500">Banco conectado</p>
            <div className="mt-2 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,.7)]" />
              <span className="truncate text-xs text-slate-300">{SUPABASE_PROJECT_REF}</span>
            </div>
          </div>

          <div className="mt-6 flex-1 overflow-y-auto pr-1">
            <NavigationItems />
          </div>

          <div className="border-t border-slate-800 pt-4">
            <p className="truncate text-sm font-medium text-slate-200">{user?.email}</p>
            <p className="mt-1 text-xs text-slate-500">Usuário autenticado</p>
            <Button
              variant="outline"
              className="mt-4 w-full border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
              onClick={() => void signOut()}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sair
            </Button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/85 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" className="border-slate-700 bg-slate-900 lg:hidden">
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-80 border-slate-800 bg-slate-950 p-5 text-slate-100">
                  <SheetHeader className="mb-6">
                    <SheetTitle className="flex items-center gap-3 text-left text-white">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500">
                        <Wrench className="h-5 w-5" />
                      </div>
                      OficinaCalc Pro
                    </SheetTitle>
                  </SheetHeader>
                  <NavigationItems onNavigate={() => setMenuOpen(false)} />
                </SheetContent>
              </Sheet>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold text-white sm:text-xl">{title}</h1>
                <p className="hidden text-xs text-slate-500 sm:block">Supabase PostgreSQL • RLS ativo • {SUPABASE_PROJECT_REF}</p>
              </div>
            </div>
            <Badge variant="outline" className="hidden border-emerald-500/30 bg-emerald-500/10 text-emerald-300 sm:inline-flex">
              Produção conectada
            </Badge>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}
