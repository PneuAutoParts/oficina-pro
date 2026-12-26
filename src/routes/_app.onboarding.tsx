import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Building2, Users, DollarSign, CheckCircle, ChevronRight, ChevronLeft, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/onboarding")({
  head: () => ({ meta: [{ title: "Configuração Inicial | OficinaCalc Pro" }] }),
  component: OnboardingPage,
});

const STEPS = [
  { id: 1, titulo: "Sua Oficina", icon: Building2, desc: "Dados básicos da oficina" },
  { id: 2, titulo: "Equipe", icon: Users, desc: "Composição da equipe técnica" },
  { id: 3, titulo: "Custos", icon: DollarSign, desc: "Custos mensais operacionais" },
  { id: 4, titulo: "Pronto!", icon: CheckCircle, desc: "Configuração concluída" },
];

const UFS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"];

function StepIndicator({ step, total }: { step: number; total: number }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className={`h-2 rounded-full transition-all duration-300 ${
          i + 1 === step ? "w-8 bg-primary" :
          i + 1 < step ? "w-2 bg-success-strong" : "w-2 bg-muted"
        }`} />
      ))}
    </div>
  );
}

function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [salvando, setSalvando] = useState(false);

  // Step 1 — Oficina
  const [nomeOficina, setNomeOficina] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [telefone, setTelefone] = useState("");
  const [cidade, setCidade] = useState("");
  const [uf, setUf] = useState("SP");
  // MT-001: oficina nova já vem com o nome cadastrado na plataforma
  const { perfil } = useAuth();
  const nomeEmpresa = (perfil as { empresas?: { nome?: string } | null } | null)?.empresas?.nome ?? "";
  useEffect(() => { if (nomeEmpresa) setNomeOficina((n) => n || nomeEmpresa); }, [nomeEmpresa]);

  // Step 2 — Equipe
  const [numMecanicos, setNumMecanicos] = useState(2);
  const [salarioMedio, setSalarioMedio] = useState(2800);
  const [encargos, setEncargos] = useState(40);
  const [beneficios, setBeneficios] = useState(400);
  const [diasUteis, setDiasUteis] = useState(22);
  const [horasDia, setHorasDia] = useState(8);
  const [eficiencia, setEficiencia] = useState(75);

  // Step 3 — Custos
  const [aluguel, setAluguel] = useState(3500);
  const [energia, setEnergia] = useState(800);
  const [agua, setAgua] = useState(150);
  const [internet, setInternet] = useState(150);
  const [contabilidade, setContabilidade] = useState(600);
  const [margemLucro, setMargemLucro] = useState(45);
  const [fatorDiesel, setFatorDiesel] = useState(1.25);

  const avancar = () => { if (step < 4) setStep((s) => s + 1); };
  const voltar = () => { if (step > 1) setStep((s) => s - 1); };

  const handleConcluir = async () => {
    setSalvando(true);
    try {
      const custosFixos = [
        { nome: "Aluguel", valor: aluguel },
        { nome: "Energia Elétrica", valor: energia },
        { nome: "Água", valor: agua },
        { nome: "Internet/Telefone", valor: internet },
        { nome: "Contabilidade", valor: contabilidade },
      ];
      const custosVariaveis = [
        { nome: "Material de Consumo", valor: 800 },
        { nome: "EPIs", valor: 300 },
        { nome: "Marketing", valor: 400 },
      ];

      // Upsert config_oficina
      // MT-001: só a configuração da filial do usuário (nunca a de outra unidade)
      const filialAtual = (perfil as { filial_id?: string | null } | null)?.filial_id;
      if (!filialAtual) throw new Error("Seu usuário não está ligado a uma unidade. Fale com o administrador.");
      const { data: existing } = await supabase.from("config_oficina").select("id").eq("filial_id", filialAtual).limit(1).maybeSingle();

      const payload = {
        nome_oficina: nomeOficina.trim() || "Minha Oficina",
        cnpj: cnpj.trim() || null,
        custos_fixos: custosFixos,
        custos_variaveis: custosVariaveis,
        num_mecanicos: numMecanicos,
        salario_medio: salarioMedio,
        encargos_percentual: encargos,
        beneficios_por_func: beneficios,
        dias_uteis: diasUteis,
        horas_dia: horasDia,
        eficiencia_percentual: eficiencia,
        absenteismo_percentual: 5,
        margem_lucro: margemLucro,
        fator_diesel_leve: fatorDiesel,
        fator_linha_leve: 1.00,
        fator_injecao_diesel: 1.15,
        updated_at: new Date().toISOString(),
      };

      const { error: errSalvar } = existing?.id
        ? await supabase.from("config_oficina").update(payload as never).eq("id", existing.id)
        : await supabase.from("config_oficina").insert(payload as never);
      if (errSalvar) throw new Error(errSalvar.message);

      // atualiza o cache para o redirect de onboarding do AppLayout não voltar para cá
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["config_oficina"] }),
        queryClient.invalidateQueries({ queryKey: ["precificacao"] }),
      ]);
      toast.success("Oficina configurada com sucesso!");
      navigate({ to: "/dashboard" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar configuração");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center size-14 rounded-2xl bg-primary/10 mb-4">
            <Wrench className="size-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">OficinaCalc Pro</h1>
          <p className="text-muted-foreground mt-1">Vamos configurar sua oficina em 3 passos simples</p>
        </div>

        <StepIndicator step={step} total={4} />

        {/* Step 1 — Oficina */}
        {step === 1 && (
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center gap-3 mb-2">
                <Building2 className="size-5 text-primary" />
                <h2 className="text-lg font-semibold">Dados da Oficina</h2>
              </div>
              <div className="space-y-1.5">
                <Label>Nome da oficina *</Label>
                <Input value={nomeOficina} onChange={(e) => setNomeOficina(e.target.value)}
                  placeholder="Ex: Auto Diesel Garcia" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>CNPJ</Label>
                  <Input value={cnpj} onChange={(e) => setCnpj(e.target.value)} placeholder="00.000.000/0001-00" />
                </div>
                <div className="space-y-1.5">
                  <Label>Telefone</Label>
                  <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(11) 9999-9999" />
                </div>
                <div className="space-y-1.5">
                  <Label>Cidade</Label>
                  <Input value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="São Paulo" />
                </div>
                <div className="space-y-1.5">
                  <Label>UF</Label>
                  <Select value={uf} onValueChange={setUf}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {UFS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button className="w-full mt-2" onClick={avancar} disabled={!nomeOficina.trim()}>
                Continuar <ChevronRight className="ml-2 size-4" />
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Step 2 — Equipe */}
        {step === 2 && (
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center gap-3 mb-2">
                <Users className="size-5 text-primary" />
                <h2 className="text-lg font-semibold">Composição da Equipe</h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Esses dados calculam o custo real da sua hora técnica.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Nº de Mecânicos", value: numMecanicos, set: setNumMecanicos, min: 1, step: 1 },
                  { label: "Salário Médio (R$)", value: salarioMedio, set: setSalarioMedio, min: 0, step: 100 },
                  { label: "Encargos (%)", value: encargos, set: setEncargos, min: 0, step: 1 },
                  { label: "Benefícios/funcionário (R$)", value: beneficios, set: setBeneficios, min: 0, step: 50 },
                  { label: "Dias úteis/mês", value: diasUteis, set: setDiasUteis, min: 1, step: 1 },
                  { label: "Horas/dia", value: horasDia, set: setHorasDia, min: 1, step: 1 },
                  { label: "Eficiência produtiva (%)", value: eficiencia, set: setEficiencia, min: 1, step: 5 },
                ].map((f) => (
                  <div key={f.label} className={f.label.length > 20 ? "col-span-2" : ""}>
                    <div className="space-y-1.5">
                      <Label className="text-xs">{f.label}</Label>
                      <Input type="number" min={f.min} step={f.step} value={f.value}
                        onChange={(e) => f.set(Number(e.target.value))} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 mt-2">
                <Button variant="outline" className="flex-1" onClick={voltar}>
                  <ChevronLeft className="mr-2 size-4" /> Voltar
                </Button>
                <Button className="flex-1" onClick={avancar}>
                  Continuar <ChevronRight className="ml-2 size-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3 — Custos */}
        {step === 3 && (
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center gap-3 mb-2">
                <DollarSign className="size-5 text-primary" />
                <h2 className="text-lg font-semibold">Custos Mensais</h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Valores mensais fixos. Você pode ajustar depois em Configurações.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Aluguel (R$)", value: aluguel, set: setAluguel },
                  { label: "Energia (R$)", value: energia, set: setEnergia },
                  { label: "Água (R$)", value: agua, set: setAgua },
                  { label: "Internet (R$)", value: internet, set: setInternet },
                  { label: "Contabilidade (R$)", value: contabilidade, set: setContabilidade },
                ].map((f) => (
                  <div key={f.label} className="space-y-1.5">
                    <Label className="text-xs">{f.label}</Label>
                    <Input type="number" min={0} step={50} value={f.value}
                      onChange={(e) => f.set(Number(e.target.value))} />
                  </div>
                ))}
              </div>
              <div className="border-t border-border pt-3 space-y-3">
                <p className="text-xs font-medium text-muted-foreground">Precificação</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Margem de Lucro (%)</Label>
                    <Input type="number" min={5} max={100} step={1} value={margemLucro}
                      onChange={(e) => setMargemLucro(Number(e.target.value))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Fator Diesel Leve 🚐</Label>
                    <Input type="number" min={1} max={2} step={0.05} value={fatorDiesel}
                      onChange={(e) => setFatorDiesel(Number(e.target.value))} />
                  </div>
                </div>
              </div>
              <div className="flex gap-2 mt-2">
                <Button variant="outline" className="flex-1" onClick={voltar}>
                  <ChevronLeft className="mr-2 size-4" /> Voltar
                </Button>
                <Button className="flex-1" onClick={avancar}>
                  Continuar <ChevronRight className="ml-2 size-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4 — Concluído */}
        {step === 4 && (
          <Card>
            <CardContent className="pt-8 pb-6 text-center space-y-6">
              <div className="inline-flex items-center justify-center size-16 rounded-full bg-success-strong/10 mb-2">
                <CheckCircle className="size-9 text-success" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Tudo pronto!</h2>
                <p className="text-muted-foreground mt-2 text-sm">
                  <strong>{nomeOficina}</strong> está configurada. O sistema já calculou o custo real da sua hora técnica com base nos dados informados.
                </p>
              </div>
              <div className="rounded-lg bg-muted/40 p-4 text-sm text-left space-y-2">
                <p className="font-medium">O que você pode fazer agora:</p>
                <ul className="space-y-1 text-muted-foreground">
                  <li>✅ Cadastrar clientes e veículos</li>
                  <li>✅ Criar seu catálogo de serviços</li>
                  <li>✅ Emitir orçamentos e OS</li>
                  <li>✅ Acompanhar o financeiro no Dashboard</li>
                </ul>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={voltar} disabled={salvando}>
                  <ChevronLeft className="mr-2 size-4" /> Revisar
                </Button>
                <Button className="flex-1 bg-success-solid hover:bg-emerald-700" onClick={handleConcluir} disabled={salvando}>
                  {salvando ? "Salvando..." : "Ir para o Dashboard"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
