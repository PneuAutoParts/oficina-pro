import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { rotaInicial } from "@/lib/permissoes";

export const Route = createFileRoute("/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Entrar | OficinaCalc Pro" },
      {
        name: "description",
        content: "Acesse o OficinaCalc Pro, o sistema de gestão para oficinas mecânicas.",
      },
      { property: "og:title", content: "Entrar | OficinaCalc Pro" },
      {
        property: "og:description",
        content: "Acesse o OficinaCalc Pro, o sistema de gestão para oficinas mecânicas.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { login, session, loading, role } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // cada perfil entra pela sua tela inicial (mecânico: OS; atendente: Atendimento; demais: Painel) — espera o perfil carregar
  useEffect(() => {
    if (!loading && session) navigate({ to: rotaInicial(role) as never, replace: true });
  }, [loading, session, role, navigate]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password); // o redirecionamento acontece no efeito acima, quando o perfil carregar
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível entrar");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div className="pointer-events-none absolute -top-32 -left-24 size-96 rounded-full bg-primary/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-32 size-96 rounded-full bg-diesel/10 blur-3xl" />

      <Card className="relative w-full max-w-md border-border bg-card shadow-2xl">
        <CardContent className="space-y-6 p-8">
          <div className="space-y-3 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary text-2xl">
              🚐
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">OficinaCalc Pro</h1>
              <p className="text-sm text-muted-foreground">
                Gestão inteligente para oficinas mecânicas
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-diesel/30 bg-diesel/15 px-3 py-1 text-xs font-medium text-diesel">
              🚐 Carros, vans, utilitários e caminhões
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="voce@oficina.com.br"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
              />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Entrando..." : "Entrar"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
