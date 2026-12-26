// FEAT-CRM-002 — responder pelo sistema (API oficial da Meta). Regra da Meta: texto livre só dentro de 24 h desde a última
// mensagem do cliente; fora dela, só modelo aprovado (com as variáveis {{1}}, {{2}}… preenchidas).
import { useMemo, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { chamarMeta, useModelosMeta, type ContatoWA, type MensagemWA } from "@/hooks/useWhatsapp";

const JANELA_MS = 24 * 3600 * 1000;

export function RespostaMeta({ contato, mensagens }: { contato: ContatoWA; mensagens: MensagemWA[] }) {
  const qc = useQueryClient();
  const ultimaEntrada = useMemo(() => [...mensagens].reverse().find((m) => m.direcao === "entrada")?.enviada_em ?? null, [mensagens]);
  const resta = ultimaEntrada ? JANELA_MS - (Date.now() - new Date(ultimaEntrada).getTime()) : -1;
  const aberta = resta > 0;
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const modelos = useModelosMeta(!aberta);
  const aprovados = (modelos.data ?? []).filter((m) => m.status === "APPROVED");
  const [modelo, setModelo] = useState("");
  const m = aprovados.find((x) => `${x.nome}|${x.idioma}` === modelo) ?? null;
  const [params, setParams] = useState<string[]>([]);
  const previa = m ? m.texto.replace(/\{\{\s*(\d+)\s*\}\}/g, (_t, n: string) => params[Number(n) - 1] || `{{${n}}}`) : "";

  const enviar = async (corpo: Record<string, unknown>) => {
    setEnviando(true);
    const r = await chamarMeta("enviar", { contato_id: contato.id, ...corpo });
    setEnviando(false);
    if (r.ok) {
      setTexto(""); setParams([]);
      await Promise.all([qc.invalidateQueries({ queryKey: ["wa-mensagens", contato.id] }), qc.invalidateQueries({ queryKey: ["wa-contatos"] })]);
      toast.success("Enviado pelo WhatsApp oficial.");
    } else toast.error(r.erro ?? "Não foi possível enviar.");
  };

  if (!contato.telefone) return <p className="border-t p-2 text-center text-xs text-muted-foreground">Contato sem número: não dá para responder pela API.</p>;
  return (
    <div className="space-y-2 border-t p-2" data-testid="wa-resposta">
      {aberta ? (
        <>
          <div className="flex gap-2">
            <Textarea rows={2} maxLength={4096} placeholder="Escreva a resposta…" value={texto} onChange={(e) => setTexto(e.target.value)} data-testid="wa-resposta-texto"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && texto.trim()) { e.preventDefault(); void enviar({ texto: texto.trim() }); } }} />
            <Button onClick={() => void enviar({ texto: texto.trim() })} disabled={enviando || !texto.trim()} aria-label="Enviar" data-testid="wa-resposta-enviar">
              {enviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">Janela de conversa aberta: dá para mandar texto livre por mais {Math.max(1, Math.round(resta / 3600000))} h. Enter envia; Shift+Enter quebra a linha.</p>
        </>
      ) : (
        <div className="space-y-2" data-testid="wa-resposta-modelo">
          <p className="text-xs text-warning-soft">O cliente não falou com a oficina nas últimas 24 h: pela regra da Meta, só modelo aprovado.</p>
          {modelos.isError && <p className="text-xs text-danger-soft">{(modelos.error as Error).message}</p>}
          <div className="flex flex-wrap gap-2">
            <select aria-label="Modelo aprovado" className="h-9 min-w-56 flex-1 rounded-md border bg-background px-2 text-sm" value={modelo}
              onChange={(e) => { setModelo(e.target.value); setParams([]); }}>
              <option value="">{modelos.isLoading ? "Carregando modelos…" : aprovados.length ? "Escolha um modelo aprovado" : "Nenhum modelo aprovado"}</option>
              {aprovados.map((x) => <option key={`${x.nome}|${x.idioma}`} value={`${x.nome}|${x.idioma}`}>{x.nome} ({x.idioma})</option>)}
            </select>
            {m && Array.from({ length: m.params }, (_, i) => (
              <Input key={i} className="h-9 w-40" placeholder={`{{${i + 1}}}`} value={params[i] ?? ""}
                onChange={(e) => { const p = [...params]; p[i] = e.target.value; setParams(p); }} />
            ))}
            <Button onClick={() => m && void enviar({ template: { nome: m.nome, idioma: m.idioma, params }, previa })} disabled={enviando || !m || params.filter(Boolean).length < (m?.params ?? 0)}>
              {enviando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Send className="mr-1 size-4" />} Enviar modelo
            </Button>
          </div>
          {m && <p className="rounded bg-emerald-900/30 p-2 text-sm">{previa}</p>}
        </div>
      )}
    </div>
  );
}
