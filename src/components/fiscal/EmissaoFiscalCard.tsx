// NF-EMI-001 — dados de emissão de notas (Configurações → Fiscal). Ficam prontos antes de contratar o provedor:
// quando ele for contratado, só falta escolher o provedor e enviar a chave de acesso dele.
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, KeyRound, Loader2, Save, Trash2 } from "lucide-react";
import { nfAcao } from "@/lib/nfTransmissao";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useFilialAtual } from "@/hooks/useFilialAtual";
import { useFiscalConfig } from "@/hooks/useFiscalConfig";
import { supabase, SUPABASE_URL } from "@/lib/supabase";

const REGIMES = [["mei", "MEI"], ["simples", "Simples Nacional"], ["presumido", "Lucro Presumido"], ["real", "Lucro Real"]] as const;
const PROVEDORES = [["nenhum", "Ainda não contratado"], ["simulado", "Simulação (teste, sem valor fiscal)"], ["focus_nfe", "Focus NFe"], ["nfe_io", "NFE.io (em breve)"], ["plugnotas", "PlugNotas (em breve)"], ["outro", "Outro"]] as const;
type Form = Record<"regime_tributario" | "inscricao_estadual" | "inscricao_municipal" | "cnae" | "codigo_municipio" | "nfse_item_lista" | "nfse_codigo_municipal" | "nfse_aliquota_iss" | "nfse_serie" | "nfe_serie" | "nfce_serie" | "nfe_cfop_padrao" | "nfe_csosn_padrao" | "provedor", string> & { nfse_iss_retido: boolean };
const VAZIO: Form = { regime_tributario: "", inscricao_estadual: "", inscricao_municipal: "", cnae: "", codigo_municipio: "", nfse_item_lista: "14.01", nfse_codigo_municipal: "", nfse_aliquota_iss: "", nfse_serie: "1", nfe_serie: "1", nfce_serie: "1", nfe_cfop_padrao: "5102", nfe_csosn_padrao: "102", provedor: "nenhum", nfse_iss_retido: false };

