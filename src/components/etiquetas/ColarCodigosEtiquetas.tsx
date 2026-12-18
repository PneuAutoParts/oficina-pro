// FEAT-IMP-002 — cola uma lista de códigos (coluna do Excel, ; , espaço, TAB ou quebra de linha).
import { useState } from "react";
import { Copy, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CAMPO_LABEL, resolverCodigos, type ResultadoCodigos } from "@/hooks/useEtiquetas";
import { separarCodigos, type PecaEtiqueta } from "@/lib/etiquetas";

export function ColarCodigosEtiquetas({ onAdicionar }: { onAdicionar: (ps: PecaEtiqueta[]) => void }) {
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [res, setRes] = useState<ResultadoCodigos | null>(null);
  const codigos = separarCodigos(texto);

  const processar = async () => {
    setCarregando(true);
    try {
      const r = await resolverCodigos(codigos);
      setRes(r);
      if (r.encontrados.length) onAdicionar(r.encontrados.map((e) => e.peca));
      toast.success(`${r.encontrados.length} encontrado(s) e adicionado(s); ${r.naoEncontrados.length} não encontrado(s); ${r.ambiguos.length} ambíguo(s).`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao buscar códigos."); }
    finally { setCarregando(false); }
  };

  return (
    <div className="space-y-3">
      <Textarea rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Lista de códigos"
        placeholder={"Cole ou digite os códigos: 50967;48500;50194\nTambém aceita vírgula, espaço, TAB ou um por linha (coluna do Excel)."} className="font-mono text-sm" />
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => void processar()} disabled={!codigos.length || carregando}>
          {carregando ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Plus className="mr-2 size-4" />} Adicionar à seleção
        </Button>
        <span className="text-xs text-muted-foreground" data-testid="qtd-codigos">{codigos.length} código(s) na lista</span>
      </div>
      <p className="text-xs text-muted-foreground">
        Procura pelo código da peça; se não achar, pelo cód. importação, referência do fabricante e similaridade.
        Maiúsculas, acentos e - . / são ignorados na comparação (zeros à esquerda contam).
      </p>

      {res && (
        <div className="space-y-3 rounded-lg border border-border p-3 text-sm" data-testid="resultado-codigos">
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-emerald-500/20 text-emerald-300" data-testid="r-encontrados">{res.encontrados.length} encontrados</Badge>
            <Badge className="bg-red-500/20 text-red-300" data-testid="r-nao">{res.naoEncontrados.length} não encontrados</Badge>
            <Badge className="bg-amber-500/20 text-amber-300" data-testid="r-ambiguos">{res.ambiguos.length} ambíguos</Badge>
          </div>
          {res.encontrados.some((e) => e.campo !== "codigo") && (
            <ul className="text-xs text-muted-foreground">
              {res.encontrados.filter((e) => e.campo !== "codigo").map((e) => (
                <li key={e.entrada}><span className="font-mono">{e.entrada}</span> → peça {e.peca.codigo} (casou pelo {CAMPO_LABEL[e.campo] ?? e.campo})</li>
              ))}
            </ul>
          )}
          {res.ambiguos.map((a) => (
            <div key={a.entrada} className="rounded border border-amber-500/30 p-2">
              <p className="text-xs"><span className="font-mono">{a.entrada}</span> casou com {a.opcoes.length} peças pelo {CAMPO_LABEL[a.campo] ?? a.campo}. Escolha:</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {a.opcoes.map((p) => (
                  <Button key={p.id} size="sm" variant="outline" onClick={() => { onAdicionar([p]); toast.success(`${p.codigo} adicionada.`); }}>
                    {p.codigo} · {p.nome.slice(0, 40)}
                  </Button>
                ))}
              </div>
            </div>
          ))}
          {res.naoEncontrados.length > 0 && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <p className="text-xs font-medium">Não encontrados</p>
                <Button size="sm" variant="ghost" onClick={() => { void navigator.clipboard?.writeText(res.naoEncontrados.join("\n")); toast.success("Lista copiada."); }}>
                  <Copy className="mr-1 size-3" /> Copiar
                </Button>
              </div>
              <Textarea readOnly rows={Math.min(6, res.naoEncontrados.length)} value={res.naoEncontrados.join("\n")} className="font-mono text-xs" data-testid="lista-nao-encontrados" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
