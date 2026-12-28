// FEAT-CRM-001 · CRM-1 — Conversas do WhatsApp em tempo real (recebidas pelo WAHA), com a origem de cada contato.
// Responder: com a API oficial da Meta conectada (FEAT-CRM-002), pelo próprio sistema; com o WAHA, pelo WhatsApp (botão abre a conversa).
import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Check, CheckCheck, ExternalLink, MessageCircle, Search, UserRound } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { ddiEmpresa } from "@/lib/compartilhar";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { RespostaMeta } from "@/components/crm/RespostaMeta";
import {
  ORIGEM_NOME, formatarTelefone, lerWhatsappConfig, metaPronta, nomeContato, nomeOrigem, useContatosWA, useMensagensWA, useOrigensWA, useTempoRealWA,
  type ContatoWA, type OrigemTipo,
} from "@/hooks/useWhatsapp";
import { useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/_app/crm/conversas")({ component: ConversasPage });

const hora = (s: string) => {
  const d = new Date(s);
  const hoje = new Date();
  return d.toDateString() === hoje.toDateString()
    ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
};
const ORIGENS_FIXAS: OrigemTipo[] = ["anuncio", "cliente_base", "indicacao", "outro", "nao_identificado"];

function ConversasPage() {
  const qc = useQueryClient();
  const { config } = useConfigOficina();
  const wa = lerWhatsappConfig(config?.whatsapp_config);
  const ddi = ddiEmpresa(config); // código do país da empresa
  const [busca, setBusca] = useState("");
  const [somenteNovos, setSomenteNovos] = useState(false);
  const [origem, setOrigem] = useState("");
  const [selId, setSelId] = useState<string | null>(null);
  const { data: contatos = [], isLoading } = useContatosWA({ busca, somenteNovos, origem });
  const { data: origens = [] } = useOrigensWA();
  const sel = contatos.find((c) => c.id === selId) ?? null;
  const { data: mensagens = [] } = useMensagensWA(selId);
  const fim = useRef<HTMLDivElement>(null);

  useTempoRealWA((m) => {
    if (m.direcao === "entrada" && m.contato_id !== selId) toast.message("Nova mensagem no WhatsApp", { description: "Veja em Marketing > Conversas do WhatsApp.", duration: 3000 });
  });

  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }); }, [mensagens.length, selId]);

  // ao abrir a conversa, zera as não lidas
  useEffect(() => {
    if (!sel || sel.nao_lidas === 0) return;
    void supabase.from("whatsapp_contatos").update({ nao_lidas: 0, updated_at: new Date().toISOString() }).eq("id", sel.id)
      .then(() => qc.invalidateQueries({ queryKey: ["wa-contatos"] }));
  }, [sel, qc]);

  const classificar = async (c: ContatoWA, valor: string) => {
    const patch = valor.startsWith("o:")
      ? { origem: "link", origem_id: valor.slice(2), origem_por: "manual", updated_at: new Date().toISOString() }
      : { origem: valor, origem_id: null, origem_por: "manual", updated_at: new Date().toISOString() };
    const { error } = await supabase.from("whatsapp_contatos").update(patch).eq("id", c.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Origem atualizada.");
    await qc.invalidateQueries({ queryKey: ["wa-contatos"] });
  };

  const naoConfigurado = !wa.waha_hmac_definida_em && contatos.length === 0 && !isLoading;
  const totalNovos = useMemo(() => contatos.filter((c) => !c.ja_era_cliente).length, [contatos]);

  return (
    <div className="space-y-4">
      <PageHeader title="Conversas (WhatsApp)" description="Mensagens recebidas pelo WhatsApp da oficina, em tempo real, com a origem de cada contato."
        action={<Button asChild variant="outline"><Link to="/crm/manual"><BookOpen className="mr-1 size-4" /> Manual</Link></Button>} />
      {naoConfigurado && (
        <div className="rounded-md border border-warning-strong/40 bg-warning-strong/10 p-3 text-sm">
          WhatsApp ainda não conectado. A gerência configura em <Link to="/configuracoes/whatsapp" className="font-medium underline">Configurações &gt; WhatsApp (WAHA)</Link>.
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {/* lista */}
        <div className={`space-y-2 ${sel ? "hidden lg:block" : ""}`}>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input className="pl-8" placeholder="Nome ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} data-testid="wa-busca" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={somenteNovos ? "default" : "outline"} onClick={() => setSomenteNovos(!somenteNovos)} data-testid="wa-so-novos">
              Só contatos novos {somenteNovos ? `(${totalNovos})` : ""}
            </Button>
            <select aria-label="Filtrar por origem" className="h-8 rounded-md border bg-background px-2 text-sm" value={origem} onChange={(e) => setOrigem(e.target.value)}>
              <option value="">Todas as origens</option>
              <option value="link">Links rastreáveis (todos)</option>
              {origens.map((o) => <option key={o.id} value={`o:${o.id}`}>· {o.nome}</option>)}
              {ORIGENS_FIXAS.map((o) => <option key={o} value={o}>{ORIGEM_NOME[o]}</option>)}
            </select>
          </div>
          <div className="max-h-[70vh] divide-y overflow-y-auto rounded-md border" data-testid="wa-lista">
            {isLoading && <p className="p-3 text-sm text-muted-foreground">Carregando…</p>}
            {!isLoading && contatos.length === 0 && <p className="p-3 text-sm text-muted-foreground">Nenhuma conversa.</p>}
            {contatos.map((c) => (
              <button key={c.id} type="button" onClick={() => setSelId(c.id)} data-testid="wa-contato"
                className={`flex w-full items-start gap-2 p-2.5 text-left hover:bg-muted ${c.id === selId ? "bg-muted" : ""}`}>
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
                  {nomeContato(c, ddi).slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium">{nomeContato(c, ddi)}</span>
                    {!c.ja_era_cliente && <Badge className="h-4 bg-success-solid px-1.5 text-[10px] hover:bg-success-solid">novo</Badge>}
                    <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{hora(c.ultimo_contato_em)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs text-muted-foreground">{nomeOrigem(c)}{c.telefone ? ` · ${formatarTelefone(c.telefone, ddi)}` : ""}</span>
                    {c.nao_lidas > 0 && <span className="ml-auto rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">{c.nao_lidas}</span>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* conversa */}
        <div className={`${sel ? "" : "hidden lg:flex"} flex min-h-[60vh] flex-col rounded-md border`}>
          {!sel ? (
            <div className="m-auto p-6 text-center text-sm text-muted-foreground"><MessageCircle className="mx-auto mb-2 size-8 opacity-50" />Escolha uma conversa.</div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b p-3">
                <Button size="icon" variant="ghost" className="lg:hidden" onClick={() => setSelId(null)} aria-label="Voltar"><ArrowLeft className="size-4" /></Button>
                <div className="min-w-0">
                  <p className="font-semibold">{nomeContato(sel, ddi)}</p>
                  <p className="text-xs text-muted-foreground">
                    {sel.telefone ? formatarTelefone(sel.telefone, ddi) : sel.wa_id} · 1º contato {new Date(sel.primeiro_contato_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                    {sel.primeira_resposta_em && ` · respondido em ${Math.max(0, Math.round((+new Date(sel.primeira_resposta_em) - +new Date(sel.primeiro_contato_em)) / 60000))} min`}
                  </p>
                </div>
                <div className="ml-auto flex flex-wrap gap-2">
                  {sel.cliente_id && (
                    <Button asChild size="sm" variant="outline"><Link to="/clientes/$id" params={{ id: sel.cliente_id }}><UserRound className="mr-1 size-4" /> Cadastro</Link></Button>
                  )}
                  {sel.telefone && (
                    <Button asChild size="sm"><a href={`https://wa.me/${sel.telefone}`} target="_blank" rel="noreferrer"><ExternalLink className="mr-1 size-4" /> Responder no WhatsApp</a></Button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-b bg-muted/30 px-3 py-2 text-sm" data-testid="wa-origem">
                <span className="text-muted-foreground">Origem:</span>
                <select aria-label="Origem do contato" className="h-8 rounded-md border bg-background px-2 text-sm" data-testid="wa-origem-select"
                  value={sel.origem === "link" && sel.origem_id ? `o:${sel.origem_id}` : sel.origem} onChange={(e) => classificar(sel, e.target.value)}>
                  {origens.map((o) => <option key={o.id} value={`o:${o.id}`}>{o.nome}</option>)}
                  {sel.origem === "link" && !sel.origem_id && <option value="link">Link rastreável</option>}
                  {ORIGENS_FIXAS.map((o) => <option key={o} value={o}>{ORIGEM_NOME[o]}</option>)}
                </select>
                <span className="text-xs text-muted-foreground">{sel.origem_por === "manual" ? "definida manualmente" : "identificada automaticamente"}</span>
                {sel.origem_detalhe && sel.origem !== "link" && <span className="w-full text-xs text-muted-foreground">{sel.origem_detalhe}</span>}
              </div>

              <div className="flex-1 space-y-1.5 overflow-y-auto bg-muted/10 p-3" style={{ maxHeight: "58vh" }} data-testid="wa-mensagens">
                {mensagens.map((m) => (
                  <div key={m.id} className={`flex ${m.direcao === "saida" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[80%] rounded-lg px-3 py-1.5 text-sm shadow-sm ${m.direcao === "saida" ? "bg-emerald-700 text-white" : "bg-card"}`}>
                      <p className="whitespace-pre-wrap break-words">{m.texto ?? (m.tem_midia ? "[mídia]" : `[${m.tipo}]`)}</p>
                      {m.ack === -1 && m.erro && <p className="mt-0.5 text-[10px] text-red-200">Motivo: {m.erro}</p>}
                      <p className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] ${m.direcao === "saida" ? "text-white/70" : "text-muted-foreground"}`}>
                        {new Date(m.enviada_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                        {m.direcao === "saida" && m.ack === -1 && <span className="text-red-200" title={m.erro ?? ""}>não entregue</span>}
                        {m.direcao === "saida" && m.ack !== -1 && (m.ack != null && m.ack >= 3 ? <CheckCheck className="size-3 text-info-soft" /> : m.ack != null && m.ack >= 2 ? <CheckCheck className="size-3" /> : <Check className="size-3" />)}
                      </p>
                    </div>
                  </div>
                ))}
                <div ref={fim} />
              </div>
              {metaPronta(wa)
                ? <RespostaMeta contato={sel} mensagens={mensagens} />
                : <p className="border-t p-2 text-center text-xs text-muted-foreground">Para responder pelo sistema, conecte a API oficial da Meta em Configurações &gt; WhatsApp. Por enquanto, use “Responder no WhatsApp”: a resposta aparece aqui também.</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