export function EmissaoFiscalCard({ podeEditar }: { podeEditar: boolean }) {
  const qc = useQueryClient();
  const filial = useFilialAtual();
  const cfg = useFiscalConfig();
  const [f, setF] = useState<Form>(VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [chave, setChave] = useState("");
  const [salvandoChave, setSalvandoChave] = useState(false);
  const ambiente = String((cfg.data as unknown as Record<string, unknown> | null)?.["ambiente"] ?? "homologacao");
  const chaveEm = (cfg.data as unknown as Record<string, unknown> | null)?.["provedor_token_em"] as string | null | undefined;
  // NF-EMI-002: a chave vai direto para o cofre do servidor (nunca fica na tela nem em tabela)
  const chaveAcao = async (acao: "salvar_chave" | "remover_chave") => {
    if (acao === "salvar_chave" && chave.trim().length < 8) { toast.error("Cole a chave de acesso (token) que o provedor forneceu."); return; }
    if (acao === "remover_chave" && !window.confirm("Remover a chave do provedor? As notas param de ser transmitidas até cadastrar outra.")) return;
    setSalvandoChave(true);
    const r = await nfAcao(acao, acao === "salvar_chave" ? { chave: chave.trim() } : {});
    setSalvandoChave(false);
    if (!r.ok) { toast.error(r.erro); return; }
    setChave(""); toast.success(acao === "salvar_chave" ? "Chave guardada no cofre." : "Chave removida.");
    await qc.invalidateQueries({ queryKey: ["fiscal_config"] });
  };
  useEffect(() => {
    const d = cfg.data as unknown as Record<string, unknown> | null;
    if (!d) return;
    const x = { ...VAZIO } as Record<string, unknown>;
    for (const k of Object.keys(VAZIO)) if (d[k] != null) x[k] = typeof VAZIO[k as keyof Form] === "boolean" ? Boolean(d[k]) : String(d[k]);
    setF(x as Form);
  }, [cfg.data]);
  const set = (k: keyof Form, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const campo = (k: keyof Form, rotulo: string, ajuda?: string, extra?: Record<string, string>) => (
    <div className="space-y-1">
      <Label htmlFor={`em-${k}`} className="text-xs">{rotulo}</Label>
      <Input id={`em-${k}`} value={String(f[k])} disabled={!podeEditar} onChange={(e) => set(k, e.target.value)} data-testid={`em-${k}`} {...extra} />
      {ajuda && <p className="text-[11px] text-muted-foreground">{ajuda}</p>}
    </div>
  );

  const salvar = async () => {
    if (f.codigo_municipio && !/^\d{7}$/.test(f.codigo_municipio)) { toast.error("Código IBGE do município tem 7 números."); return; }
    if (f.nfe_cfop_padrao && !/^\d{4}$/.test(f.nfe_cfop_padrao)) { toast.error("CFOP tem 4 números."); return; }
    const aliq = f.nfse_aliquota_iss.trim() ? Number(f.nfse_aliquota_iss.replace(",", ".")) : null;
    if (aliq != null && (!Number.isFinite(aliq) || aliq < 0 || aliq > 10)) { toast.error("Alíquota de ISS entre 0 e 10%."); return; }
    setSalvando(true);
    try {
      const dados = {
        regime_tributario: f.regime_tributario || null, inscricao_estadual: f.inscricao_estadual.trim() || null, inscricao_municipal: f.inscricao_municipal.trim() || null,
        cnae: f.cnae.replace(/\D/g, "") || null, codigo_municipio: f.codigo_municipio || null, nfse_item_lista: f.nfse_item_lista.trim() || null,
        nfse_codigo_municipal: f.nfse_codigo_municipal.trim() || null, nfse_aliquota_iss: aliq, nfse_iss_retido: f.nfse_iss_retido,
        nfse_serie: f.nfse_serie.trim() || null, nfe_serie: f.nfe_serie.trim() || null, nfce_serie: f.nfce_serie.trim() || null, nfe_cfop_padrao: f.nfe_cfop_padrao || null,
        nfe_csosn_padrao: f.nfe_csosn_padrao.trim() || null, provedor: f.provedor, updated_at: new Date().toISOString(),
      };
      const { error } = cfg.data ? await supabase.from("fiscal_config").update(dados as never).eq("filial_id", filial!)
        : await supabase.from("fiscal_config").insert({ ...dados, filial_id: filial } as never);
      if (error) throw new Error(error.message);
      toast.success("Dados de emissão salvos.");
      await qc.invalidateQueries({ queryKey: ["fiscal_config"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao salvar"); } finally { setSalvando(false); }
  };

  return (
    <Card data-testid="fiscal-emissao" id="emissao">
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><FileText className="size-4" /> Emissão de notas fiscais</CardTitle></CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="text-xs text-muted-foreground">Preencha com o seu contador. Com isso as notas já saem conferidas da OS; a transmissão para a prefeitura e a SEFAZ começa quando o provedor for contratado.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="em-regime" className="text-xs">Regime tributário</Label>
            <select id="em-regime" className="h-9 w-full rounded-md border bg-background px-2" disabled={!podeEditar} value={f.regime_tributario} onChange={(e) => set("regime_tributario", e.target.value)} data-testid="em-regime">
              <option value="">—</option>{REGIMES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </div>
          {campo("inscricao_municipal", "Inscrição municipal", "Obrigatória na nota de serviço.")}
          {campo("inscricao_estadual", "Inscrição estadual", "Obrigatória na nota de peças.")}
          {campo("codigo_municipio", "Código IBGE do município", "7 números (ex.: São Paulo 3550308).", { inputMode: "numeric", maxLength: "7" })}
          {campo("cnae", "CNAE principal", "Ex.: 4520-0/01 (manutenção de veículos).")}
        </div>
        <div className="space-y-2 rounded-md border p-3">
          <p className="text-xs font-medium">Nota de serviço (NFS-e) — mão de obra</p>
          <div className="grid gap-3 sm:grid-cols-4">
            {campo("nfse_item_lista", "Item da lista (LC 116)", "Oficinas costumam usar 14.01.")}
            {campo("nfse_codigo_municipal", "Código do serviço na prefeitura", "Se a prefeitura exigir.")}
            {campo("nfse_aliquota_iss", "Alíquota de ISS (%)", "Ex.: 2, 3 ou 5.", { inputMode: "decimal" })}
            {campo("nfse_serie", "Série do RPS")}
          </div>
          <label className="flex items-center gap-2 text-xs"><Switch checked={f.nfse_iss_retido} disabled={!podeEditar} onCheckedChange={(v) => set("nfse_iss_retido", v)} /> ISS retido pelo cliente (padrão)</label>
        </div>
        <div className="space-y-2 rounded-md border p-3">
          <p className="text-xs font-medium">Nota de peças (NF-e)</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {campo("nfe_cfop_padrao", "CFOP padrão", "5102 venda; 5405 com substituição tributária.", { inputMode: "numeric", maxLength: "4" })}
            {campo("nfe_csosn_padrao", "CSOSN / CST padrão", "Simples: 102 ou 500.")}
            {campo("nfe_serie", "Série da NF-e")}
            {campo("nfce_serie", "Série da NFC-e (balcão)")}
          </div>
          <p className="text-[11px] text-muted-foreground">O NCM de cada peça vem do cadastro da peça.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-[16rem_1fr] sm:items-end">
          <div className="space-y-1">
            <Label htmlFor="em-provedor" className="text-xs">Provedor de notas</Label>
            <select id="em-provedor" className="h-9 w-full rounded-md border bg-background px-2" disabled={!podeEditar} value={f.provedor} onChange={(e) => set("provedor", e.target.value)} data-testid="em-provedor">
              {PROVEDORES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </div>
          <p className="text-[11px] text-muted-foreground">Quem transmite as notas para a prefeitura e a SEFAZ.{f.provedor === "simulado" ? " Simulação: testa o fluxo inteiro sem enviar nada e sem valor fiscal (só em homologação)." : ""}</p>
        </div>
        {f.provedor === "simulado" && ambiente !== "homologacao" && <p className="text-xs text-danger">A simulação só funciona em homologação. Troque o ambiente acima ou escolha o provedor contratado.</p>}
        {!["nenhum", "simulado"].includes(f.provedor) && (
          <div className="space-y-1 rounded-md border border-border/60 p-3" data-testid="em-chave">
            <Label htmlFor="em-chave-input" className="flex items-center gap-1 text-xs"><KeyRound className="size-3.5" /> Chave de acesso do provedor (token)</Label>
            <p className="text-[11px] text-muted-foreground">{chaveEm ? `Chave guardada no cofre em ${new Date(chaveEm).toLocaleString("pt-BR")}. Para trocar, cole a nova.` : "Nenhuma chave cadastrada. Cole o token que o provedor forneceu no painel dele."} A chave vai direto para o cofre do servidor e não aparece mais na tela.</p>
            {podeEditar && <div className="flex flex-wrap gap-2">
              <Input id="em-chave-input" type="password" autoComplete="off" value={chave} onChange={(e) => setChave(e.target.value)} placeholder="cole a chave aqui" className="max-w-sm" data-testid="em-chave-input" />
              <Button type="button" variant="outline" disabled={salvandoChave} onClick={() => void chaveAcao("salvar_chave")} data-testid="em-chave-salvar">{salvandoChave ? <Loader2 className="mr-1 size-4 animate-spin" /> : <KeyRound className="mr-1 size-4" />} Guardar chave</Button>
              {chaveEm && <Button type="button" variant="ghost" className="text-danger" disabled={salvandoChave} onClick={() => void chaveAcao("remover_chave")}><Trash2 className="mr-1 size-4" /> Remover</Button>}
            </div>}
            {f.provedor === "focus_nfe" && <p className="text-[11px] text-muted-foreground">No painel da Focus NFe, cadastre o aviso de notas (webhook) para: <code className="select-all">{`${SUPABASE_URL}/functions/v1/nf-webhook`}</code></p>}
          </div>
        )}
        {podeEditar && <div className="flex justify-end"><Button onClick={() => void salvar()} disabled={salvando} data-testid="em-salvar">{salvando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Save className="mr-1 size-4" />} Salvar dados de emissão</Button></div>}
      </CardContent>
    </Card>
  );
}
