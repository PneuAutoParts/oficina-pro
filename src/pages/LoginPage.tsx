import { useState, type FormEvent } from 'react'
import { KeyRound, Loader2, ShieldCheck, Wrench } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SUPABASE_PROJECT_REF } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'

export default function LoginPage() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    try {
      if (mode === 'signin') {
        await signIn(email, password)
        toast.success('Login realizado com sucesso')
      } else {
        await signUp(email, password)
        toast.success('Conta criada. Se a confirmação de e-mail estiver ativa, verifique sua caixa de entrada.')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível autenticar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 p-4 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,.20),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(245,158,11,.14),transparent_35%)]" />
      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/70 shadow-2xl shadow-black/40 backdrop-blur lg:grid-cols-[1.1fr_.9fr]">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-950 to-blue-950 p-10 lg:flex">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500 shadow-lg shadow-blue-500/30">
              <Wrench className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xl font-bold">OficinaCalc Pro</p>
              <p className="text-sm text-slate-400">Precificação real para diesel leve</p>
            </div>
          </div>
          <div className="space-y-6">
            <h1 className="max-w-md text-4xl font-bold leading-tight tracking-tight">
              Controle sua oficina com dados reais do Supabase.
            </h1>
            <p className="max-w-md text-slate-400">
              Clientes, veículos, serviços, ordens de serviço, histórico e financeiro em uma única operação.
            </p>
            <div className="grid max-w-md grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <ShieldCheck className="mb-3 h-5 w-5 text-emerald-400" />
                RLS ativo e acesso autenticado
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <KeyRound className="mb-3 h-5 w-5 text-amber-400" />
                Sessão segura com Supabase Auth
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-500">Projeto: {SUPABASE_PROJECT_REF}</p>
        </div>

        <Card className="border-0 bg-transparent shadow-none">
          <CardHeader className="space-y-2 p-8 pb-4">
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-300 lg:hidden">
              <Wrench className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl text-white">{mode === 'signin' ? 'Entrar' : 'Criar acesso'}</CardTitle>
            <CardDescription className="text-slate-400">
              Use uma conta do Supabase Auth para acessar os dados protegidos por RLS.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-8 pt-2">
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-600"
                  placeholder="voce@oficina.com.br"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Senha</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-600"
                  placeholder="••••••••"
                />
              </div>
              <Button type="submit" className="w-full bg-blue-600 text-white hover:bg-blue-500" disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {mode === 'signin' ? 'Entrar no sistema' : 'Criar conta'}
              </Button>
            </form>
            <Button
              variant="ghost"
              className="mt-4 w-full text-slate-400 hover:bg-slate-800 hover:text-white"
              onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            >
              {mode === 'signin' ? 'Ainda não tenho usuário' : 'Já tenho usuário'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
