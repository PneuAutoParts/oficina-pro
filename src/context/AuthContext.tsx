import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { UserRole, UsuarioPerfil } from "@/types/database";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  /** Papel vindo de usuario_perfis (INF-001). null = sem perfil ativo. */
  role: UserRole | null;
  perfil: UsuarioPerfil | null;
  /** true enquanto a sessão OU o perfil ainda estão carregando */
  loading: boolean;
  /** true quando o login exige troca da senha temporária */
  trocarSenha: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  alterarSenha: (novaSenha: string) => Promise<void>;
  recarregarPerfil: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function buscarPerfil(userId: string): Promise<UsuarioPerfil | null> {
  const { data, error } = await supabase
    .from("usuario_perfis" as never)
    .select("*, filiais(nome), empresas(nome)")
    .eq("user_id", userId)
    .eq("ativo", true)
    .maybeSingle();
  if (error) {
    console.error("Erro ao carregar perfil:", error.message);
    return null;
  }
  return (data as unknown as UsuarioPerfil | null) ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [perfil, setPerfil] = useState<UsuarioPerfil | null>(null);
  const [perfilLoading, setPerfilLoading] = useState(false);
  // de quem é o perfil carregado: até carregar o do usuário atual, o app ainda está "carregando" (evita decidir rota sem papel)
  const [perfilDe, setPerfilDe] = useState<string | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setSessionLoading(false);
    });

    supabase.auth.getSession().then(({ data: result }) => {
      setSession(result.session);
      setSessionLoading(false);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  // INF-001: o papel vem de usuario_perfis (antes era user_metadata.role com fallback "admin")
  const userId = session?.user?.id ?? null;
  // MT-001: trocou de usuário (ou saiu) → apaga o cache da tela; num computador compartilhado entre oficinas,
  // nada do usuário anterior pode aparecer para o próximo.
  const queryClient = useQueryClient();
  const usuarioAnterior = useRef<string | null>(null);
  useEffect(() => {
    if (usuarioAnterior.current && usuarioAnterior.current !== userId) queryClient.clear();
    usuarioAnterior.current = userId;
  }, [userId, queryClient]);
  useEffect(() => {
    let ativo = true;
    if (!userId) {
      setPerfil(null);
      setPerfilLoading(false);
      return;
    }
    setPerfilLoading(true);
    buscarPerfil(userId).then((p) => {
      if (!ativo) return;
      setPerfil(p);
      setPerfilDe(userId);
      setPerfilLoading(false);
    });
    return () => { ativo = false; };
  }, [userId]);

  const value = useMemo<AuthContextValue>(() => {
    return {
      session,
      user: session?.user ?? null,
      role: perfil?.role ?? null,
      perfil,
      loading: sessionLoading || perfilLoading || (userId !== null && perfilDe !== userId),
      trocarSenha: Boolean(session?.user?.user_metadata?.["trocar_senha"]),
      login: async (email: string, password: string) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      },
      logout: async () => {
        await supabase.auth.signOut();
      },
      alterarSenha: async (novaSenha: string) => {
        const { error } = await supabase.auth.updateUser({ password: novaSenha, data: { trocar_senha: false } });
        if (error) throw error;
      },
      recarregarPerfil: async () => {
        if (userId) setPerfil(await buscarPerfil(userId));
      },
    };
  }, [session, sessionLoading, perfil, perfilLoading, perfilDe, userId]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de AuthProvider");
  return ctx;
}
