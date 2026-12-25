// FEAT-IMP-002 — identificação da empresa na etiqueta (logo e/ou nome).
// Logo em dois formatos fixos (regra do dono): quadrado 1:1 e retangular 3:1, guardados em config_oficina.
// Salvar/remover logo e nome: só gestão (RLS config_update = super_admin/gerencial/gestor).
import { useEffect, useRef, useState } from "react";
import { ImageUp, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import type { CamposEtiqueta, FormatoLogo, IdentificacaoEmpresa, PosicaoEmpresa } from "@/lib/etiquetas";
import { prepararLogo } from "@/lib/logoEtiqueta";
import { podeGerirEstoque } from "@/lib/permissoes";

const COLUNA_LOGO: Record<FormatoLogo, "etiqueta_logo_quadrado" | "etiqueta_logo_retangular"> = {
  quadrado: "etiqueta_logo_quadrado",
  retangular: "etiqueta_logo_retangular",
};

export function SlotLogo({ formato, logo, podeEditar, ativo, titulo: tituloFixo, coluna }: { formato: FormatoLogo; logo: string | null; podeEditar: boolean; ativo: boolean; titulo?: string; coluna?: "logo_nota_fiscal" }) {
  const { update } = useConfigOficina();
  const input = useRef<HTMLInputElement>(null);
  const [salvando, setSalvando] = useState(false);
  const titulo = tituloFixo ?? (formato === "quadrado" ? "Logo quadrado (1:1)" : "Logo retangular (3:1)"); // CFG-LOGO-001: reutilizado em Logo e identidade

  const gravar = async (valor: string | null) => {
    setSalvando(true);
    try {
      await update({ [coluna ?? COLUNA_LOGO[formato]]: valor });
      toast.success(valor ? `${titulo} salvo.` : `${titulo} removido.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar o logo.");
    } finally {
      setSalvando(false);
    }
  };

  const escolher = async (f: File | undefined) => {
    if (!f) return;
    try {
      const url = await prepararLogo(f, formato);
      await gravar(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Imagem inválida.");
    } finally {
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className={`space-y-1.5 rounded-lg border p-2 ${ativo ? "border-primary" : "border-border"}`} data-testid={`slot-logo-${formato}`}>
      <p className="text-xs font-medium">{titulo}{ativo && <span className="ml-1 text-primary">· em uso</span>}</p>
      <div className={`flex items-center justify-center rounded bg-[repeating-conic-gradient(#f1f1f1_0%_25%,#fff_0%_50%)] bg-[length:12px_12px] ${formato === "quadrado" ? "aspect-square h-20" : "aspect-[3/1] h-20"}`}>
        {logo
          ? <img src={logo} alt={titulo} className="size-full object-contain" />
          : <span className="px-2 text-center text-[11px] text-muted-foreground">sem logo</span>}
      </div>
      {podeEditar && (
        <div className="flex gap-1">
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden"
            aria-label={`Arquivo do ${titulo}`} onChange={(e) => void escolher(e.target.files?.[0])} />
          <Button type="button" size="sm" variant="outline" disabled={salvando} onClick={() => input.current?.click()}>
            {salvando ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <ImageUp className="mr-1 size-3.5" />}
            {logo ? "Trocar" : "Enviar"}
          </Button>
          {logo && (
            <Button type="button" size="sm" variant="ghost" disabled={salvando} onClick={() => void gravar(null)} aria-label={`Remover ${titulo}`}>
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export function EmpresaEtiquetaConfig({ campos, onCampos }: { campos: CamposEtiqueta; onCampos: (patch: Partial<CamposEtiqueta>) => void }) {
  const { role } = useAuth();
  const podeEditar = podeGerirEstoque(role);
  const { config, update } = useConfigOficina();
  const [nome, setNome] = useState("");
  const [salvandoNome, setSalvandoNome] = useState(false);
  useEffect(() => { setNome(config?.etiqueta_nome_empresa ?? ""); }, [config?.etiqueta_nome_empresa]);

  const usaLogo = campos.empresa === "logo" || campos.empresa === "logo_nome";
  const usaNome = campos.empresa === "nome" || campos.empresa === "logo_nome";
  const logoAtual = config?.[COLUNA_LOGO[campos.logoFormato]] ?? null;

  const salvarNome = async () => {
    setSalvandoNome(true);
    try {
      await update({ etiqueta_nome_empresa: nome.trim() || null });
      toast.success("Nome da etiqueta salvo.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar o nome.");
    } finally {
      setSalvandoNome(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-border p-3" data-testid="empresa-etiqueta">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label className="text-xs">Empresa na etiqueta</Label>
          <Select value={campos.empresa} onValueChange={(v) => onCampos({ empresa: v as IdentificacaoEmpresa })}>
            <SelectTrigger aria-label="Empresa na etiqueta"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="nenhuma">Nenhuma</SelectItem>
              <SelectItem value="logo">Logo</SelectItem>
              <SelectItem value="nome">Nome</SelectItem>
              <SelectItem value="logo_nome">Logo + nome</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Formato do logo</Label>
          <Select value={campos.logoFormato} disabled={!usaLogo} onValueChange={(v) => onCampos({ logoFormato: v as FormatoLogo })}>
            <SelectTrigger aria-label="Formato do logo"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="quadrado">Quadrado (1:1)</SelectItem>
              <SelectItem value="retangular">Retangular (3:1)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Posição</Label>
          <Select value={campos.empresaPosicao} disabled={campos.empresa === "nenhuma"} onValueChange={(v) => onCampos({ empresaPosicao: v as PosicaoEmpresa })}>
            <SelectTrigger aria-label="Posição da empresa"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="rodape">Ao lado da localização (rodapé)</SelectItem>
              <SelectItem value="topo">No topo (cabeçalho)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <Checkbox checked={campos.localCentro} onCheckedChange={(v) => onCampos({ localCentro: v === true })} />
          Localização centralizada
        </label>
      </div>

      {usaNome && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <Label className="text-xs" htmlFor="etq-nome-empresa">Nome na etiqueta</Label>
            <Input id="etq-nome-empresa" value={nome} maxLength={60} disabled={!podeEditar}
              placeholder={config?.nome_oficina ?? "Nome da empresa"} onChange={(e) => setNome(e.target.value)} />
          </div>
          {podeEditar && (
            <Button type="button" variant="outline" disabled={salvandoNome || nome.trim() === (config?.etiqueta_nome_empresa ?? "")} onClick={() => void salvarNome()}>
              {salvandoNome && <Loader2 className="mr-1 size-4 animate-spin" />} Salvar nome
            </Button>
          )}
          <p className="w-full text-[11px] text-muted-foreground">Em branco usa o nome da oficina. Use um nome curto (ex.: sigla): etiquetas pequenas têm pouco espaço.</p>
        </div>
      )}

      {usaLogo && (
        <div className="space-y-2">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[auto_minmax(0,1fr)]">
            <SlotLogo formato="quadrado" logo={config?.etiqueta_logo_quadrado ?? null} podeEditar={podeEditar} ativo={campos.logoFormato === "quadrado"} />
            <SlotLogo formato="retangular" logo={config?.etiqueta_logo_retangular ?? null} podeEditar={podeEditar} ativo={campos.logoFormato === "retangular"} />
          </div>
          <p className="text-[11px] text-muted-foreground">
            O logo é recortado (sem bordas brancas) e encaixado no formato sem distorcer: quadrado até 400×400 px, retangular 3:1 até 900×300 px.
            Prefira PNG com fundo transparente e traço forte. Quadrado combina com etiquetas altas; retangular com etiquetas largas e baixas.
            {!podeEditar && " Só a gestão pode enviar ou trocar o logo."}
          </p>
          {!logoAtual && (
            <p className="text-xs text-amber-600" data-testid="aviso-logo">
              Nenhum logo {campos.logoFormato} cadastrado: a etiqueta sai sem logo.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
