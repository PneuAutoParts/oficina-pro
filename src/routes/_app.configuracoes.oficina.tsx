import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { maskCNPJ, maskTelefone } from "@/lib/masks";
import { FUSOS_BR, FUSO_PADRAO, fusoEmpresa } from "@/lib/marketing";
import type { ConfigOficina } from "@/types/database";

export const Route = createFileRoute("/_app/configuracoes/oficina")({
  head: () => ({
    meta: [
      { title: "Configurações da oficina | OficinaCalc Pro" },
      { name: "description", content: "Dados cadastrais e parâmetros gerais da oficina." },
      { property: "og:title", content: "Configurações da oficina | OficinaCalc Pro" },
      { property: "og:description", content: "Dados cadastrais e parâmetros gerais da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConfiguracoesOficinaPage,
});

interface FormState {
  nome_oficina: string;
  cnpj: string;
  telefone: string;
  email: string;
  endereco: string;
  municipio: string;
  aliquota_iss: string;
}

const EMPTY: FormState = {
  nome_oficina: "",
  cnpj: "",
  telefone: "",
  email: "",
  endereco: "",
  municipio: "",
  aliquota_iss: "0",
};

function ConfiguracoesOficinaPage() {
  const { config, isLoading, update } = useConfigOficina();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [cpfObrigatorio, setCpfObrigatorio] = useState<boolean>(false);
  const [somenteAprovados, setSomenteAprovados] = useState<boolean>(false);
  const [fuso, setFuso] = useState<string>(FUSO_PADRAO);

  useEffect(() => {
    if (!config) return;
    const cfg = config as ConfigOficina & { cpf_cnpj_obrigatorio?: boolean };
    setForm({
      nome_oficina: config.nome_oficina ?? "",
      cnpj: config.cnpj ?? "",
      telefone: config.telefone ?? "",
      email: config.email ?? "",
      endereco: config.endereco ?? "",
      municipio: config.municipio ?? "",
      aliquota_iss: String(config.aliquota_iss ?? 0),
    });
    setCpfObrigatorio(cfg.cpf_cnpj_obrigatorio ?? false);
    setSomenteAprovados(Boolean(config.orcamento_somente_aprovados));
    setFuso(fusoEmpresa(config));
  }, [config]);

  const set = (key: keyof FormState, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.nome_oficina.trim()) {
      toast.error("Informe o nome da oficina.");
      return;
    }
    setSaving(true);
    try {
      await update({
        nome_oficina: form.nome_oficina.trim(),
        cnpj: form.cnpj || null,
        telefone: form.telefone || null,
        email: form.email || null,
        endereco: form.endereco || null,
        municipio: form.municipio || null,
        aliquota_iss: Number(form.aliquota_iss) || 0,
        cpf_cnpj_obrigatorio: cpfObrigatorio,
        orcamento_somente_aprovados: somenteAprovados,
        fuso_horario: fuso,
      } as Partial<ConfigOficina>);
      toast.success("Configurações salvas com sucesso");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configurações da oficina"
        description="Dados cadastrais e parâmetros gerais da oficina."
        breadcrumbs={[{ label: "Configurações" }, { label: "Oficina" }]}
      />

      {isLoading ? (
        <Skeleton className="h-96 rounded-xl bg-card" />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados cadastrais</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="nome_oficina">Nome da oficina *</Label>
                <Input
                  id="nome_oficina"
                  value={form.nome_oficina}
                  onChange={(e) => set("nome_oficina", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cnpj">CNPJ</Label>
                <Input
                  id="cnpj"
                  value={form.cnpj}
                  onChange={(e) => set("cnpj", maskCNPJ(e.target.value))}
                  placeholder="00.000.000/0000-00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="telefone">Telefone</Label>
                <Input
                  id="telefone"
                  value={form.telefone}
                  onChange={(e) => set("telefone", maskTelefone(e.target.value))}
                  placeholder="(00) 00000-0000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="municipio">Município</Label>
                <Input
                  id="municipio"
                  value={form.municipio}
                  onChange={(e) => set("municipio", e.target.value)}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="endereco">Endereço</Label>
                <Input
                  id="endereco"
                  value={form.endereco}
                  onChange={(e) => set("endereco", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="aliquota_iss">Alíquota ISS (%)</Label>
                <Input
                  id="aliquota_iss"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.aliquota_iss}
                  onChange={(e) => set("aliquota_iss", e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-4 sm:col-span-2">
                <div className="space-y-0.5">
                  <Label className="text-base">Exigir CPF / CNPJ no cadastro de clientes</Label>
                  <p className="text-sm text-muted-foreground">
                    Quando ativo, CPF é obrigatório para Pessoa Física e CNPJ para Pessoa Jurídica.
                  </p>
                </div>
                <Switch
                  checked={cpfObrigatorio}
                  onCheckedChange={setCpfObrigatorio}
                />
              </div>
              {/* configuração por empresa: dia e mês das métricas contados no fuso da oficina */}
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="cfg-fuso">Fuso horário da oficina</Label>
                <select id="cfg-fuso" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={fuso} onChange={(e) => setFuso(e.target.value)}>
                  {FUSOS_BR.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </select>
                <p className="text-xs text-muted-foreground">Usado para contar o dia e o mês nas métricas (CRM, pesquisa de satisfação).</p>
              </div>
              {/* FEAT-ORC-OS-001: regra do "Lançar na OS" dos orçamentos feitos a partir da OS */}
              <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4 sm:col-span-2">
                <div className="space-y-0.5">
                  <Label className="text-base" htmlFor="cfg-somente-aprovados">Orçamento da OS: lançar somente itens aprovados</Label>
                  <p className="text-sm text-muted-foreground">
                    Desligado (padrão): “Lançar na OS” leva todos os itens que não foram recusados e aprova os pendentes na hora.
                    Ligado: só entram os itens marcados como aprovados pelo cliente. Recusados nunca entram.
                  </p>
                </div>
                <Switch id="cfg-somente-aprovados" checked={somenteAprovados} onCheckedChange={setSomenteAprovados} />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                  {saving ? "Salvando..." : "Salvar alterações"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
