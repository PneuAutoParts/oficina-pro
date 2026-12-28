// MENU-002 — telas irmãs que viraram um item só no menu: Início (Painel | Atendimento) e Pesquisas de satisfação
// (Enviar | Resultados). Cada aba continua sendo a tela de sempre (mesmo endereço); só aparece a que o perfil pode abrir.
import { Link, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/context/AuthContext";
import { podeAcessar } from "@/lib/permissoes";
import { cn } from "@/lib/utils";

export interface Aba { to: string; rotulo: string }
export const ABAS_INICIO: Aba[] = [{ to: "/dashboard", rotulo: "Painel" }, { to: "/atendimento", rotulo: "Atendimento" }];
export const ABAS_PESQUISAS: Aba[] = [{ to: "/marketing/pesquisas", rotulo: "Enviar" }, { to: "/marketing/satisfacao", rotulo: "Resultados (NPS e CES)" }];

export function AbasTela({ abas, rotulo }: { abas: Aba[]; rotulo: string }) {
  const path = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, "") || "/" });
  const { role } = useAuth();
  const visiveis = abas.filter((a) => podeAcessar(a.to, role));
  if (visiveis.length < 2) return null;
  return (
    <nav aria-label={rotulo} className="flex gap-1 border-b border-border" data-testid="abas-tela">
      {visiveis.map((a) => {
        const ativa = path === a.to;
        return (
          <Link key={a.to} to={a.to as never} aria-current={ativa ? "page" : undefined}
            className={cn("-mb-px min-h-11 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              ativa ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {a.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
