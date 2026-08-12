import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  label: string;
  value: string;
  icon: ReactNode;
  trend?: { value: string; direction: "up" | "down"; positive?: boolean };
  hint?: string;
  danger?: boolean;
}

export function KpiCard({ label, value, icon, trend, hint, danger }: KpiCardProps) {
  return (
    <Card className="border-border bg-card">
      <CardContent className="space-y-2 p-5">
        <div className="flex items-start justify-between">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {label}
          </p>
          <span className="text-muted-foreground">{icon}</span>
        </div>
        <div className="flex items-baseline gap-2">
          <p className={cn("text-2xl font-semibold", danger && "text-destructive")}>{value}</p>
          {trend && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 text-xs font-medium",
                trend.positive === false ? "text-destructive" : "text-leve",
              )}
            >
              {trend.direction === "up" ? (
                <ArrowUp className="size-3" />
              ) : (
                <ArrowDown className="size-3" />
              )}
              {trend.value}
            </span>
          )}
        </div>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
