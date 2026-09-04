import { Loader2 } from 'lucide-react'
import { Route, Routes } from 'react-router'
import { AppLayout } from '@/components/AppLayout'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/hooks/useAuth'
import CatalogoPage from '@/pages/CatalogoPage'
import ClientesPage from '@/pages/ClientesPage'
import ConfiguracoesPage from '@/pages/ConfiguracoesPage'
import DashboardPage from '@/pages/DashboardPage'
import FinanceiroPage from '@/pages/FinanceiroPage'
import LoginPage from '@/pages/LoginPage'
import OsPage from '@/pages/OsPage'
import VeiculosPage from '@/pages/VeiculosPage'

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
      <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-4">
        <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
        Restaurando sessão segura...
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <Card className="border-slate-800 bg-slate-900/60">
      <CardContent className="flex flex-col items-center justify-center gap-4 py-16 text-center">
        <p className="text-4xl font-bold text-white">404</p>
        <p className="text-slate-400">A rota solicitada não existe no OficinaCalc Pro.</p>
        <Button asChild className="bg-blue-600 text-white hover:bg-blue-500">
          <a href="/">Voltar ao dashboard</a>
        </Button>
      </CardContent>
    </Card>
  )
}

export default function App() {
  const { session, loading } = useAuth()

  if (loading) return <LoadingScreen />
  if (!session) return <LoginPage />

  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/clientes" element={<ClientesPage />} />
        <Route path="/veiculos" element={<VeiculosPage />} />
        <Route path="/catalogo" element={<CatalogoPage />} />
        <Route path="/os" element={<OsPage />} />
        <Route path="/financeiro" element={<FinanceiroPage />} />
        <Route path="/configuracoes" element={<ConfiguracoesPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppLayout>
  )
}
