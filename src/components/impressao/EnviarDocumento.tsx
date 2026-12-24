// FEAT-ENVIO-DOC-001 — "Enviar ao cliente": gera o documento formatado (o mesmo da impressão) em PDF ou imagem,
// mostra a prévia e envia. Celular: abre o Compartilhar do aparelho com o arquivo (escolhe WhatsApp e o contato).
// Computador sem essa opção: baixa o arquivo e abre a conversa do cliente no WhatsApp com uma saudação.
import { useState } from "react";
import { Download, FileImage, FileText, Loader2, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { baixar, ddiEmpresa, enviarArquivo, gerarDocumento, podeCompartilharArquivo, telefoneWhatsapp, type DocumentoGerado } from "@/lib/compartilhar";
import { useConfigOficina } from "@/hooks/useConfigOficina";

export interface EnviarDocumentoProps {
  /** a folha de impressão já montada na página (elemento "hidden print:block") */
  alvo: () => HTMLElement | null;
  /** ex.: "Orçamento OR-2026-0007" — vira título e nome do arquivo */
  titulo: string;
  telefone: string | null | undefined;
  clienteNome?: string | null | undefined;
  oficinaNome?: string | null | undefined;
  /** margem da folha em mm quando o próprio documento não tem (padrão 10) */
  margemMm?: number | undefined;
  /** salvar antes de gerar (ex.: checklist com alterações) — devolve false para cancelar */
  antes?: (() => Promise<boolean>) | undefined;
  rotulo?: string | undefined;
  variant?: "default" | "outline" | "ghost" | "secondary";
  size?: "default" | "sm";
  className?: string | undefined;
}

export function EnviarDocumento({ alvo, titulo, telefone, clienteNome, oficinaNome, margemMm, antes, rotulo = "Enviar ao cliente", variant = "outline", size = "sm", className }: EnviarDocumentoProps) {
  const [aberto, setAberto] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [doc, setDoc] = useState<DocumentoGerado | null>(null);

  const primeiroNome = (clienteNome ?? "").trim().split(/\s+/)[0] ?? "";
  const mensagem = `Olá${primeiroNome ? `, ${primeiroNome}` : ""}! Segue ${titulo.toLowerCase().startsWith("orçamento") ? "o" : titulo.toLowerCase().startsWith("checklist") ? "o" : "a"} ${titulo}${oficinaNome ? ` da ${oficinaNome}` : ""}.`;
  const { config } = useConfigOficina();
  const ddi = ddiEmpresa(config); // código do país da empresa
  const telOk = telefoneWhatsapp(telefone, ddi);

  const abrir = async () => {
    if (antes && !(await antes())) return;
    const el = alvo();
    if (!el) { toast.error("Documento ainda carregando. Tente de novo em instantes."); return; }
    setAberto(true);
    setDoc(null);
    setGerando(true);
    try {
      // dá um instante para a folha terminar de carregar dados extras (ex.: códigos das peças)
      await new Promise((ok) => setTimeout(ok, 150));
      setDoc(await gerarDocumento(el, { nome: titulo, ...(margemMm != null ? { margemMm } : {}) }));
    } catch (e) {
      toast.error(`Não foi possível gerar o documento: ${(e as Error).message}`);
      setAberto(false);
    } finally {
      setGerando(false);
    }
  };

  const enviar = async (arquivo: File) => {
    const r = await enviarArquivo(arquivo, { titulo, mensagem, telefone, ddi });
    if (r === "baixado") toast.success(`${arquivo.name} baixado. A conversa do WhatsApp abriu: arraste o arquivo para ela (ou use o clipe 📎).`, { duration: 10000 });
    if (r === "compartilhado") setAberto(false);
  };

  const compartilhaDireto = doc ? podeCompartilharArquivo(doc.pdf) : false;

  return (
    <>
      <Button type="button" variant={variant} size={size} className={className} onClick={abrir} disabled={gerando} data-testid="btn-enviar-cliente">
        {gerando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Send className="mr-1 size-4" />} {rotulo}
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Enviar ao cliente</DialogTitle>
            <DialogDescription>
              {titulo} no mesmo formato da impressão. {compartilhaDireto
                ? "Ao enviar, escolha o WhatsApp e o contato."
                : telOk ? "O arquivo é baixado e a conversa do cliente abre no WhatsApp: é só anexar." : "Cliente sem celular no cadastro: o arquivo é baixado e o WhatsApp abre para escolher o contato."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex min-h-48 items-center justify-center rounded-md border bg-muted/40 p-2" data-testid="envio-previa">
            {gerando || !doc
              ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Gerando o documento…</p>
              : <img src={doc.previa} alt={`Prévia de ${titulo}`} className="max-h-[50vh] w-auto rounded bg-white shadow" />}
          </div>
          {doc && <p className="text-center text-xs text-muted-foreground" data-testid="envio-info">PDF com {doc.paginas} página{doc.paginas > 1 ? "s" : ""} · {(doc.pdf.size / 1024).toFixed(0)} kB · imagem {(doc.imagem.size / 1024).toFixed(0)} kB</p>}

          <div className="grid gap-2 sm:grid-cols-2">
            <Button disabled={!doc} onClick={() => doc && enviar(doc.pdf)} data-testid="envio-pdf">
              <FileText className="mr-1 size-4" /> Enviar PDF
            </Button>
            <Button variant="secondary" disabled={!doc} onClick={() => doc && enviar(doc.imagem)} data-testid="envio-imagem">
              <FileImage className="mr-1 size-4" /> Enviar como imagem
            </Button>
            <Button variant="ghost" size="sm" disabled={!doc} onClick={() => doc && baixar(doc.pdf)} data-testid="baixar-pdf"><Download className="mr-1 size-4" /> Baixar PDF</Button>
            <Button variant="ghost" size="sm" disabled={!doc} onClick={() => doc && baixar(doc.imagem)} data-testid="baixar-imagem"><Download className="mr-1 size-4" /> Baixar imagem</Button>
          </div>
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <MessageCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>PDF: o cliente abre e pode imprimir. Imagem: aparece direto na conversa, como um print. Mensagem que acompanha: “{mensagem}”</span>
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
