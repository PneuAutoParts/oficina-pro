// OS-ACESSO-001 — quando a OS não abre: diz o porquê, quem está executando e o que fazer (em vez de ficar carregando).
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Lock, SearchX, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";

interface Info { existe: boolean; numero?: string; status?: string; placa?: string | null; mecanicos?: string[]; papel?: string; mecanico_ve_todas?: boolean }

export function SemAcessoOS({ id }: { id: string }) {
  const info = useQuery({
    queryKey: ["os_acesso_info", id],
    retry: false,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: Info | null; error: { message: string } | null }>)("os_acesso_info", { p_os: id });
      if (error) throw new Error(error.message);
      return data ?? { existe: false };
    },
  });
  const i = info.data;
  const voltar = (
    <Link to="/os"><Button variant="outline" className="h-11"><ArrowLeft className="mr-2 size-4" /> Voltar ao pátio</Button></Link>
  );
  if (info.isLoading) return <p className="py-20 text-center text-sm text-muted-foreground">Verificando a OS…</p>;
  if (!i?.existe) {
    return (
      <Card className="mx-auto mt-10 max-w-md" data-testid="os-nao-encontrada">
        <CardContent className="space-y-3 p-6 text-center">
          <SearchX className="mx-auto size-10 text-muted-foreground" />
          <p className="text-lg font-semibold">OS não encontrada</p>
          <p className="text-sm text-muted-foreground">Ela pode ter sido excluída, ou o link é de outra oficina.</p>
          {voltar}
        </CardContent>
      </Card>
    );
  }
  const mecs = i.mecanicos ?? [];
  return (
    <Card className="mx-auto mt-10 max-w-md" data-testid="os-sem-acesso">
      <CardContent className="space-y-3 p-6 text-center">
        <Lock className="mx-auto size-10 text-warning-strong" />
        <p className="text-lg font-semibold">Você não tem acesso à {i.numero}{i.placa ? ` (${i.placa})` : ""}</p>
        <p className="text-sm text-muted-foreground">
          {i.papel === "mecanico" && i.mecanico_ve_todas === false
            ? "Nesta oficina, cada mecânico vê só as OS em que está escalado, e você não está nesta."
            : "Seu perfil não tem permissão para abrir esta OS."}
        </p>
        <div className="rounded-lg border p-3 text-left text-sm" data-testid="os-sem-acesso-mecanicos">
          <p className="mb-1 flex items-center gap-1 font-medium"><Wrench className="size-4" /> Quem está executando</p>
          {mecs.length ? <p>{mecs.join(", ")}</p> : <p className="text-muted-foreground">Ninguém escalado ainda.</p>}
        </div>
        <p className="text-xs text-muted-foreground">Para trabalhar nesta OS, peça ao gestor ou ao atendimento para incluir você como mecânico do serviço.</p>
        {voltar}
      </CardContent>
    </Card>
  );
}
