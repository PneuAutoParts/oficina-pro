// INT-002 — Edge Function consulta-cnpj: dados públicos do CNPJ (Receita Federal) para preencher o cadastro do cliente.
// POST { cnpj } com a sessão do usuário. Regras conferidas AQUI, no servidor:
//   - usuário com perfil ativo; plano da oficina Completo (consulta automática faz parte do plano Completo);
//   - CNPJ com dígitos válidos; no máximo 60 consultas por hora por oficina (protege os serviços gratuitos);
//   - cache de 30 dias (consulta_cache) e contagem de uso (uso_registrar, consulta_documento: 1 por CNPJ por dia).
// Fontes gratuitas, sem chave: BrasilAPI; se falhar, CNPJá aberta. Nenhum dado da oficina é enviado a elas, só o CNPJ.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resposta = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function cnpjValido(d: string): boolean {
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const dv = (b: string) => {
    const p = b.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const r = b.split("").reduce((s, n, i) => s + Number(n) * p[i]!, 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(d.slice(0, 12)) === Number(d[12]) && dv(d.slice(0, 13)) === Number(d[13]);
}

interface Dados {
  razao_social: string; nome_fantasia: string | null; situacao: string | null;
  cep: string | null; endereco: string | null; numero: string | null; complemento: string | null;
  bairro: string | null; cidade: string | null; uf: string | null; telefone: string | null; email: string | null;
}
const s = (v: unknown) => { const t = String(v ?? "").trim(); return t ? t : null; };

async function comTempo(url: string, ms = 8000): Promise<Response> {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { signal: c.signal, headers: { Accept: "application/json", "User-Agent": "oficina-sistema/1.0" } }); }
  finally { clearTimeout(t); }
}

async function brasilApi(cnpj: string): Promise<Dados | "nao_encontrado" | null> {
  try {
    const r = await comTempo(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`);
    if (r.status === 404) return "nao_encontrado";
    if (!r.ok) return null;
    const j = await r.json();
    const tel = s(j.ddd_telefone_1);
    return {
      razao_social: s(j.razao_social) ?? "", nome_fantasia: s(j.nome_fantasia), situacao: s(j.descricao_situacao_cadastral),
      cep: s(j.cep), endereco: [s(j.descricao_tipo_de_logradouro), s(j.logradouro)].filter(Boolean).join(" ") || null,
      numero: s(j.numero), complemento: s(j.complemento), bairro: s(j.bairro), cidade: s(j.municipio), uf: s(j.uf),
      telefone: tel && tel.replace(/\D/g, "").length >= 10 ? tel : null, email: s(j.email)?.toLowerCase() ?? null,
    };
  } catch { return null; }
}

async function cnpja(cnpj: string): Promise<Dados | "nao_encontrado" | null> {
  try {
    const r = await comTempo(`https://open.cnpja.com/office/${cnpj}`);
    if (r.status === 404) return "nao_encontrado";
    if (!r.ok) return null;
    const j = await r.json();
    const a = j.address ?? {}; const f = (j.phones ?? [])[0];
    return {
      razao_social: s(j.company?.name) ?? "", nome_fantasia: s(j.alias), situacao: s(j.status?.text),
      cep: s(a.zip), endereco: s(a.street), numero: s(a.number), complemento: s(a.details), bairro: s(a.district),
      cidade: s(a.city), uf: s(a.state), telefone: f ? `${f.area}${f.number}` : null, email: s((j.emails ?? [])[0]?.address)?.toLowerCase() ?? null,
    };
  } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return resposta(405, { erro: "Método não permitido." });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: quem, error: errUser } = await admin.auth.getUser(token);
  if (errUser || !quem.user) return resposta(401, { erro: "Sessão inválida." });
  const { data: perfil } = await admin.from("usuario_perfis").select("empresa_id, filial_id").eq("user_id", quem.user.id).eq("ativo", true).limit(1).maybeSingle();
  if (!perfil) return resposta(403, { erro: "Usuário sem acesso ativo." });

  const { data: assin } = await admin.from("assinaturas").select("plano").eq("empresa_id", perfil.empresa_id).maybeSingle();
  if ((assin?.plano ?? "completo") !== "completo") return resposta(403, { erro: "A consulta automática de CNPJ faz parte do plano Completo.", plano: true });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return resposta(400, { erro: "JSON inválido." }); }
  const cnpj = String(body["cnpj"] ?? "").replace(/\D/g, "");
  if (!cnpjValido(cnpj)) return resposta(400, { erro: "CNPJ inválido: confira os números." });

  // cache de 30 dias
  const { data: cache } = await admin.from("consulta_cache").select("dados, fonte, atualizado_em").eq("tipo", "cnpj").eq("chave", cnpj).maybeSingle();
  const fresco = cache && Date.now() - new Date(cache.atualizado_em as string).getTime() < 30 * 86400_000;
  let dados = fresco ? (cache!.dados as Dados) : null; let fonte = fresco ? `${cache!.fonte} (cache)` : null;

  if (!dados) {
    const umaHora = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await admin.from("uso_eventos").select("id", { count: "exact", head: true })
      .eq("empresa_id", perfil.empresa_id).eq("tipo", "consulta_documento").gte("created_at", umaHora);
    if ((count ?? 0) >= 60) return resposta(429, { erro: "Muitas consultas na última hora. Tente de novo em alguns minutos." });

    let r = await brasilApi(cnpj); fonte = "BrasilAPI";
    if (r === null) { r = await cnpja(cnpj); fonte = "CNPJá"; }
    if (r === "nao_encontrado") return resposta(404, { erro: "CNPJ não encontrado na Receita Federal." });
    if (r === null || !r.razao_social) return resposta(503, { erro: "Consulta indisponível agora. Preencha à mão ou tente mais tarde." });
    dados = r;
    await admin.from("consulta_cache").upsert({ tipo: "cnpj", chave: cnpj, dados, fonte, atualizado_em: new Date().toISOString() });
  }

  await admin.rpc("uso_registrar", { p_empresa: perfil.empresa_id, p_filial: perfil.filial_id, p_tipo: "consulta_documento", p_chave: cnpj });
  return resposta(200, { dados, fonte });
});
