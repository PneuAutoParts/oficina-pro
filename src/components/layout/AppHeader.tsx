import { useState } from "react";
import { useUso, avisosDeUso } from "@/hooks/useUso";
import { Bell, Check, KeyRound, Loader2, LogOut, Menu, Monitor, Moon, Settings, Sun } from "lucide-react";
import { TEMAS, useTema } from "@/lib/tema";
import { toast } from "sonner";
import { Link, useNavigate } from "@tanstack/react-router";
import { useOSAtrasadas } from "@/hooks/useOrdens";
import { podeAcessar } from "@/lib/permissoes";
import { Button } from "@/components/ui/button";
import { BotaoAjuda } from "@/components/ajuda/PainelAjuda";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/context/AuthContext";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_LABEL } from "@/lib/permissoes";

interface AppHeaderProps {
  title: string;
  onOpenSidebar: () => void;
}

export function AppHeader({ title, onOpenSidebar }: AppHeaderProps) {
  const { user, role, perfil, logout, trocarSenha, alterarSenha } = useAuth();
  const { tema, setTema } = useTema(); // VISUAL-V4
  const [senhaAberta, setSenhaAberta] = useState(false);
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [salvandoSenha, setSalvandoSenha] = useState(false);
  // INF-001: senha temporária obriga a troca no primeiro acesso
  const dialogSenha = senhaAberta || trocarSenha;
  // Aviso real de OS atrasadas (antes era o número fixo 3)
  const veOS = podeAcessar("/os", role);
  const atrasadas = useOSAtrasadas(veOS);
  const qtdAtrasadas = atrasadas.data?.total ?? 0;
  // USO-001: avisos de limite do plano (80% e 100%) — o banco só devolve números para gestão e financeiro
  const uso = useUso();
  const avisosUso = avisosDeUso(uso.data);
  const totalSino = qtdAtrasadas + avisosUso.length;

  const salvarSenha = async () => {
    if (novaSenha.length < 8) { toast.error("A senha precisa ter pelo menos 8 caracteres."); return; }
    if (novaSenha !== confirmacao) { toast.error("As senhas não conferem."); return; }
    setSalvandoSenha(true);
    try {
      await alterarSenha(novaSenha);
      toast.success("Senha alterada.");
      setSenhaAberta(false);
      setNovaSenha("");
      setConfirmacao("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao alterar senha.");
    } finally {
      setSalvandoSenha(false);
    }
  };
  const navigate = useNavigate();
  const initials = (user?.email ?? "OP").slice(0, 2).toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate({ to: "/login", replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenSidebar}>
        <Menu className="size-5" />
        <span className="sr-only">Abrir menu</span>
      </Button>

      <h2 className="truncate text-base font-semibold sm:text-lg">{title}</h2>

      <div className="ml-auto flex items-center gap-2">
        {/* AJUDA-001: ajuda da tela atual e busca "Como faço…?" */}
        <BotaoAjuda />
        {/* MENU-001: Configurações saiu da lista do menu e abre por aqui (a Central mostra só o que o perfil pode mexer) */}
        {podeAcessar("/configuracoes", role) && (
          <Button variant="ghost" size="icon" asChild>
            <Link to="/configuracoes" aria-label="Configurações" title="Configurações" data-testid="btn-config">
              <Settings className="size-5" />
            </Link>
          </Button>
        )}
        {(veOS || avisosUso.length > 0) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative" aria-label={`Avisos: ${totalSino}`}>
                <Bell className="size-5" />
                {totalSino > 0 && (
                  <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
                    {totalSino > 99 ? "99+" : totalSino}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              {avisosUso.map((a) => (
                <DropdownMenuItem key={a.chave} asChild>
                  <Link to="/configuracoes/assinatura" className={`flex flex-col items-start gap-0.5 ${a.nivel === "limite" ? "text-danger" : "text-warning"}`} data-testid="sino-uso">
                    <span className="text-sm font-medium">{a.nivel === "limite" ? "Limite do plano atingido" : "Perto do limite do plano"}</span>
                    <span className="text-xs text-muted-foreground">{a.texto}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
              {veOS && <DropdownMenuLabel>
                {qtdAtrasadas > 0 ? `${qtdAtrasadas} OS com previsão vencida` : "Nenhuma OS atrasada"}
              </DropdownMenuLabel>}
              {(atrasadas.data?.itens ?? []).map((os) => (
                <DropdownMenuItem key={os.id} asChild>
                  <Link to="/os/$id" params={{ id: os.id }} className="flex flex-col items-start gap-0.5">
                    <span className="text-sm font-medium">
                      {os.numero} · {os.veiculos?.placa ?? "sem placa"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {os.clientes?.nome ?? "—"} · previsão {new Date(os.data_prevista).toLocaleDateString("pt-BR")}
                    </span>
                  </Link>
                </DropdownMenuItem>
              ))}
              {qtdAtrasadas > (atrasadas.data?.itens.length ?? 0) && (
                <DropdownMenuItem asChild>
                  <Link to="/atendimento" className="text-xs text-primary">Ver todas no Painel de Atendimento</Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="rounded-full outline-none">
              <Avatar className="size-9 border border-border">
                <AvatarFallback className="bg-secondary text-xs">{initials}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="space-y-0.5">
              <p className="truncate text-sm">{user?.email ?? "Usuário"}</p>
              <p className="text-xs font-normal text-muted-foreground">
                {role ? ROLE_LABEL[role] : "Sem perfil"}
                {perfil?.filiais?.nome ? ` · ${perfil.filiais.nome}` : ""}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setSenhaAberta(true)}>
              <KeyRound className="mr-2 size-4" />
              Alterar minha senha
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {/* VISUAL-V4: tema por pessoa */}
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Aparência</DropdownMenuLabel>
            {TEMAS.map((t) => (
              <DropdownMenuItem key={t.id} onSelect={(e) => { e.preventDefault(); setTema(t.id); }} data-testid={`tema-${t.id}`}>
                {t.id === "claro" ? <Sun className="mr-2 size-4" /> : t.id === "escuro" ? <Moon className="mr-2 size-4" /> : <Monitor className="mr-2 size-4" />}
                {t.nome}
                {tema === t.id && <Check className="ml-auto size-4" aria-label="escolhido" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout}>
              <LogOut className="mr-2 size-4" />
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={dialogSenha} onOpenChange={(open) => { if (!open && !trocarSenha) setSenhaAberta(false); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{trocarSenha ? "Defina sua senha" : "Alterar minha senha"}</DialogTitle>
            {trocarSenha && (
              <DialogDescription>Você entrou com uma senha temporária. Crie uma senha pessoal para continuar.</DialogDescription>
            )}
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Nova senha (mín. 8 caracteres)</Label>
              <Input type="password" autoComplete="new-password" value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Confirmar nova senha</Label>
              <Input type="password" autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            {!trocarSenha && <Button variant="outline" onClick={() => setSenhaAberta(false)}>Cancelar</Button>}
            <Button onClick={() => void salvarSenha()} disabled={salvandoSenha}>
              {salvandoSenha && <Loader2 className="mr-2 size-4 animate-spin" />} Salvar senha
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
