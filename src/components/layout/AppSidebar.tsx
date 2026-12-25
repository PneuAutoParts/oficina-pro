import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { logoOficina } from "@/lib/logoOficina";
import { podeAcessar } from "@/lib/permissoes";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { role } = useAuth();
  const { config } = useConfigOficina();
  const nomeOficina = (config as { nome_oficina?: string | null } | null)?.nome_oficina ?? ""; // MT-001: nome da oficina logada (não fixo)
  const logoMenu = logoOficina(config as never, "quadrado"); // CFG-LOGO-001: logo da oficina no lugar do ícone fixo
  // MT-001: "Plataforma" só para quem administra a plataforma (o servidor confere de novo)
  const souAdmin = useQuery({ queryKey: ["sou_admin_plataforma"], enabled: role === "super_admin", staleTime: 10 * 60_000,
    queryFn: async () => Boolean((await supabase.rpc("sou_admin_plataforma" as never)).data) });
  const pode = (to: string) => podeAcessar(to, role) && (to !== "/plataforma" || souAdmin.data === true);
  // INF-001: só mostra o que o papel do usuário pode abrir
  const itens = NAV_ITEMS.flatMap((item) => {
    if (!item.children) return pode(item.to) ? [item] : [];
    const children = item.children.filter((child) => pode(child.to));
    return children.length ? [{ ...item, children }] : [];
  });
  const [openGroups, setOpenGroups] = useState<string[]>(() =>
    NAV_ITEMS.filter((item) => item.children?.some((child) => pathname.startsWith(child.to))).map(
      (item) => item.label,
    ),
  );

  const toggle = (label: string) =>
    setOpenGroups((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
    );

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex items-center gap-2 px-4 py-5">
        <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary text-lg">
          {logoMenu ? <img src={logoMenu} alt="" className="size-full bg-white object-contain" data-testid="menu-logo" /> : "🚐"}
        </span>
        <div className="leading-tight">
          <p className="max-w-[10rem] truncate text-sm font-semibold" title={nomeOficina || "OficinaCalc Pro"}>{nomeOficina || "OficinaCalc Pro"}</p>
          {nomeOficina && nomeOficina.trim().toLowerCase() !== "oficinacalc pro" && <p className="text-xs text-muted-foreground">OficinaCalc Pro</p>}
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-6">
        {itens.map((item) => {
          const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
          const groupActive = item.children?.some((child) => pathname.startsWith(child.to));
          const open = openGroups.includes(item.label);

          if (!item.children) {
            return (
              <Link
                key={item.label}
                to={item.to}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
                  active && "bg-primary/15 text-primary",
                )}
              >
                <span aria-hidden>{item.icon}</span>
                {item.label}
              </Link>
            );
          }

          return (
            <div key={item.label}>
              <button
                type="button"
                onClick={() => toggle(item.label)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
                  groupActive && "text-foreground",
                )}
              >
                <span aria-hidden>{item.icon}</span>
                {item.label}
                <ChevronDown
                  className={cn("ml-auto size-4 transition-transform", open && "rotate-180")}
                />
              </button>
              {open && (
                <div className="mt-1 space-y-1 border-l border-sidebar-border pl-4">
                  {item.children.map((child) => (
                    <Link
                      key={child.to}
                      to={child.to}
                      onClick={onNavigate}
                      className={cn(
                        "block rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
                        pathname === child.to && "bg-primary/15 text-primary",
                      )}
                    >
                      {child.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
