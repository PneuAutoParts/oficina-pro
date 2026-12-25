// COBRANCA-001 — Edge Function cobranca: faturas das assinaturas no Asaas. Só o administrador da plataforma.
//   salvar_chave { chave }   → chave do Asaas no cofre (Vault)
//   enviar { ids: uuid[] }   → cria cliente (se faltar) e cobrança no Asaas (boleto, Pix e cartão no mesmo link) para faturas sem cobrança
//   sincronizar {}           → pergunta ao Asaas a situação das faturas em aberto e atualiza; recalcula atraso das oficinas
// No modo "manual" (sem gateway) nada disso é usado: a Plataforma dá baixa à mão.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
type Obj = Record<string, unknown>;
const resposta = (status: number, body: Obj) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const base = (amb: string) => amb === "producao" ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3";

async function asaas(chave: string, amb: string, metodo: string, caminho: string, corpo?: Obj): Promise<{ status: number; json: Obj }> {
  const r = await fetch(`${base(amb)}${caminho}`, { method: metodo, headers: { access_token: chave, "Content-Type": "application/json", "User-Agent": "oficina-sistema/1.0" }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
  let json: Obj = {}; try { json = await r.json(); } catch { /* vazio */ }
  return { status: r.status, json };
}
const erroAsaas = (j: Obj) => Array.isArray(j.errors) ? (j.errors as Obj[]).map((e) => String(e.description ?? "")).join(" | ") : String(j.message ?? "erro no Asaas");
const PAGO = ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"];

async function sincronizarFatura(admin: SupabaseClient, chave: string, amb: string, f: { id: string; gateway_id: string; status: string; empresa_id: string }) {
  const g = await asaas(chave, amb, "GET", `/payments/${f.gateway_id}`);
  if (g.status >= 400) return null;
  const st = String(g.json.status ?? "");
  let novo: string | null = null; const campos: Obj = { updated_at: new Date().toISOString(), link_pagamento: g.json.invoiceUrl ?? null };
  if (PAGO.includes(st)) { novo = "paga"; campos.pago_em = String(g.json.paymentDate ?? g.json.confirmedDate ?? new Date().toISOString()); campos.forma_pagamento = String(g.json.billingType ?? "").toLowerCase() || null; }
  else if (st === "OVERDUE") novo = "atrasada";
  else if (["REFUNDED", "DELETED"].includes(st)) novo = "cancelada";
  if (novo && novo !== f.status) campos.status = novo;
  await admin.from("faturas").update(campos).eq("id", f.id);
  await admin.rpc("cobranca_atualizar_assinatura", { p_empresa: f.empresa_id });
  return novo ?? f.status;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return resposta(405, { erro: "Método não permitido." });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: quem } = await admin.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, ""));
  if (!quem?.user) return resposta(401, { erro: "Sessão inválida." });
  const { data: dono } = await admin.from("plataforma_admins").select("user_id").eq("user_id", quem.user.id).maybeSingle();
  if (!dono) return resposta(403, { erro: "Só o administrador da plataforma mexe na cobrança." });
  let body: Obj; try { body = await req.json(); } catch { return resposta(400, { erro: "JSON inválido." }); }
  const acao = String(body.acao ?? "");

  try {
    if (acao === "salvar_chave") {
      const chave = String(body.chave ?? "").trim();
      if (chave.length < 10 || chave.length > 500) return resposta(400, { erro: "Chave inválida." });
      const { error } = await admin.rpc("cobranca_salvar_chave", { p_chave: chave }); if (error) throw new Error(error.message);
      return resposta(200, { ok: true });
    }
    const { data: cfg } = await admin.from("plataforma_config").select("*").single();
    const amb = String(cfg?.ambiente ?? "sandbox");
    if (cfg?.gateway !== "asaas") {
      if (acao === "sincronizar") { // modo manual: só recalcula atrasos
        const { data: emps } = await admin.from("assinaturas").select("empresa_id");
        for (const e of emps ?? []) await admin.rpc("cobranca_atualizar_assinatura", { p_empresa: e.empresa_id });
        return resposta(200, { ok: true, modo: "manual" });
      }
      return resposta(400, { erro: "A cobrança está no modo manual. Escolha o Asaas na configuração para enviar cobranças." });
    }
    const { data: chave } = await admin.rpc("cobranca_ler_chave");
    if (!chave) return resposta(400, { erro: "Cadastre a chave do Asaas antes." });

    if (acao === "enviar") {
      const ids = Array.isArray(body.ids) ? (body.ids as string[]).slice(0, 200) : [];
      const { data: fats } = await admin.from("faturas").select("*").in("id", ids).is("gateway_id", null).in("status", ["aberta", "atrasada"]);
      const res: Obj[] = [];
      for (const f of fats ?? []) {
        const { data: a } = await admin.from("assinaturas").select("cobranca_cliente_id, cobranca_email").eq("empresa_id", f.empresa_id).single();
        let cliente = a?.cobranca_cliente_id as string | null;
        if (!cliente) {
          const { data: e } = await admin.from("empresas").select("nome, cnpj").eq("id", f.empresa_id).single();
          let doc = String(e?.cnpj ?? "").replace(/\D/g, "");
          if (doc.length !== 14 && doc.length !== 11) { // sem CNPJ no cadastro da empresa: usa o da configuração fiscal de uma filial dela
            const { data: fil } = await admin.from("filiais").select("id").eq("empresa_id", f.empresa_id);
            const { data: fx } = await admin.from("fiscal_config").select("cnpj").in("filial_id", (fil ?? []).map((x) => x.id)).not("cnpj", "is", null).limit(1).maybeSingle();
            doc = String(fx?.cnpj ?? "").replace(/\D/g, "");
          }
          if (doc.length !== 14 && doc.length !== 11) { res.push({ id: f.id, erro: `${e?.nome}: cadastre o CNPJ da oficina (Configurações → Fiscal) para cobrar.` }); continue; }
          const c = await asaas(String(chave), amb, "POST", "/customers", { name: e?.nome, cpfCnpj: doc, ...(a?.cobranca_email ? { email: a.cobranca_email } : {}), externalReference: f.empresa_id });
          if (c.status >= 400) { res.push({ id: f.id, erro: `${e?.nome}: ${erroAsaas(c.json)}` }); continue; }
          cliente = String(c.json.id);
          await admin.from("assinaturas").update({ cobranca_cliente_id: cliente }).eq("empresa_id", f.empresa_id);
        }
        const venc = f.vencimento < new Date().toISOString().slice(0, 10) ? new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10) : f.vencimento;
        const p = await asaas(String(chave), amb, "POST", "/payments", { customer: cliente, billingType: "UNDEFINED", value: Number(f.valor_total), dueDate: venc, description: f.descricao, externalReference: f.id });
        if (p.status >= 400) { res.push({ id: f.id, erro: erroAsaas(p.json) }); continue; }
        await admin.from("faturas").update({ gateway: "asaas", gateway_id: String(p.json.id), link_pagamento: p.json.invoiceUrl ?? null, vencimento: venc, updated_at: new Date().toISOString() }).eq("id", f.id);
        res.push({ id: f.id, ok: true, link: p.json.invoiceUrl });
      }
      return resposta(200, { resultado: res });
    }

    if (acao === "sincronizar") {
      const { data: fats } = await admin.from("faturas").select("id, gateway_id, status, empresa_id").eq("gateway", "asaas").not("gateway_id", "is", null).in("status", ["aberta", "atrasada"]);
      let n = 0; for (const f of fats ?? []) { if (await sincronizarFatura(admin, String(chave), amb, f as never)) n++; }
      const { data: emps } = await admin.from("assinaturas").select("empresa_id");
      for (const e of emps ?? []) await admin.rpc("cobranca_atualizar_assinatura", { p_empresa: e.empresa_id });
      return resposta(200, { ok: true, consultadas: n });
    }
    return resposta(400, { erro: "Ação desconhecida." });
  } catch (e) { return resposta(500, { erro: e instanceof Error ? e.message : "Erro na cobrança." }); }
});
