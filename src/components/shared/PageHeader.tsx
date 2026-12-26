import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

export interface Breadcrumb {
  label: string;
  to?: string;
}

interface PageHeaderProps {
  title: string;
  description?: string | undefined;
  /** VISUAL-V2: false esconde a descrição no celular (telas de uso rápido, como o pátio) */
  descricaoNoCelular?: boolean | undefined;
  breadcrumbs?: Breadcrumb[] | undefined;
  action?: ReactNode | undefined;
}


export function PageHeader({ title, description, breadcrumbs, action, descricaoNoCelular = true }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1 text-xs text-muted-foreground">
            {breadcrumbs.map((c, index) => {
              // CFG-HUB-001: "Configurações" no caminho de qualquer tela leva de volta à Central
              const crumb = c.label === "Configurações" && !c.to && index < breadcrumbs.length - 1 ? { ...c, to: "/configuracoes" } : c;
              return (
              <span key={crumb.label} className="flex items-center gap-1">
                {index > 0 && <ChevronRight className="size-3" />}
                {crumb.to ? (
                  <Link to={crumb.to} className="transition-colors hover:text-foreground">
                    {crumb.label}
                  </Link>
                ) : (
                  <span>{crumb.label}</span>
                )}
              </span>
            ); })}
          </nav>
        )}
        <h1 className="text-2xl font-semibold tracking-tight sm:whitespace-nowrap">{title}</h1>
        {description && <p className={`text-sm text-muted-foreground ${descricaoNoCelular ? "" : "hidden sm:block"}`}>{description}</p>}
      </div>
      {action && <div className="flex w-full items-center gap-2 sm:w-auto">{action}</div>}
    </div>
  );
}
