// F9 / FEAT-NF-002 — Configurações → Fiscal: CNPJ e UF da empresa, ambiente da SEFAZ e certificado digital A1.
// O .pfx e a senha vão direto para a função do servidor fiscal-certificado, que confere e guarda no Vault;
// a tela só mostra os dados públicos (titular, CNPJ, emissor, validade).
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, KeyRound, Loader2, Save, ShieldCheck, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmissaoFiscalCard } from "@/components/fiscal/EmissaoFiscalCard";
import { useAuth } from "@/context/AuthContext";
import { useFiscalConfig } from "@/hooks/useFiscalConfig";
import { cnpjValido } from "@/lib/nfe";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/configuracoes/fiscal")({
  head: () => ({ meta: [{ title: "Fiscal | OficinaCalc Pro" }] }),
  component: ConfigFiscalPage,
});

const UFS = "AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split(" ");
const fmtCnpj = (c: string | null | undefined) => (c ?? "").replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
function ConfigFiscalPage() {
  const qc = useQueryClient();
  const { perfil, role } = useAuth();
  const filial = (perfil as { filial_id?: string | null } | null)?.filial_id ?? null;
  const cfg = useFiscalConfig();
  const [cnpj, setCnpj] = useState(""); const [uf, setUf] = useState(""); const [ambiente, setAmbiente] = useState<"homologacao" | "producao">("homologacao");
  const [arquivo, setArquivo] = useState<File | null>(null); const [senha, setSenha] = useState("");
  const [salvando, setSalvando] = useState<string | null>(null);
  useEffect(() => { if (cfg.data) { setCnpj(fmtCnpj(cfg.data.cnpj)); setUf(cfg.data.uf ?? ""); setAmbiente(cfg.data.ambiente); } }, [cfg.data]);
  const empresas = useQuery({ queryKey: ["config-oficina-cnpj", filial], enabled: !!filial, queryFn: async () => (await supabase.from("config_oficina").select("cnpj").eq("filial_id", filial!).limit(1).maybeSingle()).data as { cnpj: string | null } | null });
  useEffect(() => { if (!cfg.data?.cnpj && empresas.data?.cnpj && !cnpj) setCnpj(fmtCnpj(empresas.data.cnpj.replace(/\D/g, ""))); }, [empresas.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const f = cfg.data;
  const dias = f?.cert_valido_ate ? Math.floor((new Date(f.cert_valido_ate).getTime() - Date.now()) / 86400000) : null;
  const cnpjDig = cnpj.replace(/\D/g, "");
  const cnpjDiferente = !!f?.cert_cnpj && !!cnpjDig && f.cert_cnpj !== cnpjDig;
  const recarregar = () => qc.invalidateQueries({ queryKey: ["fiscal_config"] });

  const salvarDados = async () => {
    if (cnpjDig && !cnpjValido(cnpjDig)) { toast.error("CNPJ inválido."); return; }
    setSalvando("dados");
    try {
      const dados = { cnpj: cnpjDig || null, uf: uf || null, ambiente, updated_at: new Date().toISOString() };
      const { error } = f ? await supabase.from("fiscal_config").update(dados as never).eq("filial_id", filial!) : await supabase.from("fiscal_config").insert({ ...dados, filial_id: filial } as never);
      if (error) throw new Error(error.message);
      toast.success("Dados fiscais salvos."); await recarregar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao salvar"); } finally { setSalvando(null); }
  };
  const enviar = async () => {
    if (!arquivo) { toast.error("Escolha o arquivo .pfx ou .p12."); return; }
    if (arquivo.size > 64 * 1024) { toast.error("Arquivo grande demais para um certificado A1."); return; }
    setSalvando("cert");
    try {
      const buf = new Uint8Array(await arquivo.arrayBuffer());
      let bin = ""; buf.forEach((b) => { bin += String.fromCharCode(b); });
      const { data, error } = await supabase.functions.invoke("fiscal-certificado?acao=enviar", { body: { pfx_base64: btoa(bin), senha } });
      if (error) { const ctx = (error as { context?: Response }).context; const msg = ctx ? ((await ctx.json().catch(() => null)) as { erro?: string } | null)?.erro : null; throw new Error(msg ?? error.message); }
      toast.success(`Certificado de ${(data as { certificado?: { titular?: string } })?.certificado?.titular ?? "a empresa"} guardado com segurança.`);
      setArquivo(null); setSenha(""); await recarregar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao enviar"); } finally { setSalvando(null); }
  };
  const remover = async () => {
    if (!window.confirm("Remover o certificado digital desta empresa?")) return;
    setSalvando("remover");
    try {
      const { error } = await supabase.functions.invoke("fiscal-certificado?acao=remover", { body: {} });
      if (error) throw new Error(error.message);
      toast.success("Certificado removido."); await recarregar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setSalvando(null); }
  };

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="Fiscal" description="Dados da empresa para notas fiscais e certificado digital A1." breadcrumbs={[{ label: "Configurações" }, { label: "Fiscal" }]} />

      <Card data-testid="fiscal-dados">
        <CardHeader className="pb-2"><CardTitle className="text-base">Empresa</CardTitle></CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
          <div className="space-y-1"><Label htmlFor="fx-cnpj">CNPJ</Label><Input id="fx-cnpj" value={cnpj} onChange={(e) => setCnpj(e.target.value)} placeholder="00.000.000/0000-00" />
            {cnpjDig && !cnpjValido(cnpjDig) && <p className="text-[11px] text-red-400">CNPJ inválido</p>}</div>
          <div className="space-y-1"><Label htmlFor="fx-uf">UF</Label>
            <select id="fx-uf" className="h-9 w-full rounded-md border bg-background px-2" value={uf} onChange={(e) => setUf(e.target.value)}><option value="">—</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
          <div className="space-y-1"><Label>Ambiente da SEFAZ</Label>
            <div className="flex rounded-md border p-0.5">{(["homologacao", "producao"] as const).map((a) => <Button key={a} size="sm" className="h-8 flex-1" variant={ambiente === a ? "default" : "ghost"} onClick={() => setAmbiente(a)}>{a === "homologacao" ? "Homologação" : "Produção"}</Button>)}</div></div>
          <p className="text-xs text-muted-foreground sm:col-span-3">O CNPJ é usado para conferir se a NF-e importada foi emitida para a sua empresa. Homologação é o ambiente de teste da SEFAZ.</p>
          <div className="flex justify-end sm:col-span-3"><Button onClick={() => void salvarDados()} disabled={salvando === "dados"} data-testid="fx-salvar">{salvando === "dados" ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Save className="mr-1 size-4" />} Salvar</Button></div>
        </CardContent>
      </Card>

      <EmissaoFiscalCard podeEditar={role === "super_admin" || role === "gerencial"} />

      <Card data-testid="fiscal-certificado">
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="size-4" /> Certificado digital A1</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {f?.cert_valido_ate ? (
            <div className="space-y-1 rounded-md border p-3" data-testid="fx-cert-atual">
              <p className="flex flex-wrap items-center gap-2"><CheckCircle2 className="size-4 text-emerald-400" /> <b>{f.cert_titular}</b>
                {dias != null && <Badge variant={dias < 30 ? "destructive" : "outline"}>{dias < 0 ? "vencido" : `vence em ${dias} dia(s)`}</Badge>}</p>
              <p className="text-xs text-muted-foreground">CNPJ {fmtCnpj(f.cert_cnpj) || "—"} · emitido por {f.cert_emissor || "—"} · válido de {new Date(f.cert_valido_de!).toLocaleDateString("pt-BR")} até {new Date(f.cert_valido_ate).toLocaleDateString("pt-BR")}</p>
              {cnpjDiferente && <p className="flex items-center gap-1 text-xs text-red-400" data-testid="fx-cnpj-diferente"><AlertTriangle className="size-3.5" /> O CNPJ do certificado é diferente do CNPJ da empresa informado acima.</p>}
              {dias != null && dias >= 0 && dias < 30 && <p className="text-xs text-amber-300">Renove o certificado com a certificadora antes do vencimento e envie o novo aqui.</p>}
              <div className="flex justify-end"><Button size="sm" variant="ghost" className="text-red-400" onClick={() => void remover()} disabled={!!salvando} data-testid="fx-remover"><Trash2 className="mr-1 size-3.5" /> Remover</Button></div>
            </div>
          ) : <p className="flex items-center gap-2 text-amber-300" data-testid="fx-sem-cert"><AlertTriangle className="size-4" /> Nenhum certificado configurado. A importação pelo XML funciona sem ele; para baixar notas direto da SEFAZ pela chave, é preciso o certificado.</p>}
          <div className="grid gap-2 sm:grid-cols-[1fr_200px_auto] sm:items-end">
            <div className="space-y-1"><Label>{f?.cert_valido_ate ? "Trocar o certificado" : "Arquivo do certificado (.pfx ou .p12)"}</Label>
              <label className="flex h-9 cursor-pointer items-center rounded-md border px-3 hover:bg-muted"><Upload className="mr-2 size-4" />{arquivo?.name ?? "Escolher arquivo"}
                <input type="file" accept=".pfx,.p12,application/x-pkcs12" className="hidden" data-testid="fx-arquivo" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} /></label></div>
            <div className="space-y-1"><Label htmlFor="fx-senha">Senha do certificado</Label><Input id="fx-senha" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} data-testid="fx-senha" /></div>
            <Button onClick={() => void enviar()} disabled={!arquivo || salvando === "cert"} data-testid="fx-enviar">{salvando === "cert" ? <Loader2 className="mr-1 size-4 animate-spin" /> : <KeyRound className="mr-1 size-4" />} Enviar</Button>
          </div>
          <p className="text-xs text-muted-foreground">O arquivo e a senha vão direto para o servidor, que confere a senha, a validade e o CNPJ e guarda no cofre criptografado. Eles nunca ficam no navegador nem aparecem de novo nesta tela. Só o administrador da empresa pode enviar ou remover.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Baixar notas da SEFAZ (próxima etapa)</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>Com o certificado configurado, o sistema poderá baixar o XML pela chave de acesso e buscar automaticamente as notas emitidas para o seu CNPJ (manifestação "ciência da operação").</p>
          <p>Essa parte depende de um certificado real e será ligada assim que ele for enviado. Até lá, use <b>Entrada de notas → Importar XML</b>.</p>
        </CardContent>
      </Card>
    </div>
  );
}
