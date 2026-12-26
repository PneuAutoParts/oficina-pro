// CFG-HUB-002 — Usuários e permissões (INF-001), separado da tela Equipe: agora tem tela própria
// (/configuracoes/usuarios). Mesmo comportamento de antes; só mudou de lugar.
import { useEffect, useMemo, useState } from "react";
import { Copy, KeyRound, Loader2, UserPlus } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { ROLES, ROLE_LABEL } from "@/lib/permissoes";
import type { UserRole } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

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

export function UsuariosCard() {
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
                    <Switch checked={u.ativo} disabled={bloqueado} aria-label="Acesso ativo" onCheckedChange={(v) => void atualizarPerfil(u, { ativo: v })} />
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
