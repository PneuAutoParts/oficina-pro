// FEAT-CRM-001 · CRM-1 — Edge Function whatsapp-webhook: recebe os eventos do WAHA (WhatsApp HTTP API, auto-hospedado).
// URL configurada no WAHA: https://<projeto>.supabase.co/functions/v1/whatsapp-webhook?f=<filial_id>
// Segurança: sem JWT (o WAHA não manda), mas TODA requisição precisa vir assinada com HMAC-SHA512 do corpo
// (cabeçalho X-Webhook-Hmac), com a chave da filial guardada no Supabase Vault. Sem chave configurada → 503; assinatura errada → 401.
// Eventos tratados: message / message.any (entrada e saída, inclusive o que é respondido pelo celular), message.ack, session.status.
// Grupos, status e canais são ignorados. Gravação idempotente pelo id da mensagem (o WAHA pode reenviar).
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

async function hmacSha512Hex(chave: string, corpo: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(chave), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(corpo));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** procura, em qualquer profundidade, a 1ª chave com um destes nomes */
function achar(v: unknown, nomes: string[], prof = 0): unknown {
  if (!v || typeof v !== "object" || prof > 6) return undefined;
  for (const [k, x] of Object.entries(v as Obj)) {
    if (nomes.includes(k) && x != null && x !== "") return x;
  }
  for (const x of Object.values(v as Obj)) {
    const r = achar(x, nomes, prof + 1);
    if (r !== undefined) return r;
  }
  return undefined;
}

/** anúncio Click-to-WhatsApp: o WhatsApp manda o contexto do anúncio junto da 1ª mensagem (quando o motor repassa) */
function contextoAnuncio(p: Obj): string | null {
  const ctx = achar(p, ["ctwaContext", "externalAdReply", "referral"]);
  const conv = str(achar(p, ["conversionSource", "entryPointConversionSource"]));
  const ehAnuncio = !!ctx || (conv != null && /ad|fb_|ig_|ctwa/i.test(conv));
  if (!ehAnuncio) return null;
  const c = obj(ctx);
  const partes = [
    str(c["title"]) ?? str(c["headline"]),
    str(c["body"]) ?? str(c["description"]),
    str(c["sourceUrl"]) ?? str(c["source_url"]) ?? str(c["mediaUrl"]),
    str(c["sourceId"]) ?? str(c["source_id"]) ? `id ${str(c["sourceId"]) ?? str(c["source_id"])}` : null,
    conv,
  ].filter(Boolean);
  return (partes.join(" · ") || "Anúncio (Click-to-WhatsApp)").slice(0, 300);
}

/** número do contato a partir do id do WhatsApp (5511...@c.us); com @lid tenta os campos alternativos */
function telefoneDe(jid: string, p: Obj): string | null {
  const m = jid.match(/^(\d{10,15})@(c\.us|s\.whatsapp\.net)$/);
  if (m) return m[1];
  const alt = str(achar(p, ["remoteJidAlt", "senderPn", "participantPn", "phoneNumber"]));
  const m2 = alt?.match(/(\d{10,15})/);
  return m2 ? m2[1] : null;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { erro: "método não permitido" });
  const filial = new URL(req.url).searchParams.get("f") ?? "";
  if (!UUID.test(filial)) return json(400, { erro: "parâmetro f (filial) ausente ou inválido" });

  const corpo = await req.text();
  if (corpo.length > 2_000_000) return json(413, { erro: "corpo grande demais" });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: chave } = await admin.rpc("whatsapp_ler_segredo", { p_tipo: "waha_hmac", p_filial: filial });
  if (!chave) return json(503, { erro: "WhatsApp não configurado para esta filial (sem chave de assinatura)" });

  const recebida = (req.headers.get("x-webhook-hmac") ?? "").trim().toLowerCase();
  const esperada = await hmacSha512Hex(chave as string, corpo);
  if (!recebida || !iguais(recebida, esperada)) return json(401, { erro: "assinatura inválida" });

  let ev: Obj;
  try { ev = obj(JSON.parse(corpo)); } catch { return json(400, { erro: "JSON inválido" }); }
  const evento = str(ev["event"]) ?? "";
  const p = obj(ev["payload"]);

  if (evento === "session.status") {
    const { data: cfg } = await admin.from("config_oficina").select("whatsapp_config").eq("filial_id", filial).maybeSingle();
    const atual = obj(cfg?.whatsapp_config);
    const me = obj(ev["me"]);
    await admin.from("config_oficina").update({
      whatsapp_config: { ...atual, status: str(p["status"]) ?? "DESCONHECIDO", status_em: new Date().toISOString(), sessao: str(ev["session"]) ?? atual["sessao"] ?? null, conectado_como: str(me["id"]) ?? atual["conectado_como"] ?? null },
    }).eq("filial_id", filial);
    return json(200, { ok: true });
  }

  if (evento === "message.ack") {
    const id = str(p["id"]);
    const ack = typeof p["ack"] === "number" ? p["ack"] : null;
    if (id && ack != null) await admin.from("whatsapp_mensagens").update({ ack }).eq("filial_id", filial).eq("waha_id", id);
    return json(200, { ok: true });
  }

  if (evento !== "message" && evento !== "message.any") return json(200, { ok: true, ignorado: evento });

  const fromMe = p["fromMe"] === true;
  const jid = str(fromMe ? p["to"] : p["from"]);
  const id = str(p["id"]);
  if (!jid || !id) return json(200, { ok: true, ignorado: "sem remetente ou id" });
  if (/@g\.us$|@newsletter$|^status@broadcast$|@broadcast$/.test(jid)) return json(200, { ok: true, ignorado: "grupo/status/canal" });

  const d = obj(p["_data"]);
  const ts = typeof p["timestamp"] === "number" ? new Date((p["timestamp"] as number) * 1000) : new Date();
  const temMidia = p["hasMedia"] === true;
  const tipo = str(p["type"]) ?? str(d["type"]) ?? (temMidia ? "midia" : "texto");
  const texto = str(p["body"]) ?? str(d["caption"]) ?? (temMidia ? "[mídia]" : null);
  const nome = fromMe ? null : str(d["notifyName"]) ?? str(d["pushName"]) ?? str(p["notifyName"]);

  const { data, error } = await admin.rpc("whatsapp_registrar_mensagem", {
    p_filial: filial, p_wa_id: jid, p_telefone: telefoneDe(jid, p), p_nome: nome, p_waha_id: id,
    p_direcao: fromMe ? "saida" : "entrada", p_tipo: tipo, p_texto: texto, p_tem_midia: temMidia,
    p_enviada_em: ts.toISOString(), p_anuncio: fromMe ? null : contextoAnuncio(p),
  });
  if (error) return json(500, { erro: error.message });
  return json(200, { ok: true, ...(obj(data)) });
});
