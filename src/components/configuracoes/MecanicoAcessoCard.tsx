// OS-ACESSO-001 — o que o mecânico enxerga: todas as OS (padrão, não limita) ou só as OS em que está escalado.
import { useState } from "react";
import { Wrench } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useAuth } from "@/context/AuthContext";

export function MecanicoAcessoCard() {
  const { config, update } = useConfigOficina();
  const { role } = useAuth();
  const [salvando, setSalvando] = useState(false);
  const podeEditar = role === "super_admin" || role === "gerencial" || role === "gestor";
  const veTodas = config?.mecanico_ve_todas_os ?? true;
  const escolher = async (v: boolean) => {
    if (v === veTodas || !podeEditar) return;
    setSalvando(true);
    try { await update({ mecanico_ve_todas_os: v }); toast.success("Acesso dos mecânicos atualizado."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); }
    finally { setSalvando(false); }
  };
  const opcoes: Array<[boolean, string, string]> = [
    [true, "Todas as OS da oficina", "Ideal para quem põe 1, 2 ou 3 mecânicos no mesmo carro sem escalar antes. Qualquer mecânico abre qualquer OS."],
    [false, "Só as OS em que ele está escalado", "Vê a OS se for o mecânico principal, se estiver escolhido em algum serviço (Responsáveis) ou se marcou tempo nela."],
  ];
  return (
    <Card data-testid="mecanico-acesso">
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Wrench className="size-4" /> O que o mecânico vê</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {opcoes.map(([v, t, d]) => (
          <label key={String(v)} className={`flex cursor-pointer gap-3 rounded-md border p-3 text-sm ${veTodas === v ? "border-primary bg-primary/5" : ""} ${!podeEditar ? "cursor-not-allowed opacity-70" : ""}`}>
            <input type="radio" name="mecanico_ve" className="mt-1 size-4" checked={veTodas === v} disabled={salvando || !podeEditar}
              onChange={() => void escolher(v)} data-testid={`mecanico-ve-${v ? "todas" : "escaladas"}`} />
            <span><span className="font-medium">{t}</span><span className="block text-xs text-muted-foreground">{d}</span></span>
          </label>
        ))}
        <p className="text-xs text-muted-foreground">Mais de um mecânico no mesmo carro: na OS, em Responsáveis, escolha os mecânicos do serviço. A comissão é dividida entre eles (igual, ou ajuste como 70/30).</p>
      </CardContent>
    </Card>
  );
}
