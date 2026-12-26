// MKT-INT-001 — botão que abre o app Marketplace em nova aba. Só aparece quando liberado = true.
import { ExternalLink, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MARKETPLACE_URL, useMarketplace } from "@/hooks/useMarketplace";

export function BotaoMarketplace({ variante = "botao", className }: { variante?: "botao" | "menu"; className?: string }) {
  const { liberado } = useMarketplace();
  if (!liberado) return null;
  if (variante === "menu") {
    return (
      <a href={MARKETPLACE_URL} target="_blank" rel="noopener noreferrer" data-testid="menu-marketplace"
        className={cn("flex min-h-11 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent", className)}>
        <Store className="size-4" aria-hidden /> Marketplace <ExternalLink className="ml-auto size-3.5 opacity-70" aria-hidden />
        <span className="sr-only">(abre em nova aba)</span>
      </a>
    );
  }
  return (
    <Button variant="outline" asChild className={className}>
      <a href={MARKETPLACE_URL} target="_blank" rel="noopener noreferrer" data-testid="botao-marketplace">
        <Store className="mr-2 size-4" aria-hidden /> Marketplace <span className="sr-only">(abre em nova aba)</span>
      </a>
    </Button>
  );
}
