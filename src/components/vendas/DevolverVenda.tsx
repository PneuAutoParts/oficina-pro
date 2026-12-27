// PDV-003 — devolução parcial da venda balcão (venda_balcao_devolver, migration 113).
// A pessoa escolhe quanto de cada item volta. O valor devolvido já desconta a parte do desconto da venda.
// Primeiro abate o que está em aberto (parcelas); o resto sai do caixa na forma escolhida. Só a gestão.
import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";
import { supabase } from "@/lib/supabase";

interface ItemVenda { id: string; nome_peca: string; quantidade: number; valor_unitario: number; peca_id: string | null; avulso: boolean | null }
const r2 = (v: number) => Math.round(v * 100) / 100;
const FORMAS: Array<[string, string]> = [["", "Mesma forma do pagamento"], ["dinheiro", "Dinheiro"], ["pix", "PIX"], ["debito", "Estorno no cartão de débito"], ["credito", "Estorno no cartão de crédito"], ["transferencia", "Transferência"]];

export function DevolverVenda({ venda, onFechar, onDevolvida }: {
  venda: { id: string; numero: string } | null; onFechar: () => void; onDevolvida: () => void;
}) {
  const [itens, setItens] = useState<ItemVenda[]>([]);
  const [cab, setCab] = useState<{ desconto: number; total_pecas: number } | null>(null);
  const [qtd, setQtd] = useState<Record<string, string>>({});
  const [motivo, setMotivo] = useState("");
  const [devolverEstoque, setDevolverEstoque] = useState(true);
  const [forma, setForma] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!venda) return;
    setQtd({}); setMotivo(""); setDevolverEstoque(true); setForma(""); setCarregando(true);
    void (async () => {
      const [{ data: its }, { data: os }] = await Promise.all([
        supabase.from("os_pecas").select("id,nome_peca,quantidade,valor_unitario,peca_id,avulso").eq("os_id", venda.id).order("created_at"),
        supabase.from("ordens_servico").select("desconto,total_pecas").eq("id", venda.id).maybeSingle(),
      ]);
      setItens((its ?? []) as unknown as ItemVenda[]);
      const o = os as { desconto: number | null; total_pecas: number | null } | null;
      setCab({ desconto: Number(o?.desconto ?? 0), total_pecas: Number(o?.total_pecas ?? 0) });
      setCarregando(false);
    })();
  }, [venda]);

  const escolhidos = useMemo(() => itens.map((i) => ({ i, q: Math.min(Math.max(Number((qtd[i.id] ?? "").replace(",", ".")) || 0, 0), Number(i.quantidade)) })).filter((x) => x.q > 0), [itens, qtd]);
  const bruto = r2(escolhidos.reduce((s, x) => s + r2(x.q * Number(x.i.valor_unitario)), 0));
  const desc = cab && cab.total_pecas > 0 ? r2((cab.desconto * bruto) / cab.total_pecas) : 0;
  const valor = r2(bruto - desc);
  const tudo = itens.length > 0 && itens.every((i) => escolhidos.find((x) => x.i.id === i.id)?.q === Number(i.quantidade));

  const devolver = async () => {
    if (!venda) return;
    setSalvando(true);
    const { data, error } = await (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)("venda_balcao_devolver", {
      p_os: venda.id, p_itens: escolhidos.map((x) => ({ os_peca_id: x.i.id, quantidade: x.q })), p_motivo: motivo.trim(), p_devolver_estoque: devolverEstoque, p_forma: forma || null,
    });
    setSalvando(false);
    if (error) { toast.error(error.message); return; }
    const r = data as { valor: number; abatido_titulos: number; estornado_caixa: number; estorno_cartao?: number; custo_perda?: number; aviso: string | null };
    toast.success(`Devolução de ${formatCurrency(r.valor)} feita.${r.abatido_titulos > 0 ? ` ${formatCurrency(r.abatido_titulos)} abatidos das parcelas em aberto.` : ""}${r.estornado_caixa > 0 ? ` Devolver ${formatCurrency(r.estornado_caixa)} ao cliente (lançado no caixa).` : ""}`);
    if (r.estorno_cartao && r.estorno_cartao > 0) toast.warning(`Faça o estorno de ${formatCurrency(r.estorno_cartao)} na maquininha do cartão.`, { duration: 15000 });
    if (r.custo_perda && r.custo_perda > 0) toast.info(`As peças não voltaram ao estoque: ${formatCurrency(r.custo_perda)} de custo ficaram como perda no DRE.`, { duration: 10000 });
    if (r.aviso) toast.info(r.aviso, { duration: 10000 });
    onDevolvida();
  };

  return (
    <Dialog open={!!venda} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto" data-testid="devolver-venda">
        <DialogHeader>
          <DialogTitle>Devolução da venda {venda?.numero}</DialogTitle>
          <DialogDescription>Informe quanto de cada item volta. O valor já desconta a parte do desconto da venda. Para devolver tudo, use Cancelar venda.</DialogDescription>
        </DialogHeader>
        {carregando ? <Loader2 className="size-5 animate-spin" /> : (
          <div className="space-y-3 text-sm">
            <ul className="divide-y rounded-md border" data-testid="dv-itens">
              {itens.map((i) => (
                <li key={i.id} className="flex items-center gap-2 px-3 py-2">
                  <div className="min-w-0 flex-1"><p className="truncate font-medium">{i.nome_peca}</p>
                    <p className="text-xs text-muted-foreground">vendido {Number(i.quantidade).toLocaleString("pt-BR")} × {formatCurrency(Number(i.valor_unitario))}{i.avulso || !i.peca_id ? " · avulso" : ""}</p></div>
                  <Label htmlFor={`dv-${i.id}`} className="sr-only">Devolver de {i.nome_peca}</Label>
                  <Input id={`dv-${i.id}`} inputMode="decimal" className="h-9 w-20 text-center" placeholder="0" value={qtd[i.id] ?? ""}
                    onChange={(e) => setQtd((x) => ({ ...x, [i.id]: e.target.value.replace(/[^\d.,]/g, "") }))} />
                  <Button size="sm" variant="ghost" className="h-9" onClick={() => setQtd((x) => ({ ...x, [i.id]: String(i.quantidade) }))}>Tudo</Button>
                </li>
              ))}
            </ul>
            <div className="flex justify-between font-semibold" data-testid="dv-valor"><span>Valor da devolução</span><span>{formatCurrency(valor)}</span></div>
            {desc > 0 && <p className="text-xs text-muted-foreground">Itens {formatCurrency(bruto)} menos {formatCurrency(desc)} da parte do desconto.</p>}
            {tudo && <p className="text-xs text-warning">Isso é a venda inteira: use Cancelar venda.</p>}
            <div className="space-y-1"><Label htmlFor="dv-forma">Como devolver o dinheiro</Label>
              <select id="dv-forma" className="h-9 w-full rounded-md border border-input bg-background px-2" value={forma} onChange={(e) => setForma(e.target.value)}>
                {FORMAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
              <p className="text-[11px] text-muted-foreground">Se o cliente ainda deve parcelas (boleto, crediário), o valor abate delas primeiro; o que sobrar sai do caixa. Parcelas no cartão só são abatidas quando a devolução é estorno no cartão.</p></div>
            <div className="space-y-1"><Label htmlFor="dv-motivo">Motivo</Label>
              <Textarea id="dv-motivo" rows={2} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: peça não serviu no carro" /></div>
            <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={devolverEstoque} onChange={(e) => setDevolverEstoque(e.target.checked)} data-testid="dv-estoque" /> Devolver as peças ao estoque</label>
            {!devolverEstoque && <p className="text-xs text-warning">As peças não voltam ao estoque: o custo delas fica como perda no DRE (ex.: peça com defeito que vai para a garantia).</p>}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Fechar</Button>
          <Button disabled={escolhidos.length === 0 || tudo || motivo.trim().length < 5 || salvando} onClick={() => void devolver()} data-testid="dv-confirmar">
            {salvando && <Loader2 className="mr-1 size-4 animate-spin" />} Fazer devolução
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
