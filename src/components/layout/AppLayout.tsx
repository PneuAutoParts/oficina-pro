import { useEffect, useState, type ReactNode } from "react";
import { useRouterState, useNavigate } from "@tanstack/react-router";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useAuth } from "@/context/AuthContext";
import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { MobileNav } from "./MobileNav"; // FE-014: substitui o BottomNav (5 atalhos + safe-area iPhone)
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { NAV_ITEMS } from "./nav-items";

const OS_ATRASADAS = 3;

function resolveTitle(pathname: string) {
  for (const item of NAV_ITEMS) {
    for (const child of item.children ?? []) {
      if (pathname.startsWith(child.to)) return `${item.label} · ${child.label}`;
    }
    if (pathname === item.to || pathname.startsWith(`${item.to}/`)) return item.label;
  }
  return "OficinaCalc Pro";
}

export function AppLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const { config, isLoading: configLoading, error: configError } = useConfigOficina();

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/login", replace: true });
  }, [loading, session, navigate]);

  // INF-004: oficina sem config_oficina vai para o onboarding (só após carregar e sem erro)
  useEffect(() => {
    if (loading || !session || configLoading || configError) return;
    if (!config && !pathname.startsWith("/onboarding")) navigate({ to: "/onboarding", replace: true });
  }, [loading, session, configLoading, configError, config, pathname, navigate]);

  if (loading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Carregando...
      </div>
    );
  }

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
            osAtrasadas={OS_ATRASADAS}
            onOpenSidebar={() => setMobileOpen(true)}
          />
        </div>
        <main className="flex-1 p-4 pb-24 sm:p-6 lg:pb-6 print:p-0">{children}</main>
      </div>

      <MobileNav />
    </div>
  );
}
