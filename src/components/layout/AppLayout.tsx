import { useEffect, useState, type ReactNode } from "react";
import { useRouterState, useNavigate } from "@tanstack/react-router";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useAuth } from "@/context/AuthContext";
import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { MobileNav } from "./MobileNav"; // FE-014: substitui o BottomNav (5 atalhos + safe-area iPhone)
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { podeAcessar, rotaInicial } from "@/lib/permissoes";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS, TITULOS_FORA_DO_MENU } from "./nav-items";
import { usePlano } from "@/hooks/usePlano";
import { planoMinimoDaRota } from "@/lib/planos";
import { PlanoBloqueado } from "@/components/plano/PlanoBloqueado";

// CFG-HUB-001/002: telas de configuração que não estão no menu (ficam na Central) mostram o próprio nome no topo
const TITULOS_CONFIG: Record<string, string> = {
  "/configuracoes": "Central de configurações", "/configuracoes/custos": "Custos", "/configuracoes/equipe": "Horas produtivas",
  "/configuracoes/precificacao": "Precificação", "/configuracoes/hora-tecnica": "Hora técnica", "/configuracoes/usuarios": "Usuários e permissões",
  "/configuracoes/comissoes": "Equipe e comissões", "/configuracoes/checklist": "Checklist de entrada", "/configuracoes/marketing": "Links e pesquisa",
  "/configuracoes/whatsapp": "WhatsApp", "/configuracoes/painel": "Painel por perfil", "/configuracoes/fiscal": "Fiscal e certificado", "/configuracoes/identidade": "Logo e identidade", "/configuracoes/integracoes": "Integrações", "/configuracoes/assinatura": "Meu plano",
  "/configuracoes/oficina": "Dados da oficina", "/configuracoes/status": "Status e pátio", "/configuracoes/impressao": "Impressão",
};

function resolveTitle(pathname: string) {
  const cfg = TITULOS_CONFIG[pathname.replace(/\/$/, "") || "/"];
  if (cfg) return `Configurações · ${cfg}`;
  const fora = TITULOS_FORA_DO_MENU[pathname.replace(/\/$/, "")];
  if (fora) return fora;
  for (const item of NAV_ITEMS) {
    // o filho mais específico (ex.: /marketing/clientes-novos antes do painel /marketing)
    const child = (item.children ?? [])
      .filter((c) => pathname === c.to || pathname.startsWith(`${c.to}/`) || (c.to.split("/").length > 2 && pathname.startsWith(c.to)))
      .sort((a, b) => b.to.length - a.to.length)[0];
    if (child) return `${item.label} · ${child.label}`;
    if (pathname === item.to || pathname.startsWith(`${item.to}/`)) return item.label;
  }
  return "OficinaCalc Pro";
}

export function AppLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { session, loading, role, perfil, user, logout } = useAuth();
  const navigate = useNavigate();
  const { config, isLoading: configLoading, error: configError } = useConfigOficina();
  const { plano, libera, data: dadosPlano } = usePlano(); // PLANO-GATE-001
  const statusPlano = dadosPlano?.status;

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/login", replace: true });
  }, [loading, session, navigate]);

  // INF-004: oficina sem config_oficina vai para o onboarding (só após carregar e sem erro)
  // INF-001: só quem pode configurar (super_admin/gerencial) é levado ao onboarding
  useEffect(() => {
    if (loading || !session || !role || configLoading || configError) return;
    if (!config && podeAcessar("/onboarding", role) && !pathname.startsWith("/onboarding")) {
      navigate({ to: "/onboarding", replace: true });
    }
  }, [loading, session, role, configLoading, configError, config, pathname, navigate]);

  // INF-001: a tela inicial padrão (/dashboard) leva cada papel para a sua tela inicial
  useEffect(() => {
    if (loading || !role) return;
    if (pathname === "/dashboard" && !podeAcessar("/dashboard", role)) {
      navigate({ to: rotaInicial(role) as never, replace: true });
    }
  }, [loading, role, pathname, navigate]);

  if (loading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Carregando...
      </div>
    );
  }

  // INF-001 / MKT-INT-001: logado sem perfil ativo (ex.: cliente só do Marketplace) vê só o aviso e Sair, sem menu
  if (!perfil) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="max-w-sm space-y-3 rounded-xl border border-border bg-card p-6 text-center">
          <p className="text-lg font-semibold" data-testid="sem-acesso-oficinacalc">Sua conta não tem acesso ao OficinaCalc</p>
          <Button variant="outline" onClick={() => void logout().then(() => navigate({ to: "/login", replace: true }))}>
            Sair
          </Button>
        </div>
      </div>
    );
  }

  const permitido = podeAcessar(pathname, role);

  return (
    <div className="flex min-h-screen bg-background print:block print:min-h-0 print:bg-white">
      <div className="hidden lg:block print:hidden">
        <AppSidebar />
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-60 border-sidebar-border bg-sidebar p-0">
          <AppSidebar onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="contents print:hidden">
          <AppHeader
            title={resolveTitle(pathname)}
            onOpenSidebar={() => setMobileOpen(true)}
          />
        </div>
        {/* COBRANCA-001: pagamento atrasado (só quem cuida da conta vê) */}
        {statusPlano === "atrasada" && ["super_admin", "gerencial", "gestor", "financeiro"].includes(role ?? "") && !pathname.startsWith("/configuracoes/assinatura") && (
          <div className="flex flex-wrap items-center justify-center gap-2 border-b border-danger-strong/40 bg-danger-strong/10 px-4 py-2 text-sm text-danger-soft print:hidden" data-testid="faixa-atraso">
            Há fatura do sistema em atraso. Regularize para não ter o acesso limitado.
            <button type="button" className="font-semibold underline" onClick={() => navigate({ to: "/configuracoes/assinatura" })}>Ver faturas</button>
          </div>
        )}
        <main className="flex-1 p-4 pb-24 sm:p-6 lg:pb-6 print:p-0">
          {permitido && !libera(pathname) ? <PlanoBloqueado minimo={planoMinimoDaRota(pathname)!} atual={plano} /> : permitido ? children : (
            <div className="mx-auto mt-16 max-w-md space-y-3 rounded-xl border border-border bg-card p-6 text-center">
              <p className="text-lg font-semibold">Sem permissão</p>
              <p className="text-sm text-muted-foreground">Seu perfil não tem acesso a esta tela.</p>
              <Button onClick={() => navigate({ to: rotaInicial(role) as never })}>Ir para o início</Button>
            </div>
          )}
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
