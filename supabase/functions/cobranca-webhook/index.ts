// COBRANCA-001 — Edge Function cobranca-webhook: aviso do Asaas (pagamento recebido, vencido, estornado).
// Não confia no aviso: pega só o id do pagamento, confere que é de uma fatura nossa e PERGUNTA ao Asaas com a chave do cofre.
import { createClient } from "npm:@supabase/supabase-js@2";

const ok = () => new Response(JSON.stringify({ received: true }), { status: 200, headers: { "Content-Type": "application/json" } });
const base = (amb: string) => amb === "producao" ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3";
const PAGO = ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"];

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  let body: Record<string, unknown> = {}; try { body = await req.json(); } catch { return ok(); }
  const pid = String((body.payment as Record<string, unknown> | undefined)?.id ?? "");
  if (!/^pay_[A-Za-z0-9]+$/.test(pid)) return ok();
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: f } = await admin.from("faturas").select("id, status, empresa_id").eq("gateway_id", pid).maybeSingle();
  if (!f) return ok();
  const { data: cfg } = await admin.from("plataforma_config").select("ambiente").single();
  const { data: chave } = await admin.rpc("cobranca_ler_chave");
  if (!chave) return ok();
  const r = await fetch(`${base(String(cfg?.ambiente ?? "sandbox"))}/payments/${pid}`, { headers: { access_token: String(chave), "User-Agent": "oficina-sistema/1.0" } });
  if (!r.ok) return ok();
  const j = await r.json() as Record<string, unknown>;
  const st = String(j.status ?? ""); const campos: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (PAGO.includes(st)) Object.assign(campos, { status: "paga", pago_em: String(j.paymentDate ?? j.confirmedDate ?? new Date().toISOString()), forma_pagamento: String(j.billingType ?? "").toLowerCase() || null });
  else if (st === "OVERDUE") campos.status = "atrasada";
  else if (["REFUNDED", "DELETED"].includes(st)) campos.status = "cancelada";
  else return ok();
  await admin.from("faturas").update(campos).eq("id", f.id);
  await admin.rpc("cobranca_atualizar_assinatura", { p_empresa: f.empresa_id });
  return ok();
});
