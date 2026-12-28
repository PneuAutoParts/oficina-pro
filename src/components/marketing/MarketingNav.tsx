// FEAT-MKT-005 — navegação única do marketing: as telas se complementam (clientes novos, campanhas, serviços que voltam,
// pesquisas/avaliações, links) e ficam a um clique umas das outras.
import { Link, useRouterState } from "@tanstack/react-router";

const ABAS = [
  { to: "/marketing", rotulo: "Resumo" }, // MENU-001: mesmos nomes do menu
  { to: "/marketing/clientes-novos", rotulo: "Clientes novos" },
  { to: "/marketing/retorno", rotulo: "Campanhas e retorno" },
  { to: "/marketing/servicos-que-voltam", rotulo: "Serviços que voltam" },
  { to: "/marketing/pesquisas", rotulo: "Pesquisas de satisfação", tambem: "/marketing/satisfacao" }, // MENU-002: Enviar | Resultados
  { to: "/marketing/como-funciona", rotulo: "Como funciona" },
] as const;

export function MarketingNav() {
  const path = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, "") || "/" });
  return (
    <nav aria-label="Marketing" className="-mx-1 flex gap-1 overflow-x-auto pb-1" data-testid="mkt-nav">
      {ABAS.map((a) => {
        const ativo = path === a.to || ("tambem" in a && path === a.tambem);
        return (
          <Link key={a.to} to={a.to}
            className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs transition-colors ${ativo ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            {a.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
