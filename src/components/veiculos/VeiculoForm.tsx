import { useState } from "react";
import { fetchAll } from "@/lib/fetchAll";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { PlacaInput } from "@/components/veiculos/PlacaInput";
import { VeiculoBadge } from "@/components/shared/VeiculoBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase";
import { maskPlaca } from "@/lib/masks";
import { CATEGORIAS_VEICULO, COMBUSTIVEIS, categoriaVeiculoLabel, detectDieselLeve, isPlacaValida, titleCase } from "@/lib/placa";
import type { Cliente, Veiculo } from "@/types/database";
import type { PlacaCacheEntry } from "@/hooks/usePlacaCache";

type Values = Partial<Veiculo>;

export function VeiculoForm({
  veiculo,
  clienteId,
}: {
  veiculo?: Veiculo;
  clienteId?: string | undefined;
}) {
  const navigate = useNavigate();
  const [values, setValues] = useState<Values>({
    placa: "",
    is_diesel_leve: false,
    cliente_id: clienteId ?? null,
    ...(veiculo ?? {}),
  });
  const [saving, setSaving] = useState(false);
  const [autoDetectado, setAutoDetectado] = useState(false);
  const [clientePopoverOpen, setClientePopoverOpen] = useState(false);

  const clientes = useQuery({
    queryKey: ["clientes", "select"],
    queryFn: async () => {
      const data = await fetchAll((de, ate) =>
        supabase.from("clientes").select("id,nome,cpf_cnpj").eq("ativo", true).order("nome").order("id").range(de, ate),
      );
      return data as Pick<Cliente, "id" | "nome" | "cpf_cnpj">[];
    },
  });

  const set = (patch: Values) =>
    setValues((prev) => {
      const next = { ...prev, ...patch };
      if ("combustivel" in patch || "modelo" in patch) {
        const detectado = detectDieselLeve(next.combustivel ?? null, next.modelo ?? null);
        if (detectado && !next.is_diesel_leve) {
          next.is_diesel_leve = true;
          setAutoDetectado(true);
        }
      }
      return next;
    });

  const aplicarDados = (dados: PlacaCacheEntry) => {
    setValues((prev) => {
      const next: Values = {
        ...prev,
        marca: dados.marca ?? prev.marca ?? null,
        modelo: dados.modelo ?? prev.modelo ?? null,
        ano: dados.ano ?? prev.ano ?? null,
        ano_modelo: dados.ano_modelo ?? prev.ano_modelo ?? null,
        cor: dados.cor ?? prev.cor ?? null,
        combustivel: dados.combustivel ?? prev.combustivel ?? null,
        categoria: dados.categoria ?? prev.categoria ?? null,
        chassi: dados.chassi ?? prev.chassi ?? null,
        renavam: dados.renavam ?? prev.renavam ?? null,
        dados_api: dados as unknown as Record<string, unknown>,
      };
      if (detectDieselLeve(next.combustivel ?? null, next.modelo ?? null)) {
        next.is_diesel_leve = true;
        setAutoDetectado(true);
      }
      return next;
    });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const placa = maskPlaca(values.placa ?? "");
    if (!isPlacaValida(placa)) { toast.error("Informe uma placa válida."); return; }

    setSaving(true);
    try {
      const payload = { ...values, placa, ativo: veiculo?.ativo ?? true } as never;
      if (veiculo) {
        const { error } = await supabase.from("veiculos").update(payload).eq("id", veiculo.id);
        if (error) throw new Error(error.message);
        toast.success("Veículo atualizado.");
        await navigate({ to: "/veiculos/$id", params: { id: veiculo.id } });
      } else {
        const { data, error } = await supabase
          .from("veiculos")
          .insert(payload)
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        toast.success("Veículo cadastrado.");
        await navigate({ to: "/veiculos/$id", params: { id: (data as { id: string }).id } });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar veículo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Identificação</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <PlacaInput
              value={values.placa ?? ""}
              onChange={(placa) => set({ placa })}
              onDados={aplicarDados}
            />
          </div>
          <div className="flex items-end">
            {values.is_diesel_leve && (
              <VeiculoBadge
                tipo="diesel_leve"
                {...(autoDetectado ? { className: "animate-pulse" } : {})}
              />
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="marca">Marca</Label>
            <Input
              id="marca"
              value={values.marca ?? ""}
              onChange={(e) => set({ marca: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="modelo">Modelo</Label>
            <Input
              id="modelo"
              value={values.modelo ?? ""}
              onChange={(e) => set({ modelo: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cor">Cor</Label>
            <Input
              id="cor"
              value={values.cor ?? ""}
              onChange={(e) => set({ cor: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ano">Ano fabricação</Label>
            <Input
              id="ano"
              type="number"
              value={values.ano ?? ""}
              onChange={(e) => set({ ano: e.target.value ? Number(e.target.value) : null })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ano_modelo">Ano modelo</Label>
            <Input
              id="ano_modelo"
              type="number"
              value={values.ano_modelo ?? ""}
              onChange={(e) => set({ ano_modelo: e.target.value ? Number(e.target.value) : null })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="km">Quilometragem</Label>
            <Input
              id="km"
              type="number"
              value={values.quilometragem ?? ""}
              onChange={(e) =>
                set({ quilometragem: e.target.value ? Number(e.target.value) : null })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>Combustível</Label>
            <Select
              value={values.combustivel ?? ""}
              onValueChange={(value) => set({ combustivel: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {COMBUSTIVEIS.map((item) => (
                  <SelectItem key={item} value={item}>
                    {categoriaVeiculoLabel(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Categoria</Label>
            <Select
              value={values.categoria ?? ""}
              onValueChange={(value) => set({ categoria: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIAS_VEICULO.map((item) => (
                  <SelectItem key={item} value={item}>
                    {categoriaVeiculoLabel(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Cliente</Label>
            <Popover open={clientePopoverOpen} onOpenChange={setClientePopoverOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={clientePopoverOpen}
                  className="w-full justify-between font-normal"
                >
                  {values.cliente_id
                    ? (clientes.data ?? []).find((c) => c.id === values.cliente_id)?.nome ?? "Selecione o cliente"
                    : "Selecione o cliente"}
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command>
                  <CommandInput placeholder="Buscar por nome ou CPF..." />
                  <CommandList>
                    <CommandEmpty>Nenhum cliente encontrado.</CommandEmpty>
                    <CommandGroup>
                      {(clientes.data ?? []).map((cliente) => (
                        <CommandItem
                          key={cliente.id}
                          value={`${cliente.nome} ${cliente.cpf_cnpj ?? ""}`}
                          onSelect={() => {
                            set({ cliente_id: cliente.id });
                            setClientePopoverOpen(false);
                          }}
                        >
                          <Check
                            className={cn("mr-2 size-4", values.cliente_id === cliente.id ? "opacity-100" : "opacity-0")}
                          />
                          <div>
                            <p className="text-sm">{cliente.nome}</p>
                            {cliente.cpf_cnpj && <p className="text-xs text-muted-foreground">{cliente.cpf_cnpj}</p>}
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-2">
            <Label htmlFor="renavam">RENAVAM</Label>
            <Input
              id="renavam"
              value={values.renavam ?? ""}
              onChange={(e) => set({ renavam: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="chassi">Chassi</Label>
            <Input
              id="chassi"
              value={values.chassi ?? ""}
              onChange={(e) => set({ chassi: e.target.value.toUpperCase() })}
            />
          </div>
          <div className="flex items-center gap-3 sm:col-span-1">
            <Switch
              id="diesel"
              checked={Boolean(values.is_diesel_leve)}
              onCheckedChange={(checked) => {
                setAutoDetectado(false);
                set({ is_diesel_leve: checked });
              }}
            />
            <Label htmlFor="diesel">Diesel leve</Label>
          </div>
          <div className="space-y-2 sm:col-span-3">
            <Label htmlFor="obs">Observações</Label>
            <Textarea
              id="obs"
              rows={3}
              value={values.observacoes ?? ""}
              onChange={(e) => set({ observacoes: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
          {saving ? "Salvando..." : "Salvar veículo"}
        </Button>
        <Button type="button" variant="outline" onClick={() => navigate({ to: "/veiculos" })}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
