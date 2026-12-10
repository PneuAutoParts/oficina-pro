import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { useAuth } from "@/context/AuthContext";
import { podeAcessar } from "@/lib/permissoes";

export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { role } = useAuth();
  // INF-001: só mostra o que o papel do usuário pode abrir
  const itens = NAV_ITEMS.flatMap((item) => {
    if (!item.children) return podeAcessar(item.to, role) ? [item] : [];
    const children = item.children.filter((child) => podeAcessar(child.to, role));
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
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-lg">
          🚐
        </span>
        <div className="leading-tight">
          <p className="text-sm font-semibold">OficinaCalc Pro</p>
          <p className="text-xs text-muted-foreground">Diesel leve</p>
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
