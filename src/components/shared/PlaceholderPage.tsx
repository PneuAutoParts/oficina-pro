import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, type Breadcrumb } from "./PageHeader";

interface PlaceholderPageProps {
  title: string;
  description: string;
  breadcrumbs?: Breadcrumb[];
  action?: ReactNode;
}

export function PlaceholderPage({
  title,
  description,
  breadcrumbs,
  action,
}: PlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={breadcrumbs}
        action={action}
      />
      <Card className="border-dashed border-border bg-card">
        <CardContent className="flex min-h-56 flex-col items-center justify-center gap-2 p-8 text-center">
          <span className="text-3xl" aria-hidden>
            🔧
          </span>
          <p className="text-sm font-medium">Módulo em construção</p>
          <p className="max-w-md text-sm text-muted-foreground">
            A estrutura, rotas e design system já estão prontos. Os dados reais deste módulo serão
            conectados ao banco na próxima etapa.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
