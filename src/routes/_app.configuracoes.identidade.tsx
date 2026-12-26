// CFG-LOGO-001 — Configurações → Logo e identidade. Um logo só para o sistema inteiro: a base é o mesmo logo das
// etiquetas (quadrado e retangular, já recortados e otimizados). Opcional: um logo diferente só para as notas fiscais.
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { SlotLogo } from "@/components/etiquetas/EmpresaEtiquetaConfig";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { logoCadastrado, logoNotaFiscal, logoOficina } from "@/lib/logoOficina";

export const Route = createFileRoute("/_app/configuracoes/identidade")({
  head: () => ({ meta: [{ title: "Logo e identidade | OficinaCalc Pro" }] }),
  component: IdentidadePage,
});

function IdentidadePage() {
  const { role } = useAuth();
  const { config, update } = useConfigOficina();
  const c = (config ?? {}) as Record<string, string | null | undefined>;
  const podeEditar = role === "super_admin" || role === "gerencial" || role === "gestor";
  const [notaPropria, setNotaPropria] = useState<boolean | null>(null);
  const usandoPropria = notaPropria ?? Boolean(c["logo_nota_fiscal"]);
  const retangular = logoOficina(config as never, "retangular"), nota = logoNotaFiscal(config as never);
  const temLogo = Boolean(logoCadastrado(config as never));
  const modo: "logo" | "nome" = c["identidade_modo"] === "nome" || !temLogo ? "nome" : "logo";
  const escolher = async (m: "logo" | "nome") => {
    if (m === "logo" && !temLogo) { toast.error("Envie um logo primeiro."); return; }
    try { await update({ identidade_modo: m } as never); toast.success(m === "logo" ? "A oficina aparece pelo logo." : "A oficina aparece pelo nome."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };
  const nome = c["nome_oficina"] || "Sua oficina";

  const alternarNota = async (v: boolean) => {
    setNotaPropria(v);
    if (!v && c["logo_nota_fiscal"]) {
      try { await update({ logo_nota_fiscal: null } as never); toast.success("As notas voltam a usar o logo da oficina."); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
    }
  };

  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader title="Logo e identidade" description="Envie o logo uma vez: ele aparece no menu, na OS, no orçamento, no checklist, nas etiquetas e nas notas fiscais."
        breadcrumbs={[{ label: "Configurações" }, { label: "Logo e identidade" }]} />

      <Card data-testid="id-modo">
        <CardHeader className="pb-2"><CardTitle className="text-base">Como a oficina aparece</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="grid gap-2 sm:grid-cols-2">
            {([["logo", "Só o logo", "O logo aparece no menu e nos documentos, sem repetir o nome ao lado."], ["nome", "Só o nome", "O nome da oficina em texto, sem imagem."]] as const).map(([v, t, d]) => (
              <button key={v} type="button" disabled={!podeEditar || (v === "logo" && !temLogo)} onClick={() => void escolher(v)} data-testid={`id-modo-${v}`}
                className={`rounded-lg border p-3 text-left transition-colors disabled:opacity-50 ${modo === v ? "border-primary bg-primary/10" : "hover:bg-muted"}`}>
                <span className="flex items-center gap-2 font-medium"><span className={`size-3.5 rounded-full border-2 ${modo === v ? "border-primary bg-primary" : ""}`} />{t}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{d}{v === "logo" && !temLogo ? " Envie um logo abaixo para usar esta opção." : ""}</span>
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Vale para o menu, a OS, o orçamento e o checklist. Na nota fiscal a razão social aparece sempre (é obrigatória). As etiquetas têm a própria opção na tela de etiquetas.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Logo da oficina</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="grid gap-3 sm:grid-cols-2" data-testid="id-logos">
            <div className="space-y-1">
              <SlotLogo formato="retangular" logo={c["etiqueta_logo_retangular"] ?? null} podeEditar={podeEditar} ativo={false} titulo="Logo retangular (3:1) — documentos" />
              <p className="text-xs text-muted-foreground">Menu do sistema, cabeçalho da OS, do orçamento e do checklist, etiquetas e notas fiscais.</p>
            </div>
            <div className="space-y-1">
              <SlotLogo formato="quadrado" logo={c["etiqueta_logo_quadrado"] ?? null} podeEditar={podeEditar} ativo={false} titulo="Logo quadrado (1:1) — etiquetas pequenas" />
              <p className="text-xs text-muted-foreground">Etiquetas pequenas; usado no lugar do retangular se só ele for enviado.</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Pode enviar só um: o sistema usa o outro formato no lugar. A imagem é ajustada ao formato e o fundo transparente é mantido (PNG, JPG, WEBP ou SVG). É o mesmo logo da tela de etiquetas.</p>
          {!podeEditar && <p className="text-xs text-warning-soft">Só a gestão pode trocar o logo.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Logo nas notas fiscais</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <label className="flex items-center gap-2"><Switch checked={usandoPropria} disabled={!podeEditar} onCheckedChange={(v) => void alternarNota(v)} data-testid="id-nota-propria" /> Usar um logo diferente nas notas fiscais</label>
          {usandoPropria
            ? <div className="max-w-sm"><SlotLogo formato="retangular" coluna="logo_nota_fiscal" logo={c["logo_nota_fiscal"] ?? null} podeEditar={podeEditar} ativo={false} titulo="Logo das notas (3:1)" /></div>
            : <p className="text-xs text-muted-foreground">As notas usam o logo retangular da oficina.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Onde o logo aparece</CardTitle></CardHeader>
        <CardContent className="grid gap-4 text-sm md:grid-cols-3" data-testid="id-previa">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Menu do sistema</p>
            <div className="flex h-[4.5rem] items-center rounded-lg border bg-sidebar p-3">
              {retangular ? <span className="flex h-12 w-full items-center justify-center rounded bg-white px-2"><img src={retangular} alt="" className="max-h-full max-w-full object-contain" /></span>
                : <p className="text-base font-semibold">{nome}</p>}
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">OS, orçamento e checklist</p>
            <div className="flex items-center gap-3 rounded-lg border bg-white p-3 text-black">
              {retangular ? <img src={retangular} alt="" className="h-10 w-auto max-w-[45%] object-contain" /> : <ImageIcon className="size-8 text-gray-400" />}
              <div className="text-[11px] leading-tight">{!retangular && <><b>{nome}</b><br /></>}{c["cnpj"] ? `CNPJ ${c["cnpj"]}` : "CNPJ —"}<br />{c["telefone"] ?? ""}</div>
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Nota fiscal (espelho)</p>
            <div className="rounded-lg border bg-white p-3 text-black">
              <div className="flex items-center gap-2 border-b border-gray-300 pb-1">
                {nota ? <img src={nota} alt="" className="h-8 w-auto max-w-[45%] object-contain" /> : <ImageIcon className="size-6 text-gray-400" />}
                <span className="text-[10px] font-semibold">NOTA FISCAL DE SERVIÇO</span>
              </div>
              <p className="pt-1 text-[10px]">Prestador: {nome}</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground md:col-span-3">Posição e tamanho do logo na OS e no orçamento: <Link to="/configuracoes/impressao" className="underline">Impressão da OS e do orçamento</Link>.</p>
        </CardContent>
      </Card>
    </div>
  );
}
