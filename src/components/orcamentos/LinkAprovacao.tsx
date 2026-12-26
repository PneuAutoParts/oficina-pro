// FEAT-ORC-OS-001 parte 4b — botão "Link de aprovação": gera o link público do orçamento e envia ao cliente
// (WhatsApp ou copiar). O cliente aprova/recusa cada item no celular; a resposta aparece no próprio orçamento.
// Opcional: a oficina pode continuar marcando a resposta do cliente na tela, como antes.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Link2, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { ddiEmpresa, telefoneWhatsapp } from "@/lib/compartilhar";
import { formatDate } from "@/lib/format";
import { useConfigOficina } from "@/hooks/useConfigOficina";

export const linkAprovacao = (token: string) => `${typeof window !== "undefined" ? window.location.origin : ""}/aprovar/${token}`;

const rpc = (fn: string, args: Record<string, unknown>) =>
  (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, args);

export function LinkAprovacao({ orcamentoId, numero, clienteNome, telefone }: {
  orcamentoId: string; numero: string; clienteNome?: string | null | undefined; telefone?: string | null | undefined;
}) {
  const qc = useQueryClient();
  const { config } = useConfigOficina();
  const [aberto, setAberto] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [link, setLink] = useState<{ url: string; expira: string } | null>(null);
  const [copiado, setCopiado] = useState(false);

  const gerar = async () => {
    setGerando(true);
    const { data, error } = await rpc("orcamento_link_gerar", { p_orcamento: orcamentoId });
    setGerando(false);
    if (error) { toast.error(error.message); return; }
    const r = data as { token: string; expira_em: string };
    setLink({ url: linkAprovacao(r.token), expira: r.expira_em });
    setAberto(true);
    void qc.invalidateQueries({ queryKey: ["orcamento", orcamentoId] });
  };

  const primeiro = (clienteNome ?? "").trim().split(/\s+/)[0] ?? "";
  const nomeCli = primeiro ? primeiro.charAt(0).toUpperCase() + primeiro.slice(1).toLowerCase() : "";
  const mensagem = link
    ? `Olá${nomeCli ? `, ${nomeCli}` : ""}! Segue o orçamento ${numero}${config?.nome_oficina ? ` da ${config.nome_oficina}` : ""}. ` +
      `Você pode aprovar ou recusar cada item por este link: ${link.url}`
    : "";
  const tel = telefoneWhatsapp(telefone, ddiEmpresa(config));

  const copiar = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(link.url); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }
    catch { toast.error("Não foi possível copiar. Selecione o link e copie."); }
  };

  return (
    <>
      <Button variant="outline" size="sm" disabled={gerando} onClick={() => void gerar()} data-testid="btn-link-aprovacao">
        {gerando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Link2 className="mr-1 size-4" />} Link de aprovação
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Link de aprovação do orçamento</DialogTitle>
            <DialogDescription>
              O cliente abre no celular, aprova ou recusa cada item, e a resposta aparece aqui no orçamento.
              {link ? ` Válido até ${formatDate(link.expira)}.` : ""}
            </DialogDescription>
          </DialogHeader>
          {link && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input readOnly value={link.url} aria-label="Link de aprovação" onFocus={(e) => e.currentTarget.select()} data-testid="link-aprovacao-url" />
                <Button type="button" variant="outline" onClick={() => void copiar()} aria-label="Copiar link">
                  {copiado ? <Check className="size-4" /> : <Copy className="size-4" />}
                </Button>
              </div>
              {!tel && <p className="text-xs text-muted-foreground">O cliente não tem telefone válido no cadastro: o WhatsApp abre para você escolher o contato.</p>}
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setAberto(false)}>Fechar</Button>
            <Button asChild disabled={!link}>
              <a href={`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noopener noreferrer" data-testid="link-aprovacao-whatsapp">
                <MessageCircle className="mr-1 size-4" /> Enviar pelo WhatsApp
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
