// F7 — botão "Exportar" (CSV do que está filtrado), com carregando e aviso de quantas linhas saíram.
import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function BotaoExportar({ exportar, testid }: { exportar: () => Promise<number>; testid?: string }) {
  const [ocupado, setOcupado] = useState(false);
  return (
    <Button variant="outline" disabled={ocupado} data-testid={testid} title="Baixa em CSV (Excel) tudo o que está no filtro atual"
      onClick={async () => {
        setOcupado(true);
        try { const n = await exportar(); toast.success(n ? `${n} linha(s) exportada(s).` : "Nada para exportar com este filtro."); }
        catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao exportar"); }
        finally { setOcupado(false); }
      }}>
      {ocupado ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Download className="mr-1 size-4" />} Exportar
    </Button>
  );
}
