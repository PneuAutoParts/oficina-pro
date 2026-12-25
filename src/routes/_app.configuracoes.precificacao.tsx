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
import { Slider } from "@/components/ui/slider";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/_app/configuracoes/precificacao")({
  head: () => ({
    meta: [
      { title: "Precificação | OficinaCalc Pro" },
      { name: "description", content: "Margem de lucro e fatores de precificação por linha." },
      { property: "og:title", content: "Precificação | OficinaCalc Pro" },
      { property: "og:description", content: "Margem de lucro e fatores de precificação por linha." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConfiguracoesPrecificacaoPage,
});

interface PrecoState {
  margem_lucro: number;
  fator_diesel_leve: number;
  fator_linha_leve: number;
  fator_injecao_diesel: number;
  limite_reaprovacao_percentual: number;
}

const DEFAULTS: PrecoState = {
  margem_lucro: 45,
  fator_diesel_leve: 1.25,
  fator_linha_leve: 1,
  fator_injecao_diesel: 1.15,
  limite_reaprovacao_percentual: 20,
};

export function ConfiguracoesPrecificacaoPage({ embutido = false }: { embutido?: boolean } = {}) { // CFG-HUB-002: também usada no assistente da hora técnica
  const { config, precificacao, isLoading, update } = useConfigOficina();
  const [form, setForm] = useState<PrecoState>(DEFAULTS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!config) return;
    setForm({
      margem_lucro: Number(config.margem_lucro ?? 45),
      fator_diesel_leve: Number(config.fator_diesel_leve ?? 1.25),
      fator_linha_leve: Number(config.fator_linha_leve ?? 1),
      fator_injecao_diesel: Number(config.fator_injecao_diesel ?? 1.15),
      limite_reaprovacao_percentual: Number(config.limite_reaprovacao_percentual ?? 20),
    });
  }, [config]);

  const set = (key: keyof PrecoState, value: number) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await update(form);
      toast.success("Precificação atualizada");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const custoHora = precificacao?.custo_hora ?? 0;
  const base = custoHora / (1 - form.margem_lucro / 100 || 1);

  if (isLoading) return <Skeleton className="h-96 rounded-xl bg-card" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Precificação"
        description="Margem de lucro, fatores por linha e limite de reaprovação."
        breadcrumbs={embutido ? undefined : [{ label: "Configurações" }, { label: "Precificação" }]}
        action={
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Parâmetros</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <SliderInput
              label="Margem de lucro (%)"
              value={form.margem_lucro}
              min={10}
              max={100}
              step={1}
              suffix="%"
              onChange={(v) => set("margem_lucro", v)}
            />
            <SliderInput
              label="Fator Diesel Leve"
              value={form.fator_diesel_leve}
              min={1}
              max={2}
              step={0.05}
              onChange={(v) => set("fator_diesel_leve", v)}
            />
            <SliderInput
              label="Fator Linha Leve"
              value={form.fator_linha_leve}
              min={0.8}
              max={1.5}
              step={0.05}
              onChange={(v) => set("fator_linha_leve", v)}
            />
            <SliderInput
              label="Fator Injeção Diesel"
              value={form.fator_injecao_diesel}
              min={1}
              max={2}
              step={0.05}
              onChange={(v) => set("fator_injecao_diesel", v)}
            />
            <SliderInput
              label="Limite de reaprovação (%)"
              value={form.limite_reaprovacao_percentual}
              min={10}
              max={50}
              step={1}
              suffix="%"
              onChange={(v) => set("limite_reaprovacao_percentual", v)}
            />
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Preview em tempo real</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <PriceCard
              icon="💡"
              label="Custo real hora técnica"
              value={formatCurrency(custoHora)}
              className="border-border bg-secondary/40"
            />
            <PriceCard
              icon="📊"
              label="Preço venda base"
              value={formatCurrency(precificacao?.valor_venda_base ?? base)}
              className="border-primary/30 bg-primary/10 text-primary"
            />
            <PriceCard
              icon="🚐"
              label="Preço Diesel Leve"
              value={formatCurrency(base * form.fator_diesel_leve)}
              className="border-diesel/30 bg-diesel/10 text-diesel"
            />
            <PriceCard
              icon="🚗"
              label="Preço Linha Leve"
              value={formatCurrency(base * form.fator_linha_leve)}
              className="border-leve/30 bg-leve/10 text-leve"
            />
            <PriceCard
              icon="💉"
              label="Preço Injeção Diesel"
              value={formatCurrency(base * form.fator_injecao_diesel)}
              className="border-chart-4/30 bg-chart-4/10 text-chart-4"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SliderInput({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label>{label}</Label>
        <div className="flex items-center gap-1">
          <Input
            className="w-24"
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
          />
          {suffix && <span className="text-sm text-muted-foreground">{suffix}</span>}
        </div>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(values) => onChange(values[0] ?? min)}
      />
    </div>
  );
}

function PriceCard({
  icon,
  label,
  value,
  className,
}: {
  icon: string;
  label: string;
  value: string;
  className: string;
}) {
  return (
    <div className={`flex items-center justify-between rounded-lg border p-3 ${className}`}>
      <span className="flex items-center gap-2 text-sm">
        <span aria-hidden>{icon}</span>
        {label}
      </span>
      <span className="text-sm font-semibold">{value}</span>
    </div>
  );
}
