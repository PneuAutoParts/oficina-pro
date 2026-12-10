// FEAT-PECA-002 — campos do cadastro de peça (criação e edição usam o mesmo formulário), em seções.
// Grupo = categoria existente (ou valor novo, sem renomear os existentes); Área = derivada do grupo (só leitura);
// Marca com autocomplete; NCM guardado só com dígitos e exibido 0000.00.00; datas de venda/compra só leitura.
import { Link } from "@tanstack/react-router";
import { NumericInput } from "@/components/layout/NumericInput";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { formatarNcm, useAreas, useGrupoArea, useGruposEMarcas } from "@/hooks/useTaxonomiaPecas";
import { podeGerirEstoque } from "@/lib/permissoes";
import type { Peca } from "@/types/database";

type Valores = Partial<Peca>;
const fmtData = (d: string | null | undefined) => (d ? d.split("-").reverse().join("/") : "—");

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
      <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</legend>
      {children}
    </fieldset>
  );
}

export function PecaFormCampos({ valores, set }: { valores: Valores; set: (patch: Valores) => void }) {
  const { role } = useAuth();
  const { grupos, marcas } = useGruposEMarcas();
  const areas = useAreas();
  const grupoArea = useGrupoArea();
  const areaId = valores.categoria ? grupoArea.data?.get(valores.categoria) : undefined;
  const area = areas.data?.find((a) => a.id === areaId);
  const grupoNovo = !!valores.categoria && !grupos.includes(valores.categoria);
  const edicao = Boolean(valores.id);

  return (
    <div className="space-y-4">
      <Secao titulo="Identificação">
        <div className="space-y-1.5">
          <Label>Código *</Label>
          <Input value={valores.codigo ?? ""} onChange={(e) => set({ codigo: e.target.value })} placeholder="Ex: 48706" />
        </div>
        <div className="space-y-1.5">
          <Label>Nome *</Label>
          <Input value={valores.nome ?? ""} onChange={(e) => set({ nome: e.target.value })} placeholder="Nome da peça" />
        </div>
        <div className="space-y-1.5">
          <Label>Grupo</Label>
          <Input list="lista-grupos" value={valores.categoria ?? ""} placeholder="Escolha ou digite um grupo"
            onChange={(e) => set({ categoria: e.target.value || null })} />
          <datalist id="lista-grupos">{grupos.map((g) => <option key={g} value={g} />)}</datalist>
          {grupoNovo && <p className="text-[11px] text-amber-400">Grupo novo — será criado com este nome exato.</p>}
        </div>
        <div className="space-y-1.5">
          <Label>Área</Label>
          <div className="flex h-9 items-center rounded-md border border-input bg-muted/40 px-3 text-sm">
            {area ? area.nome : valores.categoria ? (
              <span className="text-amber-400">
                Sem área{podeGerirEstoque(role) && <> · <Link to="/estoque/grupos-sem-area" className="underline">atribuir</Link></>}
              </span>
            ) : <span className="text-muted-foreground">definida pelo grupo</span>}
          </div>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Marca</Label>
          <Input list="lista-marcas" value={valores.marca ?? ""} placeholder="Escolha ou digite a marca"
            onChange={(e) => set({ marca: e.target.value || null })} />
          <datalist id="lista-marcas">{marcas.map((m) => <option key={m} value={m} />)}</datalist>
        </div>
      </Secao>

      <Secao titulo="Fiscal e códigos">
        <div className="space-y-1.5">
          <Label>NCM</Label>
          <Input inputMode="numeric" placeholder="0000.00.00" value={formatarNcm(valores.ncm)}
            onChange={(e) => set({ ncm: e.target.value.replace(/\D/g, "").slice(0, 8) || null })} />
        </div>
        <div className="space-y-1.5">
          <Label>Código de barras</Label>
          <Input inputMode="numeric" value={valores.codigo_barras ?? ""} onChange={(e) => set({ codigo_barras: e.target.value || null })} />
        </div>
        <div className="space-y-1.5">
          <Label>Ref. fabricante (ref. 1)</Label>
          <Input value={valores.referencia_fabricante ?? ""} onChange={(e) => set({ referencia_fabricante: e.target.value || null })} />
        </div>
        <div className="space-y-1.5">
          <Label>Cód. importação (ref. 2)</Label>
          <Input value={valores.codigo_importacao ?? ""} onChange={(e) => set({ codigo_importacao: e.target.value || null })} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Similaridade (códigos equivalentes)</Label>
          <Textarea rows={2} value={valores.codigo_similaridade ?? ""} onChange={(e) => set({ codigo_similaridade: e.target.value || null })} />
        </div>
      </Secao>

      <Secao titulo="Aplicações">
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Aplicação (veículos/motores)</Label>
          <Textarea rows={3} value={valores.aplicacoes ?? ""} onChange={(e) => set({ aplicacoes: e.target.value || null })} />
          <p className="text-[11px] text-muted-foreground">Nome, aplicação, marca, referências e similaridade entram na busca inteligente.</p>
        </div>
      </Secao>

      <Secao titulo="Estoque e preços">
        <div className="space-y-1.5">
          <Label>Valor de custo (R$)</Label>
          <NumericInput min={0} step={0.01} value={valores.valor_custo ?? ""}
            onChange={(e) => set({ valor_custo: e.target.value === "" ? null : Number(e.target.value) })} />
        </div>
        <div className="space-y-1.5">
          <Label>Valor de venda (R$)</Label>
          <NumericInput min={0} step={0.01} value={valores.valor_venda ?? ""}
            onChange={(e) => set({ valor_venda: Number(e.target.value) || 0 })} />
        </div>
        <div className="space-y-1.5">
          <Label>Qtd. em estoque</Label>
          <NumericInput min={0} value={valores.quantidade_estoque ?? ""} disabled={edicao}
            onChange={(e) => set({ quantidade_estoque: e.target.value === "" ? null : Number(e.target.value) })} />
          {edicao && <p className="text-[11px] text-muted-foreground">Para mudar o saldo use "Ajustar estoque" (fica no histórico).</p>}
        </div>
        <div className="space-y-1.5">
          <Label>Qtd. mínima (alerta)</Label>
          <NumericInput min={0} value={valores.quantidade_minima ?? ""}
            onChange={(e) => set({ quantidade_minima: e.target.value === "" ? null : Number(e.target.value) })} />
        </div>
        <div className="space-y-1.5">
          <Label>Localização</Label>
          <Input value={valores.localizacao ?? ""} placeholder="Ex: 00.10.00.04.04" onChange={(e) => set({ localizacao: e.target.value || null })} />
        </div>
        <div className="flex items-center gap-3 self-end rounded-lg border border-border p-2.5">
          <Switch checked={valores.ativo ?? true} onCheckedChange={(v) => set({ ativo: v })} />
          <Label>Peça ativa</Label>
        </div>
      </Secao>

      <Secao titulo="Datas (preenchidas pelo sistema)">
        <div className="space-y-1.5">
          <Label>Última venda</Label>
          <div className="flex h-9 items-center rounded-md border border-input bg-muted/40 px-3 text-sm">{fmtData(valores.data_ultima_venda)}</div>
        </div>
        <div className="space-y-1.5">
          <Label>Última compra</Label>
          <div className="flex h-9 items-center rounded-md border border-input bg-muted/40 px-3 text-sm">{fmtData(valores.data_ultima_compra)}</div>
        </div>
      </Secao>
    </div>
  );
}
