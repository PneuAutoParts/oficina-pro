import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Lock } from "lucide-react";
import { usePlano } from "@/hooks/usePlano";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { BotaoMarketplace } from "./BotaoMarketplace";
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
  const logoMenu = logoOficina(config as never, "retangular"); // CFG-LOGO-002: só o logo OU só o nome (Configurações → Logo e identidade)
  // MT-001: "Plataforma" só para quem administra a plataforma (o servidor confere de novo)
  const souAdmin = useQuery({ queryKey: ["sou_admin_plataforma"], enabled: role === "super_admin", staleTime: 10 * 60_000,
    queryFn: async () => Boolean((await supabase.rpc("sou_admin_plataforma" as never)).data) });
  const { libera } = usePlano(); // PLANO-GATE-001: fora do plano aparece com cadeado (abre o aviso do plano)
  const cadeado = (to: string) => (libera(to) ? null : <Lock className="ml-auto size-3.5 shrink-0 text-warning-strong/80" aria-label="fora do plano" data-testid="menu-cadeado" />);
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
      <div className="flex items-center gap-2 px-4 py-4">
        {logoMenu ? (
          <span className="flex h-14 w-full items-center justify-center rounded-lg bg-white px-2 py-1" title={nomeOficina || undefined}>
            <img src={logoMenu} alt={nomeOficina || "Logo da oficina"} className="max-h-full max-w-full object-contain" data-testid="menu-logo" />
          </span>
        ) : (
          <p className="line-clamp-2 py-2 text-base font-semibold leading-tight" title={nomeOficina || "OficinaCalc Pro"} data-testid="menu-nome">{nomeOficina || "OficinaCalc Pro"}</p>
        )}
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
                <item.icon aria-hidden className="size-4 shrink-0" />
                {item.label}
                {cadeado(item.to)}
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
                <item.icon aria-hidden className="size-4 shrink-0" />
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
                        "flex items-center rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
                        pathname === child.to && "bg-primary/15 text-primary",
                      )}
                    >
                      {child.label}
                      {cadeado(child.to)}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <BotaoMarketplace variante="menu" />
      </nav>
    </aside>
  );
}
