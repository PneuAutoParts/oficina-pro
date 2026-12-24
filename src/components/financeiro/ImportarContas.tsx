// F7 — importar contas a pagar / a receber de uma planilha CSV: modelo para baixar, prévia com validação linha a linha,
// e só as linhas válidas são gravadas. Receber: o cliente é achado pelo CPF/CNPJ ou pelo nome exato.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CATEGORIAS_PAGAR } from "@/hooks/useFinanceiro";
import { proximoNumero } from "@/hooks/useOrcamentos";
import { baixarCSV, lerCSV, lerData, lerNumero, normalizarCabecalho } from "@/lib/csv";
import { fetchAll } from "@/lib/fetchAll";
import { supabase } from "@/lib/supabase";

type Tipo = "pagar" | "receber";
interface Linha { n: number; ok: boolean; erros: string[]; dados: Record<string, string | number | null> }
const FORMAS = ["dinheiro", "pix", "debito", "credito", "boleto", "transferencia", "cheque"];
const CATS = CATEGORIAS_PAGAR.map((c) => c.value as string);
const pegar = (l: Record<string, string>, ...nomes: string[]) => { for (const n of nomes) { const v = l[normalizarCabecalho(n)]; if (v !== undefined && v !== "") return v; } return ""; };
const soDig = (s: string) => s.replace(/\D/g, "");

