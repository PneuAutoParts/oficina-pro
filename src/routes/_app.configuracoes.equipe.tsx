import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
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

export const Route = createFileRoute("/_app/configuracoes/equipe")({
  head: () => ({
    meta: [
      { title: "Horas produtivas | OficinaCalc Pro" },
      { name: "description", content: "Parâmetros de equipe e horas produtivas da oficina." },
      { property: "og:title", content: "Equipe | OficinaCalc Pro" },
      { property: "og:description", content: "Parâmetros de equipe e horas produtivas da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConfiguracoesEquipePage,
});

interface EquipeState {
  num_mecanicos: number;
  salario_medio: number;
  encargos_percentual: number;
  beneficios_por_func: number;
  dias_uteis: number;
  horas_dia: number;
  eficiencia_percentual: number;
  absenteismo_percentual: number;
}

const DEFAULTS: EquipeState = {
  num_mecanicos: 1,
  salario_medio: 0,
  encargos_percentual: 0,
  beneficios_por_func: 0,
  dias_uteis: 22,
  horas_dia: 8,
  eficiencia_percentual: 75,
  absenteismo_percentual: 5,
};

export function ConfiguracoesEquipePage({ embutido = false }: { embutido?: boolean } = {}) {
  const { config, isLoading, update } = useConfigOficina();
  const [form, setForm] = useState<EquipeState>(DEFAULTS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!config) return;
    setForm({
      num_mecanicos: Number(config.num_mecanicos ?? 1),
      salario_medio: Number(config.salario_medio ?? 0),
      encargos_percentual: Number(config.encargos_percentual ?? 0),
      beneficios_por_func: Number(config.beneficios_por_func ?? 0),
      dias_uteis: Number(config.dias_uteis ?? 22),
      horas_dia: Number(config.horas_dia ?? 8),
      eficiencia_percentual: Number(config.eficiencia_percentual ?? 75),
      absenteismo_percentual: Number(config.absenteismo_percentual ?? 5),
    });
  }, [config]);

  const set = (key: keyof EquipeState, value: number) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const preview = useMemo(() => {
    const custoFunc =
      form.salario_medio * (1 + form.encargos_percentual / 100) + form.beneficios_por_func;
    const custoPessoal = custoFunc * form.num_mecanicos;
    const horas =
      form.num_mecanicos *
      form.dias_uteis *
      form.horas_dia *
      (form.eficiencia_percentual / 100) *
      (1 - form.absenteismo_percentual / 100);
    return { custoFunc, custoPessoal, horas };
  }, [form]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await update(form);
      toast.success("Configurações da equipe salvas");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) return <Skeleton className="h-96 rounded-xl bg-card" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Horas produtivas"
        description="Quantos mecânicos, quantos dias e horas por dia, e a eficiência: dá as horas que a oficina tem para vender no mês."
        breadcrumbs={embutido ? undefined : [{ label: "Configurações" }, { label: "Horas produtivas" }]}
        action={
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        }
      />

      {!embutido && (
        <Link to="/configuracoes/usuarios" className="block rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground hover:bg-muted" data-testid="equipe-link-usuarios">
          Procurando <b className="text-foreground">usuários e permissões</b>? Agora ficam numa tela própria: <span className="text-primary underline">Configurações → Usuários e permissões</span>.
        </Link>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Parâmetros</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <NumberField
              id="num_mecanicos"
              label="Nº de mecânicos"
              value={form.num_mecanicos}
              min={1}
              step={1}
              onChange={(v) => set("num_mecanicos", v)}
            />
            <NumberField
              id="salario_medio"
              label="Salário médio (R$)"
              value={form.salario_medio}
              step={50}
              onChange={(v) => set("salario_medio", v)}
            />
            <NumberField
              id="encargos_percentual"
              label="Encargos (%)"
              value={form.encargos_percentual}
              step={1}
              onChange={(v) => set("encargos_percentual", v)}
            />
            <NumberField
              id="beneficios_por_func"
              label="Benefícios por funcionário (R$)"
              value={form.beneficios_por_func}
              step={10}
              onChange={(v) => set("beneficios_por_func", v)}
            />
            <NumberField
              id="dias_uteis"
              label="Dias úteis no mês"
              value={form.dias_uteis}
              min={1}
              step={1}
              onChange={(v) => set("dias_uteis", v)}
            />
            <NumberField
              id="horas_dia"
              label="Horas por dia"
              value={form.horas_dia}
              min={1}
              step={1}
              onChange={(v) => set("horas_dia", v)}
            />
            <SliderField
              label="Eficiência produtiva"
              value={form.eficiencia_percentual}
              max={100}
              onChange={(v) => set("eficiencia_percentual", v)}
            />
            <SliderField
              label="Absenteísmo"
              value={form.absenteismo_percentual}
              max={20}
              onChange={(v) => set("absenteismo_percentual", v)}
            />
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Preview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <PreviewRow label="Custo por funcionário" value={formatCurrency(preview.custoFunc)} />
            <PreviewRow label="Custo pessoal total" value={formatCurrency(preview.custoPessoal)} />
            <PreviewRow
              label="Horas produtivas / mês"
              value={`${preview.horas.toFixed(2)} h`}
              highlight
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
  step = 1,
  min = 0,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        step={step}
        min={min}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

function SliderField({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <span className="text-sm font-medium text-primary">{value}%</span>
      </div>
      <Slider
        aria-label={label}
        value={[value]}
        max={max}
        min={0}
        step={1}
        onValueChange={(values) => onChange(values[0] ?? 0)}
      />
    </div>
  );
}

function PreviewRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-secondary/40 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-semibold ${highlight ? "text-primary" : ""}`}>{value}</p>
    </div>
  );
}
