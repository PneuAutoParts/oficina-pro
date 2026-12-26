// USO-001 — barras de uso do mês (tela Meu plano).
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { nomeMes, type UsoMes } from "@/hooks/useUso";

function Barra({ nome, usado = 0, limite, detalhe }: { nome: string; usado?: number | undefined; limite?: number | null | undefined; detalhe?: string | undefined }) {
  const temLimite = !!limite && limite > 0;
  const pct = temLimite ? Math.min(usado / limite!, 1) : 0;
  const cor = !temLimite ? "bg-primary" : usado >= limite! ? "bg-danger-strong" : pct >= 0.8 ? "bg-warning-strong" : "bg-success-strong";
  return (
    <div className="space-y-1" data-testid={`uso-${nome}`}>
      <div className="flex items-baseline justify-between text-sm"><span className="font-medium">{nome}</span>
        <span className="text-muted-foreground">{usado}{temLimite ? ` de ${limite}` : limite === 0 ? " (fora do plano)" : " (sem limite)"}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full ${cor}`} style={{ width: `${temLimite ? Math.max(pct * 100, usado ? 3 : 0) : 0}%` }} /></div>
      {detalhe && <p className="text-[11px] text-muted-foreground">{detalhe}</p>}
      {temLimite && usado > limite! && <p className="text-[11px] text-danger">{usado - limite!} acima do limite: entram na próxima fatura.</p>}
    </div>
  );
}

export function UsoDoMes({ uso }: { uso: UsoMes }) {
  return (
    <Card data-testid="uso-do-mes">
      <CardHeader className="pb-2"><CardTitle className="text-base">Uso de {nomeMes(uso.mes)}</CardTitle>
        <p className="text-xs text-muted-foreground">Passou do limite? Nada para: o que exceder é cobrado por unidade na fatura seguinte. Avisamos em 80% e em 100%.</p></CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-3">
        <Barra nome="Notas fiscais" usado={uso.notas} limite={uso.limite_notas} detalhe="Conta quando a nota é autorizada." />
        <Barra nome="Consultas" usado={uso.consultas} limite={uso.limite_consultas} detalhe={`Placa: ${uso.consultas_placa ?? 0} · CNPJ: ${uso.consultas_documento ?? 0}. A mesma placa no mesmo dia conta uma vez.`} />
        <Barra nome="Usuários ativos" usado={uso.usuarios_ativos} limite={uso.limite_usuarios ?? null} />
      </CardContent>
      {!!uso.historico?.length && (
        <CardContent className="pt-0">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Meses anteriores</p>
          <table className="w-full text-xs"><thead className="text-muted-foreground"><tr><th className="text-left font-normal">Mês</th><th className="text-right font-normal">Notas</th><th className="text-right font-normal">Consultas</th><th className="text-right font-normal">Excedente</th></tr></thead>
            <tbody>{uso.historico.map((h) => (
              <tr key={h.mes} className="border-t border-border/50"><td className="py-1 capitalize">{nomeMes(h.mes)}</td><td className="text-right">{h.notas}</td><td className="text-right">{h.consultas}</td>
                <td className="text-right">{(h.excedente_notas ?? 0) + (h.excedente_consultas ?? 0) > 0 ? `${h.excedente_notas} notas · ${h.excedente_consultas} consultas` : "—"}</td></tr>
            ))}</tbody></table>
        </CardContent>
      )}
    </Card>
  );
}
