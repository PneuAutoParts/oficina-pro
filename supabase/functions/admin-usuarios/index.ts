// INF-001 — Edge Function admin-usuarios
// Ações exclusivas de super_admin (validadas aqui, no servidor):
//   { acao: "criar", email, role, filial_id }  → cria o usuário com senha temporária e o perfil
//   { acao: "redefinir_senha", user_id }        → gera nova senha temporária para um usuário da empresa
// A senha temporária volta UMA vez na resposta para o administrador repassar; não é gravada em lugar nenhum.
import { createClient } from "npm:@supabase/supabase-js@2";

const ROLES = ["super_admin", "gerencial", "gestor", "atendente", "mecanico", "financeiro"];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const resposta = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// 12 caracteres sem ambíguos (0/O, 1/l/I), com maiúscula, minúscula, número e símbolo
function gerarSenha(): string {
  const grupos = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "@#$%&*!"];
  const todos = grupos.join("");
  const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0]! % n;
  const chars = grupos.map((g) => g[rnd(g.length)]!);
  while (chars.length < 12) chars.push(todos[rnd(todos.length)]!);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return resposta(405, { erro: "Método não permitido." });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Quem está chamando?
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: quem, error: errUser } = await admin.auth.getUser(token);
  if (errUser || !quem.user) return resposta(401, { erro: "Sessão inválida." });

  const { data: perfil } = await admin
    .from("usuario_perfis")
    .select("empresa_id, role")
    .eq("user_id", quem.user.id)
    .eq("ativo", true)
    .maybeSingle();
  if (!perfil || perfil.role !== "super_admin") {
    return resposta(403, { erro: "Apenas super_admin pode gerenciar usuários." });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return resposta(400, { erro: "JSON inválido." });
  }

  // 2. Criar usuário
  if (body["acao"] === "criar") {
    const email = String(body["email"] ?? "").trim().toLowerCase();
    const role = String(body["role"] ?? "");
    const filialId = String(body["filial_id"] ?? "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return resposta(400, { erro: "E-mail inválido." });
    if (!ROLES.includes(role)) return resposta(400, { erro: "Papel inválido." });

    const { data: filial } = await admin
      .from("filiais").select("id").eq("id", filialId).eq("empresa_id", perfil.empresa_id).maybeSingle();
    if (!filial) return resposta(400, { erro: "Filial inválida." });

    const senha = gerarSenha();
    const { data: criado, error: errCriar } = await admin.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
      user_metadata: { trocar_senha: true },
    });
    if (errCriar || !criado.user) {
      const msg = errCriar?.message ?? "Erro ao criar usuário.";
      return resposta(msg.toLowerCase().includes("already") ? 409 : 400, {
        erro: msg.toLowerCase().includes("already") ? "Já existe um usuário com este e-mail." : msg,
      });
    }

    const { error: errPerfil } = await admin.from("usuario_perfis").insert({
      user_id: criado.user.id,
      empresa_id: perfil.empresa_id,
      filial_id: filialId,
      role,
      filiais_permitidas: [filialId],
    });
    if (errPerfil) {
      // Sem perfil o usuário ficaria órfão: desfaz a criação
      await admin.auth.admin.deleteUser(criado.user.id);
      return resposta(500, { erro: `Erro ao criar perfil: ${errPerfil.message}` });
    }
    return resposta(200, { ok: true, user_id: criado.user.id, email, senha_temporaria: senha });
  }

  // 3. Redefinir senha de um usuário da mesma empresa
  if (body["acao"] === "redefinir_senha") {
    const userId = String(body["user_id"] ?? "");
    const { data: alvo } = await admin
      .from("usuario_perfis").select("user_id").eq("user_id", userId).eq("empresa_id", perfil.empresa_id).maybeSingle();
    if (!alvo) return resposta(404, { erro: "Usuário não encontrado nesta empresa." });

    const senha = gerarSenha();
    const { data: atual } = await admin.auth.admin.getUserById(userId);
    const { error } = await admin.auth.admin.updateUserById(userId, {
      password: senha,
      user_metadata: { ...(atual.user?.user_metadata ?? {}), trocar_senha: true },
    });
    if (error) return resposta(400, { erro: error.message });
    return resposta(200, { ok: true, senha_temporaria: senha });
  }

  return resposta(400, { erro: "Ação desconhecida." });
});