export function ImportarContas({ tipo, onClose }: { tipo: Tipo; onClose: () => void }) {
  const qc = useQueryClient();
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [arquivo, setArquivo] = useState("");
  const [lendo, setLendo] = useState(false);
  const [gravando, setGravando] = useState(false);

  const modelo = () => {
    if (tipo === "pagar") baixarCSV("modelo-contas-a-pagar", [
      { titulo: "Descrição", valor: (r: string[]) => r[0] }, { titulo: "Categoria", valor: (r) => r[1] }, { titulo: "Favorecido", valor: (r) => r[2] },
      { titulo: "Valor", valor: (r) => r[3] }, { titulo: "Vencimento", valor: (r) => r[4] }, { titulo: "Observação", valor: (r) => r[5] },
    ], [["Aluguel janeiro", "aluguel", "Imobiliária X", "3500,00", "10/01/2027", ""], ["Energia", "energia", "Companhia de energia", "850,50", "15/01/2027", ""]]);
    else baixarCSV("modelo-contas-a-receber", [
      { titulo: "Cliente (nome ou CPF/CNPJ)", valor: (r: string[]) => r[0] }, { titulo: "Descrição", valor: (r) => r[1] }, { titulo: "Valor", valor: (r) => r[2] },
      { titulo: "Vencimento", valor: (r) => r[3] }, { titulo: "Forma", valor: (r) => r[4] },
    ], [["123.456.789-00", "Acordo parcela 1", "500,00", "10/01/2027", "boleto"]]);
  };

  const ler = async (file: File) => {
    setLendo(true); setArquivo(file.name);
    try {
      const txt = await file.text();
      const { linhas: brutas } = lerCSV(txt);
      if (!brutas.length) { toast.error("Planilha vazia ou sem cabeçalho."); setLinhas([]); return; }
      if (brutas.length > 1000) { toast.error("No máximo 1.000 linhas por vez."); return; }
      let clientes: Array<{ id: string; nome: string; cpf_cnpj: string | null }> = [];
      if (tipo === "receber") clientes = await fetchAll((de, ate) => supabase.from("clientes").select("id,nome,cpf_cnpj").order("id").range(de, ate) as never);
      const porDoc = new Map(clientes.filter((c) => c.cpf_cnpj).map((c) => [soDig(c.cpf_cnpj!), c]));
      const porNome = new Map<string, typeof clientes>();
      for (const c of clientes) { const k = normalizarCabecalho(c.nome); porNome.set(k, [...(porNome.get(k) ?? []), c]); }
      setLinhas(brutas.map((l, i) => {
        const erros: string[] = [];
        const valor = lerNumero(pegar(l, "valor"));
        const venc = lerData(pegar(l, "vencimento", "data de vencimento"));
        const desc = pegar(l, "descricao", "descrição");
        if (!desc) erros.push("sem descrição");
        if (valor == null || valor <= 0) erros.push("valor inválido");
        if (!venc) erros.push("vencimento inválido (use dd/mm/aaaa)");
        if (tipo === "pagar") {
          const cat = normalizarCabecalho(pegar(l, "categoria") || "outros");
          const favorecido = pegar(l, "favorecido", "fornecedor");
          if (!CATS.includes(cat)) erros.push(`categoria "${cat}" não existe`);
          if (!favorecido) erros.push("sem favorecido");
          return { n: i + 2, ok: !erros.length, erros, dados: { descricao: desc, categoria: cat, favorecido, valor, vencimento: venc, observacoes: pegar(l, "observacao", "observação") || null } };
        }
        const ref = pegar(l, "cliente (nome ou cpf/cnpj)", "cliente", "cpf/cnpj", "cpf", "cnpj");
        const forma = normalizarCabecalho(pegar(l, "forma", "forma de pagamento") || "pix");
        let cli: { id: string; nome: string } | undefined;
        if (soDig(ref).length >= 11) cli = porDoc.get(soDig(ref));
        if (!cli && ref) { const achados = porNome.get(normalizarCabecalho(ref)) ?? []; if (achados.length === 1) cli = achados[0]; else if (achados.length > 1) erros.push("nome com mais de um cliente: use o CPF/CNPJ"); }
        if (!cli && !erros.some((e) => e.startsWith("nome"))) erros.push(ref ? `cliente "${ref}" não encontrado` : "sem cliente");
        if (!FORMAS.includes(forma)) erros.push(`forma "${forma}" inválida`);
        return { n: i + 2, ok: !erros.length, erros, dados: { cliente_id: cli?.id ?? null, cliente: cli?.nome ?? ref, descricao: desc, valor, vencimento: venc, forma } };
      }));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível ler o arquivo"); } finally { setLendo(false); }
  };

  const validas = linhas.filter((l) => l.ok);
  const gravar = async () => {
    setGravando(true); let ok = 0; const falhas: string[] = [];
    for (const l of validas) {
      try {
        if (tipo === "pagar") {
          const { error } = await supabase.from("contas_pagar").insert({
            numero_documento: await proximoNumero("contas_pagar"), descricao: l.dados["descricao"], categoria: l.dados["categoria"], favorecido: l.dados["favorecido"],
            valor_original: l.dados["valor"], valor_pago: 0, valor_desconto: 0, valor_juros: 0, valor_multa: 0, data_vencimento: l.dados["vencimento"],
            status: "pendente", recorrente: false, observacoes: l.dados["observacoes"],
          } as never);
          if (error) throw new Error(error.message);
        } else {
          const { error } = await supabase.rpc("receber_criar_titulo", {
            p_cliente: l.dados["cliente_id"] as string, p_descricao: l.dados["descricao"] as string,
            p_parcelas: [{ vencimento: l.dados["vencimento"], valor: l.dados["valor"], forma: l.dados["forma"], recebido: false }] as never,
          });
          if (error) throw new Error(error.message);
        }
        ok++;
      } catch (e) { falhas.push(`linha ${l.n}: ${e instanceof Error ? e.message : "erro"}`); }
    }
    setGravando(false);
    await Promise.all([tipo === "pagar" ? "contas-pagar" : "contas-receber", tipo === "pagar" ? "saldo-pagar" : "saldo-receber"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
    if (falhas.length) toast.warning(`${ok} importada(s); ${falhas.length} com erro: ${falhas.slice(0, 3).join(" · ")}`, { duration: 10000 });
    else toast.success(`${ok} conta(s) importada(s).`);
    if (ok) onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !gravando && onClose()}>
      <DialogContent className="max-w-3xl" data-testid="importar-contas">
        <DialogHeader>
          <DialogTitle>Importar contas a {tipo === "pagar" ? "pagar" : "receber"} (planilha CSV)</DialogTitle>
          <DialogDescription>Baixe o modelo, preencha no Excel ou Google Planilhas, salve como CSV e envie. Datas em dd/mm/aaaa e valores com vírgula.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={modelo} data-testid="imp-modelo"><Download className="mr-1 size-4" /> Baixar modelo</Button>
          <label className="inline-flex cursor-pointer items-center rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
            <Upload className="mr-1 size-4" /> {arquivo || "Escolher arquivo .csv"}
            <input type="file" accept=".csv,text/csv" className="hidden" data-testid="imp-arquivo" onChange={(e) => { const f = e.target.files?.[0]; if (f) void ler(f); e.target.value = ""; }} />
          </label>
          {lendo && <Loader2 className="size-4 animate-spin self-center" />}
          {tipo === "pagar" && <span className="self-center text-xs text-muted-foreground">Categorias: {CATS.join(", ")}</span>}
        </div>
        {linhas.length > 0 && (
          <>
            <p className="text-sm" data-testid="imp-resumo"><b className="text-emerald-400">{validas.length} válida(s)</b>{linhas.length - validas.length > 0 && <> · <b className="text-red-400">{linhas.length - validas.length} com erro</b> (não serão importadas)</>}</p>
            <div className="max-h-72 overflow-auto rounded-md border text-xs">
              <table className="w-full">
                <thead className="sticky top-0 bg-muted"><tr><th className="px-2 py-1 text-left">Linha</th><th className="px-2 py-1 text-left">{tipo === "pagar" ? "Favorecido" : "Cliente"}</th><th className="px-2 py-1 text-left">Descrição</th><th className="px-2 py-1 text-right">Valor</th><th className="px-2 py-1 text-left">Vencimento</th><th className="px-2 py-1 text-left">Situação</th></tr></thead>
                <tbody className="divide-y">
                  {linhas.map((l) => (
                    <tr key={l.n} className={l.ok ? "" : "bg-red-500/10"} data-testid="imp-linha">
                      <td className="px-2 py-1">{l.n}</td>
                      <td className="px-2 py-1">{String((tipo === "pagar" ? l.dados["favorecido"] : l.dados["cliente"]) ?? "")}</td>
                      <td className="px-2 py-1">{String(l.dados["descricao"] ?? "")}</td>
                      <td className="px-2 py-1 text-right">{l.dados["valor"] != null ? Number(l.dados["valor"]).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : ""}</td>
                      <td className="px-2 py-1">{l.dados["vencimento"] ? new Date(`${l.dados["vencimento"]}T12:00:00`).toLocaleDateString("pt-BR") : ""}</td>
                      <td className="px-2 py-1">{l.ok ? <span className="text-emerald-400">ok</span> : <span className="text-red-400">{l.erros.join("; ")}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={gravando}>Cancelar</Button>
          <Button onClick={() => void gravar()} disabled={!validas.length || gravando} data-testid="imp-gravar">{gravando && <Loader2 className="mr-1 size-4 animate-spin" />} Importar {validas.length || ""}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
