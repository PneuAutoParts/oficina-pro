// FEAT-OS-CHECKLIST-001 — cartão do checklist de entrada na tela da OS (situação + atalho para preencher/ver).
import { Link } from "@tanstack/react-router";
import { CheckCircle2, ClipboardCheck, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useChecklistOS } from "@/hooks/useChecklistOS";
import { pendencias } from "@/lib/checklist";

export function ChecklistDaOS({ osId, podePreencher }: { osId: string; podePreencher: boolean }) {
  const { data: ck, isLoading } = useChecklistOS(osId);
  if (isLoading) return null;

  const problemas = ck ? Object.values(ck.respostas.itens).filter((i) => i.s === "problema").length : 0;
  const falta = ck && !ck.concluido ? pendencias(ck.modelo, ck.respostas, ck.fotos, { nome: ck.ciencia_nome ?? "", assinatura: ck.ciencia_assinatura }) : [];

  return (
    <Card data-testid="checklist-da-os">
      <CardContent className="flex flex-wrap items-center gap-3 p-4">
        {ck?.concluido ? <CheckCircle2 className="h-5 w-5 text-success" /> : ck ? <Clock className="h-5 w-5 text-warning-strong" /> : <ClipboardCheck className="h-5 w-5 text-muted-foreground" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Checklist de entrada</p>
          <p className="text-xs text-muted-foreground">
            {!ck && "Ainda não feito: registre combustível, avarias, fotos e a ciência do cliente."}
            {ck?.concluido && <>Concluído{ck.ciencia_nome ? ` · ciência de ${ck.ciencia_nome}` : ""}{ck.concluido_em ? ` em ${new Date(ck.concluido_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}` : ""}</>}
            {ck && !ck.concluido && <>Em andamento · falta: {falta[0] ?? "concluir"}{falta.length > 1 ? ` (+${falta.length - 1})` : ""}</>}
            {ck && <> · {ck.respostas.avarias.length} avaria(s) · {problemas} item(ns) com problema · {ck.fotos.length} foto(s)</>}
          </p>
        </div>
        {(ck || podePreencher) && (
          <Button asChild size="sm" variant={ck?.concluido ? "outline" : "default"}>
            <Link to="/os/$id/checklist" params={{ id: osId }} data-testid="abrir-checklist">{!ck ? "Fazer checklist" : ck.concluido ? "Ver checklist" : "Continuar checklist"}</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
