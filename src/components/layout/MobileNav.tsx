// Barra de baixo do celular. MENU-001: atalhos por perfil (BARRA_CELULAR); só aparece o que o perfil pode abrir.
// "Ajuda" abre o mesmo painel do botão "?" do topo.
import { useNavigate, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { podeAcessar } from "@/lib/permissoes";
import { abrirAjuda } from "@/components/ajuda/PainelAjuda";
import { BARRA_CELULAR } from "./nav-items";

export function MobileNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { role } = useAuth();
  const itens = (role ? BARRA_CELULAR[role] ?? [] : []).filter((item) => item.to === null || podeAcessar(item.to, role)); // INF-001
  if (!itens.length) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur border-t border-border lg:hidden print:hidden"
      aria-label="Atalhos" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <div className="flex items-center justify-around px-2 py-1">
        {itens.map((item) => {
          const active = item.to !== null && (location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => (item.to === null ? abrirAjuda() : navigate({ to: item.to as never }))}
              aria-current={active ? "page" : undefined}
              data-testid={`barra-${item.label}`}
              className={cn(
                "flex min-h-11 min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2 transition-colors",
                active ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon aria-hidden className={cn("size-5", active && "stroke-[2.5]")} />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
