import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, KeyRound, Loader2, UserPlus } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { ROLES, ROLE_LABEL } from "@/lib/permissoes";
import type { UserRole } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_app/configuracoes/equipe")({
  head: () => ({
    meta: [
      { title: "Equipe | OficinaCalc Pro" },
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

function ConfiguracoesEquipePage() {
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
        title="Equipe"
        description="Dimensionamento da equipe técnica e cálculo de horas produtivas."
        breadcrumbs={[{ label: "Configurações" }, { label: "Equipe" }]}
        action={
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        }
      />

      <UsuariosCard />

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

// ─── INF-001: usuários e permissões ───────────────────────────────────────────
interface UsuarioLinha {
  perfil_id: string;
  user_id: string;
  email: string;
  role: UserRole;
  filial_id: string | null;
  filial_nome: string | null;
  ativo: boolean;
  ultimo_acesso: string | null;
}

// Erros da Edge Function vêm no corpo JSON ({ erro })
async function chamarAdminUsuarios(body: Record<string, unknown>): Promise<{ senha_temporaria?: string }> {
  const { data, error } = await supabase.functions.invoke("admin-usuarios", { body });
  if (error) {
    const contexto = (error as { context?: Response }).context;
    const detalhe = contexto ? await contexto.json().catch(() => null) : null;
    throw new Error((detalhe as { erro?: string } | null)?.erro ?? error.message);
  }
  return data as { senha_temporaria?: string };
}

const fmtAcesso = (d: string | null) => (d ? new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Nunca");

function UsuariosCard() {
  const { role, user } = useAuth();
  const queryClient = useQueryClient();
  const podeEditar = role === "super_admin";
  const [novo, setNovo] = useState<{ email: string; role: UserRole; filial_id: string } | null>(null);
  const [processando, setProcessando] = useState<string | null>(null);
  const [senhaGerada, setSenhaGerada] = useState<{ email: string; senha: string } | null>(null);

  const usuarios = useQuery({
    queryKey: ["usuarios-empresa"],
    enabled: role === "super_admin" || role === "gerencial",
    queryFn: async () => {
      const { data, error } = await supabase.rpc("listar_usuarios_empresa" as never);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as UsuarioLinha[];
    },
  });
  const filiais = useQuery({
    queryKey: ["filiais"],
    enabled: role === "super_admin" || role === "gerencial",
    queryFn: async () => {
      const { data, error } = await supabase.from("filiais" as never).select("id,nome").eq("ativo", true).order("nome");
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as Array<{ id: string; nome: string }>;
    },
  });

  if (role !== "super_admin" && role !== "gerencial") return null;

  const atualizarPerfil = async (linha: UsuarioLinha, patch: Partial<Pick<UsuarioLinha, "role" | "filial_id" | "ativo">>) => {
    setProcessando(linha.perfil_id);
    try {
      const payload: Record<string, unknown> = { ...patch };
      if (patch.filial_id) payload["filiais_permitidas"] = [patch.filial_id];
      const { error } = await supabase.from("usuario_perfis" as never).update(payload as never).eq("id", linha.perfil_id);
      if (error) throw new Error(error.message);
      toast.success("Perfil atualizado.");
      await queryClient.invalidateQueries({ queryKey: ["usuarios-empresa"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar perfil.");
    } finally {
      setProcessando(null);
    }
  };

  const criarUsuario = async () => {
    if (!novo) return;
    if (!novo.email.trim()) { toast.error("Informe o e-mail."); return; }
    if (!novo.filial_id) { toast.error("Selecione a filial."); return; }
    setProcessando("novo");
    try {
      const r = await chamarAdminUsuarios({ acao: "criar", email: novo.email.trim(), role: novo.role, filial_id: novo.filial_id });
      setSenhaGerada({ email: novo.email.trim().toLowerCase(), senha: r.senha_temporaria ?? "" });
      setNovo(null);
      await queryClient.invalidateQueries({ queryKey: ["usuarios-empresa"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar usuário.");
    } finally {
      setProcessando(null);
    }
  };

  const redefinirSenha = async (linha: UsuarioLinha) => {
    setProcessando(linha.perfil_id);
    try {
      const r = await chamarAdminUsuarios({ acao: "redefinir_senha", user_id: linha.user_id });
      setSenhaGerada({ email: linha.email, senha: r.senha_temporaria ?? "" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao gerar senha.");
    } finally {
      setProcessando(null);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base">Usuários e permissões</CardTitle>
          <p className="text-xs text-muted-foreground">
            {podeEditar ? "Papel define o que cada pessoa vê e pode alterar." : "Somente super admin altera usuários."}
          </p>
        </div>
        {podeEditar && (
          <Button size="sm" onClick={() => setNovo({ email: "", role: "atendente", filial_id: filiais.data?.[0]?.id ?? "" })}>
            <UserPlus className="mr-2 size-4" /> Novo usuário
          </Button>
        )}
      </CardHeader>
      <CardContent className="overflow-x-auto p-0 sm:p-0">
        <Table className="min-w-[720px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>E-mail</TableHead>
              <TableHead>Papel</TableHead>
              <TableHead>Filial</TableHead>
              <TableHead>Último acesso</TableHead>
              <TableHead>Ativo</TableHead>
              <TableHead className="text-right">Senha</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.isLoading && (
              <TableRow><TableCell colSpan={6} className="py-8 text-center"><Loader2 className="mx-auto size-5 animate-spin" /></TableCell></TableRow>
            )}
            {usuarios.error && (
              <TableRow><TableCell colSpan={6} className="py-8 text-center text-destructive">{(usuarios.error as Error).message}</TableCell></TableRow>
            )}
            {(usuarios.data ?? []).map((u) => {
              const proprio = u.user_id === user?.id; // não deixa o usuário se rebaixar/desativar
              const bloqueado = !podeEditar || proprio || processando === u.perfil_id;
              return (
                <TableRow key={u.perfil_id} className={u.ativo ? "" : "opacity-60"}>
                  <TableCell className="font-medium">
                    {u.email}
                    {proprio && <Badge variant="outline" className="ml-2">você</Badge>}
                  </TableCell>
                  <TableCell>
                    <Select value={u.role} disabled={bloqueado} onValueChange={(v) => void atualizarPerfil(u, { role: v as UserRole })}>
                      <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select value={u.filial_id ?? ""} disabled={bloqueado} onValueChange={(v) => void atualizarPerfil(u, { filial_id: v })}>
                      <SelectTrigger className="h-8 w-36"><SelectValue placeholder="—" /></SelectTrigger>
                      <SelectContent>
                        {(filiais.data ?? []).map((f) => <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{fmtAcesso(u.ultimo_acesso)}</TableCell>
                  <TableCell>
                    <Switch checked={u.ativo} disabled={bloqueado} onCheckedChange={(v) => void atualizarPerfil(u, { ativo: v })} />
                  </TableCell>
                  <TableCell className="text-right">
                    {podeEditar && !proprio && (
                      <Button variant="ghost" size="sm" disabled={processando === u.perfil_id} onClick={() => void redefinirSenha(u)}>
                        <KeyRound className="mr-1 size-4" /> Gerar senha temporária
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>

      <Dialog open={Boolean(novo)} onOpenChange={(open) => !open && setNovo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo usuário</DialogTitle>
            <DialogDescription>Será gerada uma senha temporária; no primeiro acesso a pessoa cria a própria senha.</DialogDescription>
          </DialogHeader>
          {novo && (
            <div className="grid gap-3">
              <div className="space-y-2">
                <Label>E-mail *</Label>
                <Input type="email" value={novo.email} onChange={(e) => setNovo((n) => n && { ...n, email: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Papel *</Label>
                  <Select value={novo.role} onValueChange={(v) => setNovo((n) => n && { ...n, role: v as UserRole })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Filial *</Label>
                  <Select value={novo.filial_id} onValueChange={(v) => setNovo((n) => n && { ...n, filial_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>{(filiais.data ?? []).map((f) => <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setNovo(null)}>Cancelar</Button>
            <Button onClick={() => void criarUsuario()} disabled={processando === "novo"}>
              {processando === "novo" && <Loader2 className="mr-2 size-4 animate-spin" />} Criar usuário
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(senhaGerada)} onOpenChange={(open) => !open && setSenhaGerada(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Senha temporária</DialogTitle>
            <DialogDescription>
              Repasse para <strong>{senhaGerada?.email}</strong> por um canal seguro. Ela aparece só agora; no primeiro acesso o sistema pede uma senha nova.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <Input readOnly value={senhaGerada?.senha ?? ""} className="font-mono" />
            <Button variant="outline" size="icon" aria-label="Copiar senha"
              onClick={() => void navigator.clipboard.writeText(senhaGerada?.senha ?? "").then(() => toast.success("Senha copiada."))}>
              <Copy className="size-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setSenhaGerada(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
