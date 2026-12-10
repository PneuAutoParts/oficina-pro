// Componente de navegação inferior para mobile
// Mostra atalhos rápidos para as telas mais usadas pelo mecânico no celular

import { useNavigate, useLocation } from "@tanstack/react-router";
import { ClipboardList, LayoutDashboard, Users, Wrench, DollarSign } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { podeAcessar } from "@/lib/permissoes";

const NAV_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, to: "/dashboard" },
  { label: "OS", icon: ClipboardList, to: "/os" },
  { label: "Clientes", icon: Users, to: "/clientes" },
  { label: "Catálogo", icon: Wrench, to: "/catalogo/servicos" },
  { label: "Financeiro", icon: DollarSign, to: "/financeiro/contas-receber" },
];

export function MobileNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { role } = useAuth();
  const itens = NAV_ITEMS.filter((item) => podeAcessar(item.to, role)); // INF-001

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur border-t border-border lg:hidden print:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <div className="flex items-center justify-around px-2 py-1">
        {itens.map((item) => {
          const active = location.pathname.startsWith(item.to);
          return (
            <button
              key={item.to}
              onClick={() => navigate({ to: item.to as never })}
              className={cn(
                "flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl transition-colors min-w-[56px]",
                active ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className={cn("size-5", active && "stroke-[2.5]")} />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
