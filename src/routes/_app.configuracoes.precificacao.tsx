import { useEffect, useId, useState } from "react";
import type React from "react";
import { FATORES_PADRAO, TIPOS_VEICULO, fatorDoTipo, type TipoVeiculo } from "@/lib/tipoVeiculo";
import { COMPLEXIDADES_INFO, fatorComplexidade, type ConfigPreco } from "@/lib/precoServico";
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

// VEI-TIPO-001: ajuste de preço por tipo de veículo (no lugar de "fator diesel leve / linha leve / injeção diesel")
interface PrecoState {
  margem_lucro: number;
  fatores_tipo: Record<TipoVeiculo, number>;
  fatores_complexidade: Record<string, number>; // PRECO-001
  modo_preco_fixo: "todos" | "carro"; // PRECO-001
  limite_reaprovacao_percentual: number;
}

const DEFAULTS: PrecoState = {
  margem_lucro: 45,
  fatores_tipo: { ...FATORES_PADRAO },
  fatores_complexidade: Object.fromEntries(COMPLEXIDADES_INFO.map((c) => [c.id, c.padrao])),
  modo_preco_fixo: "todos",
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
      fatores_tipo: Object.fromEntries(TIPOS_VEICULO.map((t) => [t.id, fatorDoTipo(t.id, null, config.fatores_tipo)])) as Record<TipoVeiculo, number>,
      fatores_complexidade: Object.fromEntries(COMPLEXIDADES_INFO.map((c) => [c.id, fatorComplexidade(c.id, config as ConfigPreco)])),
      modo_preco_fixo: config.modo_preco_fixo === "carro" ? "carro" : "todos",
      limite_reaprovacao_percentual: Number(config.limite_reaprovacao_percentual ?? 20),
    });
  }, [config]);

  const set = (key: "margem_lucro" | "limite_reaprovacao_percentual", value: number) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const setCompl = (c: string, value: number) => setForm((prev) => ({ ...prev, fatores_complexidade: { ...prev.fatores_complexidade, [c]: value } }));
  const setFator = (tipo: TipoVeiculo, value: number) => setForm((prev) => ({ ...prev, fatores_tipo: { ...prev.fatores_tipo, [tipo]: value } }));

  const handleSave = async () => {
    setSaving(true);
    try {
      // fator_diesel_leve (legado) acompanha o de van para telas antigas que ainda o leiam
      await update({ ...form, fator_diesel_leve: form.fatores_tipo.van } as never);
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
        description="Margem de lucro, ajustes pela complexidade e pelo tipo de veículo, preço fixo e limite de reaprovação."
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
            <div className="space-y-3 rounded-lg border border-border p-3" data-testid="fatores-complexidade">
              <div>
                <p className="text-sm font-medium">Ajuste pela complexidade do serviço</p>
                <p className="text-xs text-muted-foreground">Serviço mais difícil (mais risco, ferramenta especial, técnico mais experiente) cobra mais pela mesma hora. A complexidade de cada serviço fica no catálogo.</p>
              </div>
              {COMPLEXIDADES_INFO.map((c) => (
                <SliderInput key={c.id} label={c.nome} value={form.fatores_complexidade[c.id] ?? c.padrao} min={0.8} max={2.5} step={0.05} onChange={(v) => setCompl(c.id, v)} />
              ))}
            </div>
            <div className="space-y-2 rounded-lg border border-border p-3" data-testid="modo-preco-fixo">
              <p className="text-sm font-medium">Serviços com preço fixo no catálogo</p>
              {([["todos", "O preço fixo vale igual para qualquer veículo", "Como é hoje. O ajuste por tipo e complexidade aparece só como sugestão no catálogo."],
                 ["carro", "O preço fixo é o do carro; os outros tipos recebem o ajuste", "Ex.: troca de embreagem R$ 400 no carro → R$ 500 na van (ajuste 1,25). Orçamentos novos de van e caminhão ficam mais caros."]] as const).map(([v, t, d]) => (
                <label key={v} className={`flex cursor-pointer gap-2 rounded-md border p-2 text-sm ${form.modo_preco_fixo === v ? "border-primary bg-primary/5" : ""}`}>
                  <input type="radio" name="modo_preco_fixo" className="mt-1" checked={form.modo_preco_fixo === v} onChange={() => setForm((p) => ({ ...p, modo_preco_fixo: v }))} data-testid={`modo-${v}`} />
                  <span><span className="font-medium">{t}</span><span className="block text-xs text-muted-foreground">{d}</span></span>
                </label>
              ))}
            </div>
            <div className="space-y-3 rounded-lg border border-border p-3" data-testid="fatores-tipo">
              <div>
                <p className="text-sm font-medium">Ajuste de preço por tipo de veículo</p>
                <p className="text-xs text-muted-foreground">Multiplica o tempo e o preço dos serviços conforme o tipo do veículo. 1,00 = sem ajuste; 1,25 = 25% a mais. Cada serviço pode ter um ajuste próprio no catálogo.</p>
              </div>
              {TIPOS_VEICULO.map((t) => (
                <SliderInput key={t.id} label={`${t.nome} (${t.exemplo})`} value={form.fatores_tipo[t.id]} min={0.5} max={2.5} step={0.05} onChange={(v) => setFator(t.id, v)} />
              ))}
            </div>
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
            {TIPOS_VEICULO.map((t) => (
              <PriceCard key={t.id} icon={<t.icone className={`size-4 ${t.cor}`} />} label={`Hora — ${t.nome}`}
                value={formatCurrency(base * form.fatores_tipo[t.id])} className="border-border bg-secondary/20" />
            ))}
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
  const idCampo = useId(); // A11Y-001: rótulo ligado ao campo e ao controle deslizante
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={idCampo}>{label}</Label>
        <div className="flex items-center gap-1">
          <Input
            id={idCampo}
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
        aria-label={label}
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
  icon: React.ReactNode;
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
