// F5 — parcelas de um recebimento (faturar OS ou título avulso): forma, nº de parcelas, 1º vencimento e intervalo;
// valores divididos igualmente (o centavo que sobra vai para a 1ª) e editáveis; "recebido agora" para pagamento na hora.
import { useEffect, useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const FORMAS = [
  { id: "pix", nome: "PIX" }, { id: "dinheiro", nome: "Dinheiro" }, { id: "debito", nome: "Cartão de débito" }, { id: "credito", nome: "Cartão de crédito" },
  { id: "boleto", nome: "Boleto" }, { id: "transferencia", nome: "Transferência" }, { id: "cheque", nome: "Cheque" },
] as const;
export type Forma = (typeof FORMAS)[number]["id"];
export interface Parcela { vencimento: string; valor: number; forma: Forma; recebido: boolean }
export interface ConfigParcelas { forma: Forma; qtd: number; primeiro: string; intervalo: number }

const hoje = () => new Date().toLocaleDateString("sv-SE");
const somaDias = (iso: string, d: number) => { const x = new Date(`${iso}T12:00:00`); x.setDate(x.getDate() + d); return x.toLocaleDateString("sv-SE"); };
const somaMeses = (iso: string, m: number) => { const x = new Date(`${iso}T12:00:00`); const dia = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + m); x.setDate(Math.min(dia, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x.toLocaleDateString("sv-SE"); };
const aVista = (f: Forma) => f === "pix" || f === "dinheiro" || f === "debito";

export const configPadrao = (): ConfigParcelas => ({ forma: "pix", qtd: 1, primeiro: hoje(), intervalo: 30 });

/** monta as parcelas a partir da configuração */
export function gerarParcelas(total: number, c: ConfigParcelas): Parcela[] {
  const n = Math.max(1, Math.min(24, Math.floor(c.qtd) || 1));
  const cent = Math.round(total * 100);
  const base = Math.floor(cent / n);
  return Array.from({ length: n }, (_, i) => ({
    vencimento: c.intervalo === 30 ? somaMeses(c.primeiro, i) : somaDias(c.primeiro, i * c.intervalo),
    valor: (base + (i === 0 ? cent - base * n : 0)) / 100,
    forma: c.forma,
    recebido: i === 0 && aVista(c.forma) && c.primeiro <= hoje(),
  }));
}

export function ParcelasEditor({ total, config, onConfig, parcelas, onParcelas, permitirRecebido = true, compacto = false }: {
  total: number; config: ConfigParcelas; onConfig: (c: ConfigParcelas) => void; parcelas: Parcela[]; onParcelas: (p: Parcela[]) => void; permitirRecebido?: boolean;
  /** coluna estreita (PDV): campos em 2 colunas e cada parcela em duas linhas */
  compacto?: boolean;
}) {
  const uid = useId();
  // regenera quando muda a configuração ou o total
  useEffect(() => { onParcelas(gerarParcelas(total, config)); }, [total, config.forma, config.qtd, config.primeiro, config.intervalo]); // eslint-disable-line react-hooks/exhaustive-deps
  const soma = Math.round(parcelas.reduce((s, p) => s + p.valor, 0) * 100) / 100;
  const dif = Math.round((total - soma) * 100) / 100;
  const mudar = (i: number, patch: Partial<Parcela>) => onParcelas(parcelas.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  return (
    <div className="space-y-3 text-sm" data-testid="parcelas-editor">
      <div className={`grid gap-2 ${compacto ? "grid-cols-2" : "sm:grid-cols-4"}`}>
        <div className="space-y-1"><Label className="text-xs" htmlFor={`${uid}-forma`}>Forma</Label>
          <select id={`${uid}-forma`} className="h-9 w-full rounded-md border bg-background px-2" value={config.forma} onChange={(e) => onConfig({ ...config, forma: e.target.value as Forma })} data-testid="parc-forma">
            {FORMAS.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select></div>
        <div className="space-y-1"><Label className="text-xs" htmlFor={`${uid}-qtd`}>Parcelas</Label>
          <Input id={`${uid}-qtd`} type="number" min={1} max={24} value={config.qtd} onChange={(e) => onConfig({ ...config, qtd: Math.max(1, Math.min(24, Number(e.target.value) || 1)) })} data-testid="parc-qtd" /></div>
        <div className="space-y-1"><Label className="text-xs" htmlFor={`${uid}-prim`}>1º vencimento</Label>
          <Input id={`${uid}-prim`} type="date" value={config.primeiro} onChange={(e) => e.target.value && onConfig({ ...config, primeiro: e.target.value })} data-testid="parc-primeiro" /></div>
        <div className="space-y-1"><Label className="text-xs" htmlFor={`${uid}-int`}>Intervalo</Label>
          <select id={`${uid}-int`} className="h-9 w-full rounded-md border bg-background px-2" value={config.intervalo} onChange={(e) => onConfig({ ...config, intervalo: Number(e.target.value) })}>
            <option value={30}>Mensal</option><option value={15}>15 dias</option><option value={7}>Semanal</option><option value={28}>28 dias</option>
          </select></div>
      </div>
      <div className="divide-y rounded-md border">
        {parcelas.map((p, i) => (
          <div key={i} className={`grid items-center gap-2 px-2 py-1.5 ${compacto ? "grid-cols-[28px_1fr_1fr]" : "sm:grid-cols-[40px_1fr_1fr_1fr_auto]"}`} data-testid="parc-linha">
            <span className="text-xs text-muted-foreground">{i + 1}/{parcelas.length}</span>
            <Input aria-label={`Vencimento da parcela ${i + 1}`} type="date" className="h-8" value={p.vencimento} onChange={(e) => e.target.value && mudar(i, { vencimento: e.target.value })} />
            <Input aria-label={`Valor da parcela ${i + 1}`} type="number" className="h-8" min={0.01} step="0.01" value={p.valor} onChange={(e) => mudar(i, { valor: Number(e.target.value) || 0 })} />
            <select aria-label={`Forma da parcela ${i + 1}`} className={`h-8 rounded-md border bg-background px-1 text-xs ${compacto ? "col-span-2" : ""}`} value={p.forma} onChange={(e) => mudar(i, { forma: e.target.value as Forma })}>
              {FORMAS.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
            {permitirRecebido ? (
              <label className="flex items-center gap-1 text-xs"><Checkbox checked={p.recebido} onCheckedChange={(v) => mudar(i, { recebido: v === true })} data-testid="parc-recebido" /> Recebido agora</label>
            ) : <span />}
          </div>
        ))}
      </div>
      <p className={`text-xs ${Math.abs(dif) > 0.009 ? "font-semibold text-danger" : "text-muted-foreground"}`} data-testid="parc-soma">
        Soma das parcelas: {soma.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
        {Math.abs(dif) > 0.009 && ` · faltam ${dif.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} para o total`}
      </p>
    </div>
  );
}
