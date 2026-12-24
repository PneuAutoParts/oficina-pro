// F5 — título a receber avulso (sem OS): cliente, descrição, valor e parcelas (receber_criar_titulo, migration 069).
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { configPadrao, ParcelasEditor, type ConfigParcelas, type Parcela } from "@/components/financeiro/ParcelasEditor";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { searchMulti } from "@/lib/search";
import { supabase } from "@/lib/supabase";

export function NovoTituloReceber({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [busca, setBusca] = useState("");
  const [cliente, setCliente] = useState<{ id: string; nome: string } | null>(null);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState(0);
  const [config, setConfig] = useState<ConfigParcelas>(configPadrao());
  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  const [salvando, setSalvando] = useState(false);

  const clientes = useQuery({
    queryKey: ["clientes", "titulo-avulso", busca],
    enabled: busca.trim().length >= 2 && !cliente,
    queryFn: async () => {
      const { data, error } = await supabase.from("clientes").select("id,nome,cpf_cnpj").or(searchMulti(["nome", "cpf_cnpj", "telefone"], busca)).order("nome").limit(8);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const soma = Math.round(parcelas.reduce((s, p) => s + p.valor, 0) * 100) / 100;
  const ok = !!cliente && descricao.trim().length > 0 && valor > 0 && Math.abs(soma - valor) < 0.01;

  const salvar = async () => {
    setSalvando(true);
    try {
      const { data, error } = await supabase.rpc("receber_criar_titulo", {
        p_cliente: cliente!.id, p_descricao: descricao.trim(),
        p_parcelas: parcelas.map((p) => ({ vencimento: p.vencimento, valor: p.valor, forma: p.forma, recebido: p.recebido })) as never,
      });
      if (error) throw new Error(error.message);
      const r = data as { titulos: number; recebidos: number } | null;
      toast.success(`${r?.titulos ?? 0} título(s) criado(s)${r?.recebidos ? `, ${r.recebidos} já recebido(s)` : ""}.`);
      await Promise.all(["contas-receber", "saldo-receber", "movimentacoes-caixa", "saldo-caixa"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao criar"); } finally { setSalvando(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !salvando && onClose()}>
      <DialogContent className="max-w-2xl" data-testid="novo-titulo">
        <DialogHeader><DialogTitle>Novo título a receber</DialogTitle>
          <DialogDescription>Para recebimentos sem OS (venda de balcão, acordo, etc.). Títulos de OS são gerados ao faturar a OS.</DialogDescription></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative space-y-1">
            <Label>Cliente *</Label>
            {cliente ? (
              <div className="flex h-9 items-center justify-between rounded-md border px-2 text-sm" data-testid="nt-cliente">{cliente.nome}
                <button type="button" className="text-xs text-primary underline" onClick={() => { setCliente(null); setBusca(""); }}>trocar</button></div>
            ) : (
              <>
                <Input placeholder="Nome, CPF/CNPJ ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} data-testid="nt-busca" />
                {busca.trim().length >= 2 && (
                  <div className="absolute z-10 mt-1 w-full rounded-md border bg-popover shadow">
                    {(clientes.data ?? []).map((c) => (
                      <button key={c.id} type="button" className="block w-full px-2 py-1.5 text-left text-sm hover:bg-muted" onClick={() => setCliente({ id: c.id, nome: c.nome })} data-testid="nt-opcao">
                        {c.nome} <span className="text-xs text-muted-foreground">{c.cpf_cnpj ?? ""}</span>
                      </button>
                    ))}
                    {clientes.isSuccess && !clientes.data?.length && <p className="px-2 py-1.5 text-xs text-muted-foreground">Nenhum cliente.</p>}
                  </div>
                )}
              </>
            )}
          </div>
          <div className="space-y-1"><Label>Valor total *</Label><Input type="number" min={0.01} step="0.01" value={valor || ""} onChange={(e) => setValor(Number(e.target.value) || 0)} data-testid="nt-valor" /></div>
          <div className="space-y-1 sm:col-span-2"><Label>Descrição *</Label><Input maxLength={150} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: venda de peças no balcão" data-testid="nt-descricao" /></div>
        </div>
        {valor > 0 && <ParcelasEditor total={valor} config={config} onConfig={setConfig} parcelas={parcelas} onParcelas={setParcelas} />}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={salvando}>Cancelar</Button>
          <Button onClick={() => void salvar()} disabled={!ok || salvando} data-testid="nt-salvar">{salvando && <Loader2 className="mr-1 size-4 animate-spin" />} Criar título</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
