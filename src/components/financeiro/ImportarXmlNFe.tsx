// F9 / FEAT-NF-002 — importar NF-e pelo XML: lê e valida no navegador (src/lib/nfe.ts), sugere a peça de cada item
// (vínculo lembrado do fornecedor → código de barras → referência do fabricante → código interno), deixa trocar ou
// lançar sem estoque, e grava tudo numa transação (nfe_importar: fornecedor, nota, contas a pagar, estoque, vínculos).
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Download, FileUp, Link2, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PecaSeletor } from "@/components/pecas/PecaSeletor";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useFiscalConfig } from "@/hooks/useFiscalConfig";
import { dataBR } from "@/lib/csv";
import { chaveValida, lerNFe, temErro, type NFe } from "@/lib/nfe";
import { supabase } from "@/lib/supabase";

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
interface Ligacao { peca_id: string | null; nome: string | null; origem: string | null; lembrar: boolean }

export function ImportarXmlNFe({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { config } = useConfigOficina();
  const { perfil } = useAuth();
  const filial = (perfil as { filial_id?: string | null } | null)?.filial_id ?? null; // a nota é gravada na filial atual
  const fiscal = useFiscalConfig();
  const [chaveBusca, setChaveBusca] = useState("");
  const [nota, setNota] = useState<NFe | null>(null);
  const [xml, setXml] = useState("");
  const [arquivo, setArquivo] = useState("");
  const [ligacoes, setLigacoes] = useState<Ligacao[]>([]);
  const [vencimento, setVencimento] = useState("");
  const [jaImportada, setJaImportada] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const [gravando, setGravando] = useState(false);

  const ler = async (f: File) => {
    setLendo(true); setArquivo(f.name); setNota(null); setJaImportada(null);
    try {
      const texto = await f.text();
      // espera a configuração fiscal carregar (senão o destinatário não é conferido)
      const fx = fiscal.data !== undefined ? fiscal.data : (await fiscal.refetch()).data;
      const cnpjEmpresa = fx?.cnpj ?? (((config as { cnpj?: string | null } | null)?.cnpj ?? "").replace(/\D/g, "") || null);
      const n = lerNFe(texto, cnpjEmpresa);
      setXml(texto); setNota(n);
      setVencimento(n.duplicatas.find((d) => d.vencimento)?.vencimento || (() => { const d = new Date(`${n.emissao}T12:00:00`); d.setDate(d.getDate() + 30); return d.toLocaleDateString("sv-SE"); })());
      // já importada?
      const { data: dup } = await supabase.from("entrada_notas").select("numero_nf,created_at").eq("chave", n.chave).eq("ativo", true).eq("filial_id", filial!).maybeSingle();
      if (dup) setJaImportada(`Esta NF-e já foi importada em ${new Date((dup as { created_at: string }).created_at).toLocaleDateString("pt-BR")}.`);
      // sugestão de peça por item: vínculo lembrado → código de barras → referência do fabricante → código interno
      const { data: forn } = await supabase.from("fornecedores").select("id").eq("cnpj", n.emitente.cnpj).eq("filial_id", filial!).maybeSingle();
      const vinc = forn ? (await supabase.from("nfe_vinculos").select("codigo_fornecedor,peca_id, pecas(nome)").eq("fornecedor_id", (forn as { id: string }).id)).data ?? [] : [];
      const codigos = [...new Set(n.itens.flatMap((i) => [i.codigo, i.ean ?? ""]).filter(Boolean))];
      const { data: pecas } = codigos.length
        ? await supabase.from("pecas").select("id,nome,codigo,codigo_barras,referencia_fabricante").eq("ativo", true).or(`filial_id.eq.${filial},filial_id.is.null`)
            .or([`codigo.in.(${codigos.map((c) => `"${c.replace(/["\\]/g, "")}"`).join(",")})`, `codigo_barras.in.(${codigos.map((c) => `"${c.replace(/["\\]/g, "")}"`).join(",")})`, `referencia_fabricante.in.(${codigos.map((c) => `"${c.replace(/["\\]/g, "")}"`).join(",")})`].join(","))
        : { data: [] };
      const lista = (pecas ?? []) as Array<{ id: string; nome: string; codigo: string; codigo_barras: string | null; referencia_fabricante: string | null }>;
      setLigacoes(n.itens.map((it) => {
        const v = (vinc as Array<{ codigo_fornecedor: string; peca_id: string; pecas: { nome: string } | null }>).find((x) => x.codigo_fornecedor === it.codigo);
        if (v) return { peca_id: v.peca_id, nome: v.pecas?.nome ?? "peça", origem: "lembrado deste fornecedor", lembrar: true };
        const porEan = it.ean ? lista.find((p) => p.codigo_barras === it.ean) : undefined;
        if (porEan) return { peca_id: porEan.id, nome: porEan.nome, origem: "código de barras", lembrar: true };
        const porRef = lista.find((p) => p.referencia_fabricante && p.referencia_fabricante.toUpperCase() === it.codigo.toUpperCase());
        if (porRef) return { peca_id: porRef.id, nome: porRef.nome, origem: "referência do fabricante", lembrar: true };
        const porCod = lista.find((p) => p.codigo === it.codigo);
        if (porCod) return { peca_id: porCod.id, nome: porCod.nome, origem: "código interno", lembrar: true };
        return { peca_id: null, nome: null, origem: null, lembrar: true };
      }));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível ler o XML"); } finally { setLendo(false); }
  };

  const importar = async () => {
    if (!nota) return;
    setGravando(true);
    try {
      const { data, error } = await supabase.rpc("nfe_importar", { p: {
        chave: nota.chave, numero: nota.numero, serie: nota.serie, emissao: nota.emissao, natureza: nota.natureza, protocolo: nota.protocolo,
        emitente: nota.emitente, totais: nota.totais, xml,
        itens: nota.itens.map((it, i) => ({ ...it, peca_id: ligacoes[i]?.peca_id ?? null, lembrar: ligacoes[i]?.lembrar ?? true })),
        // se as duplicatas não somam o total, usa uma conta só com o vencimento informado
        duplicatas: dupsOk ? nota.duplicatas : [],
        vencimento_padrao: vencimento,
      } as never });
      if (error) throw new Error(error.message);
      const r = data as { contas: number; estoque: number; vinculos: number };
      toast.success(`NF ${nota.numero} importada: ${r.contas} conta(s) a pagar, ${r.estoque} item(ns) no estoque${r.vinculos ? `, ${r.vinculos} vínculo(s) lembrado(s)` : ""}.`);
      await Promise.all(["entrada-notas", "contas-pagar", "saldo-pagar", "pecas", "estoque"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao importar"); } finally { setGravando(false); }
  };

  // duplicatas só viram parcelas se somam o total E todas têm vencimento (dVenc é opcional no XML)
  const dupsOk = !!nota && nota.duplicatas.length > 0 && nota.duplicatas.every((d) => !!d.vencimento)
    && Math.abs(nota.duplicatas.reduce((s, d) => s + d.valor, 0) - nota.totais.vNF) <= 0.05;
  const bloqueada = !nota || temErro(nota) || !!jaImportada || (!dupsOk && !vencimento) || !filial;
  const ligados = ligacoes.filter((l) => l.peca_id).length;

  return (
    <Dialog open onOpenChange={(o) => !o && !gravando && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto" data-testid="importar-xml">
        <DialogHeader>
          <DialogTitle>Importar NF-e pelo XML</DialogTitle>
          <DialogDescription>Envie o arquivo .xml que o fornecedor manda junto com a nota. O sistema confere a nota, cadastra o fornecedor, gera as contas a pagar e dá entrada no estoque.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
            <FileUp className="mr-1 size-4" /> {arquivo || "Escolher arquivo .xml"}
            <input type="file" accept=".xml,text/xml,application/xml" className="hidden" data-testid="xml-arquivo" onChange={(e) => { const f = e.target.files?.[0]; if (f) void ler(f); e.target.value = ""; }} />
          </label>
          {lendo && <Loader2 className="size-4 animate-spin" />}
          <span className="text-xs text-muted-foreground">ou</span>
          <Input className="h-8 w-[22rem] font-mono text-xs" placeholder="chave de acesso (44 dígitos)" value={chaveBusca} data-testid="xml-chave"
            onChange={(e) => setChaveBusca(e.target.value.replace(/\D/g, "").slice(0, 44))} />
          <Button size="sm" variant="outline" className="h-8" data-testid="xml-buscar-chave" disabled={chaveBusca.length !== 44}
            onClick={() => {
              if (!chaveValida(chaveBusca)) { toast.error("Chave inválida: o dígito verificador não confere. Confira os 44 números."); return; }
              if (!fiscal.data?.cert_valido_ate) { toast.warning("Chave válida. Para baixar o XML direto da SEFAZ é preciso o certificado digital (Configurações → Fiscal). Por enquanto, peça o XML ao fornecedor e use o botão acima.", { duration: 9000 }); return; }
              toast.info("Certificado configurado. O download pela SEFAZ será ligado na próxima etapa; por enquanto, importe o arquivo XML.", { duration: 9000 });
            }}>Buscar na SEFAZ</Button>
          <a href="/exemplos/nfe-exemplo-teste.xml" download className="inline-flex items-center text-xs text-primary underline"><Download className="mr-1 size-3" /> XML de exemplo (teste, sem valor fiscal)</a>
        </div>

        {nota && (
          <div className="space-y-3 text-sm">
            <div className="grid gap-2 rounded-md border p-3 sm:grid-cols-2" data-testid="xml-cabecalho">
              <p><b>{nota.emitente.razao_social}</b><br /><span className="text-xs text-muted-foreground">CNPJ {nota.emitente.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")} · {nota.emitente.municipio}/{nota.emitente.uf}</span></p>
              <p>NF {nota.numero} série {nota.serie} · emissão {dataBR(nota.emissao)}<br /><span className="break-all text-xs text-muted-foreground">Chave {nota.chave}</span></p>
              <p className="text-xs text-muted-foreground sm:col-span-2">Produtos {moeda(nota.totais.vProd)} · frete {moeda(nota.totais.vFrete)} · IPI {moeda(nota.totais.vIPI)} · ST {moeda(nota.totais.vST)} · desconto {moeda(nota.totais.vDesc)} · <b className="text-foreground">total {moeda(nota.totais.vNF)}</b> · ICMS destacado {moeda(nota.totais.vICMS)}</p>
            </div>
            <ul className="space-y-1" data-testid="xml-checagens">
              {jaImportada && <li className="flex items-start gap-2 text-danger"><XCircle className="mt-0.5 size-4 shrink-0" />{jaImportada}</li>}
              {nota.checagens.map((c, i) => (
                <li key={i} className={`flex items-start gap-2 ${c.gravidade === "erro" ? "text-danger" : c.gravidade === "aviso" ? "text-warning-soft" : "text-success"}`}>
                  {c.gravidade === "erro" ? <XCircle className="mt-0.5 size-4 shrink-0" /> : c.gravidade === "aviso" ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}{c.texto}
                </li>
              ))}
            </ul>

            <div className="rounded-md border">
              <p className="border-b px-3 py-2 text-xs text-muted-foreground"><Link2 className="mr-1 inline size-3" />{ligados} de {nota.itens.length} item(ns) ligados a peças do estoque (dão entrada no saldo). Os outros entram só na nota.</p>
              <div className="divide-y">
                {nota.itens.map((it, i) => {
                  const l = ligacoes[i];
                  return (
                    <div key={it.n} className="grid gap-2 px-3 py-2 sm:grid-cols-[1fr_auto]" data-testid="xml-item">
                      <div>
                        <p>{it.descricao}</p>
                        <p className="text-xs text-muted-foreground">cód. {it.codigo}{it.ean ? ` · EAN ${it.ean}` : ""} · NCM {it.ncm} · {it.quantidade.toLocaleString("pt-BR")} {it.unidade} × {moeda(it.valor_unitario)} = {moeda(it.valor_total)}</p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
                        {l?.peca_id ? (
                          <span className="rounded-full border border-success-solid/40 px-2 py-0.5" data-testid="xml-ligado">→ {l.nome}{l.origem ? ` (${l.origem})` : ""}</span>
                        ) : <span className="text-warning-soft">sem peça (não entra no estoque)</span>}
                        <Popover>
                          <PopoverTrigger asChild><Button size="sm" variant="outline" className="h-7 text-xs" data-testid="xml-trocar">{l?.peca_id ? "Trocar" : "Ligar a uma peça"}</Button></PopoverTrigger>
                          <PopoverContent className="w-[min(92vw,26rem)] p-0" align="end">
                            <PecaSeletor onSelecionar={(pc) => setLigacoes((ls) => ls.map((x, j) => (j === i ? { peca_id: pc.id, nome: pc.nome, origem: "escolhido agora", lembrar: true } : x)))}
                              onAvulsa={() => setLigacoes((ls) => ls.map((x, j) => (j === i ? { peca_id: null, nome: null, origem: null, lembrar: false } : x)))} />
                          </PopoverContent>
                        </Popover>
                        {l?.peca_id && <label className="flex items-center gap-1"><Checkbox checked={l.lembrar} onCheckedChange={(v) => setLigacoes((ls) => ls.map((x, j) => (j === i ? { ...x, lembrar: v === true } : x)))} /> lembrar</label>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {dupsOk ? (
              <p className="text-xs text-muted-foreground" data-testid="xml-duplicatas">Contas a pagar: {nota.duplicatas.map((d) => `${d.numero} vence ${dataBR(d.vencimento)} ${moeda(d.valor)}`).join(" · ")}</p>
            ) : (
              <label className="flex items-center gap-2 text-sm">Vencimento da conta a pagar: <Input type="date" className="h-8 w-44" value={vencimento} onChange={(e) => setVencimento(e.target.value)} /></label>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={gravando}>Cancelar</Button>
          <Button onClick={() => void importar()} disabled={bloqueada || gravando} data-testid="xml-importar">{gravando && <Loader2 className="mr-1 size-4 animate-spin" />} {nota && temErro(nota) ? "Nota com erro" : "Importar nota"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
