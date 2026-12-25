// MT-001 — Edge Function plataforma-empresas: cadastro de oficinas (empresas) pela plataforma.
// Só para quem está em public.plataforma_admins (conferido aqui, no servidor).
//   { acao: "listar" }  → empresas com filiais e nº de usuários
//   { acao: "redefinir_admin", empresa_id } → nova senha temporária para o administrador da oficina
//   { acao: "criar", empresa, cnpj?, filial, cidade?, uf?, admin_email }
//       → cria empresa + filial + 1º administrador (super_admin da empresa) com senha temporária e o padrão da filial
//         (status da OS, áreas de peças). Se algo falhar no meio, desfaz o que já foi criado.
// A senha temporária volta UMA vez na resposta; não é gravada em lugar nenhum.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resposta = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function gerarSenha(): string {
  const grupos = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "@#$%&*!"];
  const todos = grupos.join("");
  const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0]! % n;
  const chars = grupos.map((g) => g[rnd(g.length)]!);
  while (chars.length < 12) chars.push(todos[rnd(todos.length)]!);
  for (let i = chars.length - 1; i > 0; i--) { const j = rnd(i + 1); [chars[i], chars[j]] = [chars[j]!, chars[i]!]; }
  return chars.join("");
}
const txt = (v: unknown, max = 120) => String(v ?? "").trim().slice(0, max);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return resposta(405, { erro: "Método não permitido." });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: quem, error: errUser } = await admin.auth.getUser(token);
  if (errUser || !quem.user) return resposta(401, { erro: "Sessão inválida." });
  const { data: dono } = await admin.from("plataforma_admins").select("user_id").eq("user_id", quem.user.id).maybeSingle();
  if (!dono) return resposta(403, { erro: "Apenas o administrador da plataforma cadastra oficinas." });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return resposta(400, { erro: "JSON inválido." }); }

  if (body["acao"] === "listar") {
    const { data: empresas, error } = await admin.from("empresas").select("id,nome,cnpj,ativo,created_at, filiais(id,nome,cidade,uf,ativo)").order("created_at");
    if (error) return resposta(500, { erro: error.message });
    const { data: perfis } = await admin.from("usuario_perfis").select("empresa_id").eq("ativo", true);
    const cont: Record<string, number> = {};
    for (const p of perfis ?? []) cont[p.empresa_id as string] = (cont[p.empresa_id as string] ?? 0) + 1;
    return resposta(200, { empresas: (empresas ?? []).map((e) => ({ ...e, usuarios: cont[e.id as string] ?? 0 })) });
  }

  if (body["acao"] === "criar") {
    const nome = txt(body["empresa"]), filialNome = txt(body["filial"]) || "Matriz";
    const cnpj = txt(body["cnpj"], 20).replace(/\D/g, "") || null;
    const cidade = txt(body["cidade"], 80) || null, uf = txt(body["uf"], 2).toUpperCase() || null;
    const email = txt(body["admin_email"], 200).toLowerCase();
    if (nome.length < 2) return resposta(400, { erro: "Informe o nome da oficina." });
    if (cnpj && cnpj.length !== 14) return resposta(400, { erro: "CNPJ deve ter 14 dígitos." });
    if (uf && !/^[A-Z]{2}$/.test(uf)) return resposta(400, { erro: "UF inválida." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return resposta(400, { erro: "E-mail do administrador inválido." });

    let empresaId: string | null = null, userId: string | null = null;
    const desfazer = async () => {
      if (userId) await admin.auth.admin.deleteUser(userId);
      if (empresaId) {
        const { data: fs } = await admin.from("filiais").select("id").eq("empresa_id", empresaId);
        const ids = (fs ?? []).map((f) => f.id as string);
        if (ids.length) {
          await admin.from("os_status_config").delete().in("filial_id", ids);
          await admin.from("areas_peca").delete().in("filial_id", ids);
          await admin.from("filiais").delete().in("id", ids);
        }
        await admin.from("empresas").delete().eq("id", empresaId);
      }
    };
    try {
      const { data: emp, error: e1 } = await admin.from("empresas").insert({ nome, cnpj, ativo: true }).select("id").single();
      if (e1 || !emp) throw new Error(`empresa: ${e1?.message}`);
      empresaId = emp.id as string;
      const { data: fil, error: e2 } = await admin.from("filiais").insert({ empresa_id: empresaId, nome: filialNome, cnpj, cidade, uf, ativo: true }).select("id").single();
      if (e2 || !fil) throw new Error(`filial: ${e2?.message}`);
      const filialId = fil.id as string;
      const { data: prep, error: e3 } = await admin.rpc("filial_preparar", { p_filial: filialId });
      if (e3) throw new Error(`padrão da filial: ${e3.message}`);

      const senha = gerarSenha();
      const { data: criado, error: e4 } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { trocar_senha: true } });
      if (e4 || !criado.user) {
        const ja = (e4?.message ?? "").toLowerCase().includes("already");
        throw Object.assign(new Error(ja ? "Já existe um usuário com este e-mail." : `usuário: ${e4?.message}`), { status: ja ? 409 : 400 });
      }
      userId = criado.user.id;
      const { error: e5 } = await admin.from("usuario_perfis").insert({ user_id: userId, empresa_id: empresaId, filial_id: filialId, role: "super_admin", filiais_permitidas: [filialId] });
      if (e5) throw new Error(`perfil: ${e5.message}`);
      return resposta(200, { ok: true, empresa_id: empresaId, filial_id: filialId, admin_email: email, senha_temporaria: senha, padrao: prep });
    } catch (e) {
      await desfazer();
      return resposta((e as { status?: number }).status ?? 500, { erro: (e as Error).message });
    }
  }

  // nova senha temporária para o administrador (super_admin) de uma oficina — ex.: acesso à oficina de demonstração
  if (body["acao"] === "redefinir_admin") {
    const empresaId = txt(body["empresa_id"], 40);
    const { data: minha } = await admin.from("usuario_perfis").select("empresa_id").eq("user_id", quem.user.id).eq("ativo", true).maybeSingle();
    if (minha?.empresa_id === empresaId) return resposta(400, { erro: "Para a sua própria oficina, use Configurações → Equipe." });
    const { data: alvo } = await admin.from("usuario_perfis").select("user_id").eq("empresa_id", empresaId).eq("role", "super_admin").eq("ativo", true)
      .order("created_at").limit(1).maybeSingle();
    if (!alvo) return resposta(404, { erro: "Esta oficina não tem administrador ativo." });
    const senha = gerarSenha();
    const { data: atual } = await admin.auth.admin.getUserById(alvo.user_id as string);
    const { error } = await admin.auth.admin.updateUserById(alvo.user_id as string, { password: senha, user_metadata: { ...(atual.user?.user_metadata ?? {}), trocar_senha: true } });
    if (error) return resposta(400, { erro: error.message });
    return resposta(200, { ok: true, admin_email: atual.user?.email ?? "", senha_temporaria: senha });
  }

  return resposta(400, { erro: "Ação desconhecida." });
});
