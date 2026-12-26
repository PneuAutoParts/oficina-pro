import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase";
import { maskCEP, maskDocumento, maskTelefone, UFS } from "@/lib/masks";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { buscarCep, documentoValido } from "@/lib/documento";
import { BotaoBuscarCnpj, mesclarCnpj } from "@/components/shared/BotaoBuscarCnpj";
import { onlyDigits } from "@/lib/masks";
import type { Cliente, ConfigOficina, TipoPessoa } from "@/types/database";

export type ClienteFormValues = Partial<Cliente>;

const empty: ClienteFormValues = {
  nome: "",
  tipo_pessoa: "fisica",
  cpf_cnpj: "",
  telefone: "",
  telefone2: "",
  email: "",
  endereco: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  cep: "",
  observacoes: "",
};

export function ClienteForm({ cliente }: { cliente?: Cliente }) {
  const navigate = useNavigate();
  const [values, setValues] = useState<ClienteFormValues>({ ...empty, ...(cliente ?? {}) });
  const [saving, setSaving] = useState(false);
  const { config } = useConfigOficina();

  const set = (patch: ClienteFormValues) => setValues((prev) => ({ ...prev, ...patch }));
  const tipo = (values.tipo_pessoa ?? "fisica") as TipoPessoa;
  const docCompleto = onlyDigits(values.cpf_cnpj ?? "").length >= (tipo === "juridica" ? 14 : 11);
  const docInvalido = !!values.cpf_cnpj && !documentoValido(values.cpf_cnpj, tipo);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!values.nome?.trim()) { toast.error("Informe o nome / razão social."); return; }
    if (!values.telefone?.trim()) { toast.error("Informe o telefone."); return; }
    const obrigatorio = (config as ConfigOficina & { cpf_cnpj_obrigatorio?: boolean })?.cpf_cnpj_obrigatorio;
    if (obrigatorio && !values.cpf_cnpj?.trim()) { toast.error("CPF/CNPJ é obrigatório."); return; }
    // CLI-01: número novo precisa ser válido (igual ao cadastro rápido). Cliente antigo com documento inválido
    // continua podendo ser editado sem mexer no número — nunca trava o cadastro existente.
    if (docInvalido && onlyDigits(values.cpf_cnpj ?? "") !== onlyDigits(cliente?.cpf_cnpj ?? "")) {
      toast.error(`${tipo === "juridica" ? "CNPJ" : "CPF"} inválido: confira os números.`); return;
    }

    setSaving(true);
    try {
      const payload = {
        ...values,
        nome: values.nome.trim(),
        ativo: cliente?.ativo ?? true,
      } as never;

      if (cliente) {
        const { error } = await supabase.from("clientes").update(payload).eq("id", cliente.id);
        if (error) throw new Error(error.message);
        toast.success("Cliente atualizado.");
        await navigate({ to: "/clientes/$id", params: { id: cliente.id } });
      } else {
        const { data, error } = await supabase
          .from("clientes")
          .insert(payload)
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        toast.success("Cliente cadastrado.");
        await navigate({ to: "/clientes/$id", params: { id: (data as { id: string }).id } });
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      // Erro de unicidade Postgres (CPF/CNPJ já cadastrado)
      if (msg.includes("23505") || msg.includes("unique") || msg.toLowerCase().includes("clientes_cpf_cnpj")) {
        // Buscar o cliente existente com esse CPF/CNPJ para montar o link
        const { data: existente } = await supabase
          .from("clientes")
          .select("id, nome")
          .eq("cpf_cnpj", values.cpf_cnpj ?? "")
          .maybeSingle() as { data: { id: string; nome: string } | null };
        if (existente) {
          toast.error(`CPF/CNPJ já cadastrado para "${existente.nome}".`, {
            action: {
              label: "Ver cliente",
              onClick: () => navigate({ to: "/clientes/$id", params: { id: existente.id } }),
            },
            duration: 8000,
          });
        } else {
          toast.error("CPF/CNPJ já cadastrado para outro cliente.");
        }
      } else {
        toast.error(msg || "Erro ao salvar cliente.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dados principais</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label>Tipo de pessoa</Label>
            <RadioGroup
              className="flex gap-6"
              value={tipo}
              onValueChange={(value) => set({ tipo_pessoa: value as TipoPessoa, cpf_cnpj: "" })}
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="fisica" id="pf" />
                <Label htmlFor="pf">Pessoa Física</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="juridica" id="pj" />
                <Label htmlFor="pj">Pessoa Jurídica</Label>
              </div>
            </RadioGroup>
          </div>

          <div className="space-y-2">
            <Label htmlFor="nome">{tipo === "fisica" ? "Nome" : "Razão social"} *</Label>
            <Input
              id="nome"
              value={values.nome ?? ""}
              onChange={(e) => set({ nome: e.target.value })}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="doc">{tipo === "fisica" ? "CPF" : "CNPJ"}</Label>
            <div className="flex gap-2">
              <Input
                id="doc"
                value={values.cpf_cnpj ?? ""}
                onChange={(e) => set({ cpf_cnpj: maskDocumento(e.target.value, tipo) })}
                aria-invalid={docCompleto && docInvalido}
                aria-describedby={docCompleto && docInvalido ? "doc-invalido" : undefined}
                className={docCompleto && docInvalido ? "border-danger-strong" : undefined}
              />
              {/* INT-002: dados da Receita pelo CNPJ (plano Completo) */}
              {tipo === "juridica" && <BotaoBuscarCnpj cnpj={values.cpf_cnpj ?? ""} onDados={(d) => setValues((prev) => mesclarCnpj(prev as Record<string, unknown>, d, maskTelefone, maskCEP) as typeof prev)} />}
            </div>
            {docCompleto && docInvalido && <p id="doc-invalido" className="text-xs text-danger" data-testid="cli-doc-invalido">Número inválido: confira os dígitos.</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="telefone">Telefone *</Label>
            <Input
              id="telefone"
              value={values.telefone ?? ""}
              onChange={(e) => set({ telefone: maskTelefone(e.target.value) })}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="telefone2">Telefone 2</Label>
            <Input
              id="telefone2"
              value={values.telefone2 ?? ""}
              onChange={(e) => set({ telefone2: maskTelefone(e.target.value) })}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              value={values.email ?? ""}
              onChange={(e) => set({ email: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Endereço</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="cep">CEP</Label>
            <Input
              id="cep"
              value={values.cep ?? ""}
              onChange={(e) => set({ cep: maskCEP(e.target.value) })}
              onBlur={async (e) => { // INT-002: endereço pelo CEP (ViaCEP, grátis, todos os planos); só preenche o que está vazio
                if (onlyDigits(e.target.value).length !== 8) return;
                const end = await buscarCep(e.target.value);
                if (!end) { toast.info("CEP não encontrado: preencha o endereço à mão."); return; }
                setValues((p) => ({ ...p, endereco: p.endereco || end.endereco, bairro: p.bairro || end.bairro, cidade: p.cidade || end.cidade, uf: p.uf || end.uf }));
              }}
              data-testid="cliente-cep"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="endereco">Logradouro</Label>
            <Input
              id="endereco"
              value={values.endereco ?? ""}
              onChange={(e) => set({ endereco: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="numero">Número</Label>
            <Input
              id="numero"
              value={values.numero ?? ""}
              onChange={(e) => set({ numero: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="complemento">Complemento</Label>
            <Input
              id="complemento"
              value={values.complemento ?? ""}
              onChange={(e) => set({ complemento: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bairro">Bairro</Label>
            <Input
              id="bairro"
              value={values.bairro ?? ""}
              onChange={(e) => set({ bairro: e.target.value })}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="cidade">Cidade</Label>
            <Input
              id="cidade"
              value={values.cidade ?? ""}
              onChange={(e) => set({ cidade: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>UF</Label>
            <Select value={values.uf ?? ""} onValueChange={(value) => set({ uf: value })}>
              <SelectTrigger>
                <SelectValue placeholder="UF" />
              </SelectTrigger>
              <SelectContent>
                {UFS.map((uf) => (
                  <SelectItem key={uf} value={uf}>
                    {uf}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-3">
            <Label htmlFor="observacoes">Observações</Label>
            <Textarea
              id="observacoes"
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
          {saving ? "Salvando..." : "Salvar cliente"}
        </Button>
        <Button type="button" variant="outline" onClick={() => navigate({ to: "/clientes" })}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
