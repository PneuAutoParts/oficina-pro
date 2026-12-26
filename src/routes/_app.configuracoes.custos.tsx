import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { formatCurrency } from "@/lib/format";
import type { CustoItem } from "@/types/database";

export const Route = createFileRoute("/_app/configuracoes/custos")({
  head: () => ({
    meta: [
      { title: "Custos | OficinaCalc Pro" },
      { name: "description", content: "Custos fixos e variáveis da oficina." },
      { property: "og:title", content: "Custos | OficinaCalc Pro" },
      { property: "og:description", content: "Custos fixos e variáveis da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConfiguracoesCustosPage,
});

const slug = (nome: string) =>
  nome
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "") || `item_${Date.now()}`;

function CustoList({
  title,
  items,
  onChange,
}: {
  title: string;
  items: CustoItem[];
  onChange: (items: CustoItem[]) => void;
}) {
  const total = items.reduce((sum, item) => sum + (Number(item.valor) || 0), 0);

  const updateItem = (index: number, patch: Partial<CustoItem>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">{title}</CardTitle>
        <span className="text-sm font-semibold text-primary">{formatCurrency(total)}</span>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum item cadastrado.</p>
        )}
        {items.map((item, index) => (
          <div key={item.id || index} className="flex items-center gap-2">
            <Input
              value={item.nome}
              onChange={(e) => updateItem(index, { nome: e.target.value })}
              placeholder="Nome do custo"
              aria-label="Nome do custo"
            />
            <Input
              className="w-32"
              aria-label={`Valor de ${item.nome || "custo"}`}
              type="number"
              step="0.01"
              min="0"
              value={item.valor}
              onChange={(e) => updateItem(index, { valor: Number(e.target.value) })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remover ${item.nome}`}
              onClick={() => onChange(items.filter((_, i) => i !== index))}
            >
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...items, { id: `novo_${Date.now()}`, nome: "", valor: 0 }])}
        >
          <Plus className="mr-1 size-4" /> Adicionar
        </Button>
      </CardContent>
    </Card>
  );
}

export function ConfiguracoesCustosPage({ embutido = false }: { embutido?: boolean } = {}) { // CFG-HUB-002: também usada no assistente da hora técnica
  const { config, precificacao, isLoading, update } = useConfigOficina();
  const [fixos, setFixos] = useState<CustoItem[]>([]);
  const [variaveis, setVariaveis] = useState<CustoItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!config) return;
    setFixos(config.custos_fixos ?? []);
    setVariaveis(config.custos_variaveis ?? []);
  }, [config]);

  const normalize = (items: CustoItem[]) =>
    items
      .filter((item) => item.nome.trim())
      .map((item) => ({
        id: item.id?.startsWith("novo_") ? slug(item.nome) : item.id,
        nome: item.nome.trim(),
        valor: Number(item.valor) || 0,
      }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await update({
        custos_fixos: normalize(fixos),
        custos_variaveis: normalize(variaveis),
      });
      toast.success("Custos atualizados");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar custos");
    } finally {
      setSaving(false);
    }
  };

  const totalFixos = fixos.reduce((s, i) => s + (Number(i.valor) || 0), 0);
  const totalVariaveis = variaveis.reduce((s, i) => s + (Number(i.valor) || 0), 0);

  if (isLoading) return <Skeleton className="h-96 rounded-xl bg-card" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Custos"
        description="Custos fixos e variáveis usados no cálculo do custo hora técnica."
        breadcrumbs={embutido ? undefined : [{ label: "Configurações" }, { label: "Custos" }]}
        action={
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            {saving ? "Salvando..." : "Salvar custos"}
          </Button>
        }
      />

      <div className="hidden gap-4 lg:grid lg:grid-cols-2">
        <CustoList title="Custos fixos" items={fixos} onChange={setFixos} />
        <CustoList title="Custos variáveis" items={variaveis} onChange={setVariaveis} />
      </div>

      <Tabs defaultValue="fixos" className="lg:hidden">
        <TabsList className="w-full">
          <TabsTrigger value="fixos" className="flex-1">
            Fixos
          </TabsTrigger>
          <TabsTrigger value="variaveis" className="flex-1">
            Variáveis
          </TabsTrigger>
        </TabsList>
        <TabsContent value="fixos">
          <CustoList title="Custos fixos" items={fixos} onChange={setFixos} />
        </TabsContent>
        <TabsContent value="variaveis">
          <CustoList title="Custos variáveis" items={variaveis} onChange={setVariaveis} />
        </TabsContent>
      </Tabs>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Preview</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-4">
          <Preview label="Custos fixos" value={formatCurrency(totalFixos)} />
          <Preview label="Custos variáveis" value={formatCurrency(totalVariaveis)} />
          <Preview
            label="Custo pessoal"
            value={formatCurrency(precificacao?.custo_pessoal_total ?? 0)}
          />
          <Preview
            label="Custo hora técnica"
            value={formatCurrency(precificacao?.custo_hora ?? 0)}
            highlight
          />
        </CardContent>
      </Card>
    </div>
  );
}

function Preview({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-secondary/40 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-semibold ${highlight ? "text-primary" : ""}`}>{value}</p>
    </div>
  );
}
