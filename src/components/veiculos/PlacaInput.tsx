import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Search, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { maskPlaca } from "@/lib/masks";
import { isPlacaValida } from "@/lib/placa";
import { usePlacaCache, type PlacaCacheEntry } from "@/hooks/usePlacaCache";

interface PlacaInputProps {
  value: string;
  onChange: (placa: string) => void;
  onDados: (dados: PlacaCacheEntry) => void;
  disabled?: boolean;
}

export function PlacaInput({ value, onChange, onDados, disabled }: PlacaInputProps) {
  const { getCache, setCache } = usePlacaCache();
  const [status, setStatus] = useState<"idle" | "loading" | "found" | "notfound">("idle");
  const [mensagem, setMensagem] = useState("");

  const buscar = async (placa: string) => {
    if (!isPlacaValida(placa)) {
      setStatus("idle");
      setMensagem("");
      return;
    }

    const cached = getCache(placa);
    if (cached) {
      onDados(cached);
      setStatus("found");
      setMensagem(
        `Dados em cache: ${[cached.marca, cached.modelo, cached.ano].filter(Boolean).join(" ")}`,
      );
      return;
    }

    setStatus("loading");
    try {
      const { data } = await supabase
        .from("veiculos")
        .select("marca,modelo,ano,ano_modelo,cor,combustivel,categoria,chassi,renavam")
        .eq("placa", placa)
        .limit(1)
        .maybeSingle();

      if (data) {
        const dados = data as PlacaCacheEntry;
        setCache(placa, dados);
        onDados(dados);
        setStatus("found");
        setMensagem(
          `Dados encontrados: ${[dados.marca, dados.modelo, dados.ano].filter(Boolean).join(" ")}`,
        );
        return;
      }

      const { data: api, error } = await supabase.functions.invoke("consulta-placa", {
        body: { placa },
      });
      if (!error && api) {
        const dados = api as PlacaCacheEntry;
        setCache(placa, dados);
        onDados(dados);
        setStatus("found");
        setMensagem(
          `Dados encontrados: ${[dados.marca, dados.modelo, dados.ano].filter(Boolean).join(" ")}`,
        );
        return;
      }

      setStatus("notfound");
      setMensagem("Placa não encontrada — preencha manualmente.");
    } catch {
      setStatus("notfound");
      setMensagem("Consulta indisponível — preencha manualmente.");
    }
  };

  useEffect(() => {
    if (!value || !isPlacaValida(value)) {
      setStatus("idle");
      setMensagem("");
      return;
    }
    const id = setTimeout(() => void buscar(value), 500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="space-y-2">
      <Label htmlFor="placa">Placa *</Label>
      <div className="flex gap-2">
        <Input
          id="placa"
          value={value}
          disabled={disabled}
          placeholder="ABC1D23"
          onChange={(event) => onChange(maskPlaca(event.target.value))}
          className="font-mono tracking-widest uppercase"
          required
        />
        <Button type="button" variant="outline" aria-label="Buscar a placa" onClick={() => void buscar(value)} disabled={disabled}>
          {status === "loading" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Search className="size-4" />
          )}
          <span className="ml-2 hidden sm:inline">Buscar</span>
        </Button>
      </div>
      {value && !isPlacaValida(value) && (
        <p className="text-xs text-muted-foreground">Formato Mercosul (ABC1D23) ou antigo (ABC1234).</p>
      )}
      {status === "found" && (
        <p className="flex items-center gap-1 text-xs text-leve">
          <CheckCircle2 className="size-3" /> {mensagem}
        </p>
      )}
      {status === "notfound" && (
        <p className="flex items-center gap-1 text-xs text-diesel">
          <TriangleAlert className="size-3" /> {mensagem}
        </p>
      )}
    </div>
  );
}
