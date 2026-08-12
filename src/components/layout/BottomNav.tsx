import { Link, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { BOTTOM_NAV } from "./nav-items";

export function BottomNav() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border bg-card/95 backdrop-blur lg:hidden">
      {BOTTOM_NAV.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className={cn(
            "flex flex-col items-center gap-0.5 py-2 text-xs text-muted-foreground transition-colors",
            pathname.startsWith(item.to.split("/").slice(0, 2).join("/")) && "text-primary",
          )}
        >
          <span aria-hidden className="text-base">
            {item.icon}
          </span>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
