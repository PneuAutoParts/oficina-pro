// FEAT-CRM-002 — Edge Function whatsapp-meta: WhatsApp pela API OFICIAL da Meta (WhatsApp Business Platform / Cloud API).
//
// URL do webhook (no painel da Meta: WhatsApp > Configuração > Webhook):
//   https://<projeto>.supabase.co/functions/v1/whatsapp-meta?f=<filial_id>
//
// 1) GET  ?f=…&hub.mode=subscribe&hub.verify_token=…&hub.challenge=…  → verificação do webhook (token da filial, no Vault)
// 2) POST ?f=…  (eventos da Meta)  → exige X-Hub-Signature-256 = sha256=HMAC-SHA256(App Secret, corpo). Sem chave → 503;
//    assinatura errada → 401. Grava mensagens recebidas (com anúncio Click-to-WhatsApp) e status de entrega (enviada,
//    entregue, lida, falhou). Idempotente pelo id da mensagem. Só aceita eventos do número configurado na filial.
// 3) POST ?acao=testar|modelos|enviar  (chamado pela tela, com o login do usuário; sem segredo no navegador)
//    testar  → lê o número na Meta (nome verificado, qualidade) e grava o status; só gestão
//    modelos → lista os modelos de mensagem da conta (aprovados ou não); gestão e atendente
//    enviar  → texto (só dentro da janela de 24 h desde a última mensagem do cliente) ou modelo aprovado; gestão e atendente
//
// O token da Meta, o App Secret e o token de verificação ficam no Supabase Vault, por filial; o navegador nunca recebe.
import { createClient } from "npm:@supabase/supabase-js@2";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (status: number, body: Obj) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const VERSAO_PADRAO = "v23.0";

async function hmacSha256Hex(chave: string, corpo: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(chave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(corpo));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const admin = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
async function segredo(db: ReturnType<typeof admin>, tipo: string, filial: string): Promise<string | null> {
  const { data } = await db.rpc("whatsapp_ler_segredo", { p_tipo: tipo, p_filial: filial });
  return (data as string | null) ?? null;
}
async function lerConfig(db: ReturnType<typeof admin>, filial: string): Promise<Obj> {
  const { data } = await db.from("config_oficina").select("whatsapp_config").eq("filial_id", filial).maybeSingle();
  return obj(data?.whatsapp_config);
}
/** mescla só os campos informados (no banco), sem sobrescrever o resto da configuração */
async function gravarConfig(db: ReturnType<typeof admin>, filial: string, extra: Obj) {
  await db.rpc("whatsapp_config_mesclar", { p_filial: filial, p_patch: extra });
}

/** texto legível de cada tipo de mensagem da Meta */
function textoDe(m: Obj): { tipo: string; texto: string | null; midia: boolean } {
  const tipo = str(m["type"]) ?? "texto";
  const o = obj(m[tipo]);
  switch (tipo) {
    case "text": return { tipo: "texto", texto: str(obj(m["text"])["body"]), midia: false };
    case "image": case "video": case "document": case "audio": case "sticker":
      return { tipo, texto: str(o["caption"]) ?? str(o["filename"]) ?? `[${tipo === "image" ? "imagem" : tipo === "audio" ? "áudio" : tipo === "video" ? "vídeo" : tipo === "sticker" ? "figurinha" : "documento"}]`, midia: true };
    case "button": return { tipo, texto: str(obj(m["button"])["text"]), midia: false };
    case "interactive": {
      const i = obj(m["interactive"]);
      return { tipo, texto: str(obj(i["button_reply"])["title"]) ?? str(obj(i["list_reply"])["title"]) ?? "[resposta]", midia: false };
    }
    case "location": return { tipo, texto: `[localização] ${str(o["name"]) ?? ""} ${o["latitude"] ?? ""},${o["longitude"] ?? ""}`.trim(), midia: false };
    case "contacts": return { tipo, texto: "[contato compartilhado]", midia: false };
    case "reaction": return { tipo, texto: `[reação ${str(o["emoji"]) ?? ""}]`, midia: false };
    default: return { tipo, texto: `[${tipo}]`, midia: false };
  }
}
/** anúncio Click-to-WhatsApp: a Meta manda "referral" na 1ª mensagem vinda de anúncio */
function anuncioDe(m: Obj): string | null {
  const r = obj(m["referral"]);
  if (!Object.keys(r).length) return null;
  const partes = [str(r["headline"]), str(r["body"]), str(r["source_url"]), str(r["source_type"]) ? `${r["source_type"]}` : null,
    str(r["source_id"]) ? `id ${r["source_id"]}` : null, str(r["ctwa_clid"]) ? "ctwa" : null].filter(Boolean);
  return (partes.join(" · ") || "Anúncio (Click-to-WhatsApp)").slice(0, 300);
}
const ACK: Record<string, number> = { sent: 1, delivered: 2, read: 3, failed: -1 };

async function graph(versao: string, caminho: string, token: string, init?: RequestInit): Promise<{ ok: boolean; status: number; body: Obj }> {
  const r = await fetch(`https://graph.facebook.com/${versao}/${caminho}`, {
    ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  let body: Obj = {};
  try { body = obj(await r.json()); } catch { /* sem corpo */ }
  return { ok: r.ok, status: r.status, body };
}
const erroMeta = (b: Obj) => {
  const e = obj(b["error"]);
  const msg = str(e["error_user_msg"]) ?? str(e["message"]) ?? "erro desconhecido";
  const cod = e["code"] != null ? ` (código ${e["code"]}${e["error_subcode"] ? `/${e["error_subcode"]}` : ""})` : "";
  return `${msg}${cod}`.slice(0, 400);
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  const db = admin();

  // ---------- 1) verificação do webhook ----------
  if (req.method === "GET") {
    const filial = url.searchParams.get("f") ?? "";
    if (!UUID.test(filial)) return new Response("filial inválida", { status: 400 });
    if (url.searchParams.get("hub.mode") !== "subscribe") return new Response("modo inválido", { status: 400 });
    const esperado = await segredo(db, "meta_verify_token", filial);
    const recebido = url.searchParams.get("hub.verify_token") ?? "";
    if (!esperado) return new Response("token de verificação não configurado", { status: 503 });
    if (!iguais(recebido, esperado)) return new Response("token de verificação inválido", { status: 403 });
    await gravarConfig(db, filial, { meta_webhook_verificado_em: new Date().toISOString() });
    return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  if (req.method !== "POST") return json(405, { erro: "método não permitido" });

  // ---------- 3) ações da tela (com login) ----------
  const acao = url.searchParams.get("acao");
  if (acao) {
    const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!jwt) return json(401, { erro: "faça login" });
    const usuario = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data: ctx } = await usuario.rpc("whatsapp_contexto_usuario");
    const c = obj(arr(ctx)[0]);
    const filial = str(c["filial_id"]), papel = str(c["papel"]) ?? "";
    if (!filial) return json(403, { erro: "sem acesso" });
    const gestao = ["super_admin", "gerencial", "gestor"].includes(papel);
    const atende = gestao || papel === "atendente";
    if (!atende) return json(403, { erro: "sem permissão" });

    const cfg = await lerConfig(db, filial);
    const versao = /^v\d{2}\.\d$/.test(String(cfg["meta_api_versao"] ?? "")) ? String(cfg["meta_api_versao"]) : VERSAO_PADRAO;
    const phoneId = str(cfg["meta_phone_number_id"]);
    const wabaId = str(cfg["meta_waba_id"]);
    const token = await segredo(db, "meta_token", filial);
    if (!phoneId || !token) return json(400, { erro: "Configure o ID do número e o token da Meta em Configurações > WhatsApp." });
    let entrada: Obj = {};
    try { entrada = obj(await req.json()); } catch { /* sem corpo */ }

    if (acao === "testar") {
      if (!gestao) return json(403, { erro: "só a gestão testa a conexão" });
      const r = await graph(versao, `${phoneId}?fields=display_phone_number,verified_name,quality_rating,name_status,code_verification_status,messaging_limit_tier`, token);
      const agora = new Date().toISOString();
      if (!r.ok) {
        await gravarConfig(db, filial, { meta_status: "ERRO", meta_status_em: agora, meta_erro: erroMeta(r.body) });
        return json(200, { ok: false, erro: erroMeta(r.body) });
      }
      const info = {
        meta_status: "CONECTADO", meta_status_em: agora, meta_erro: null,
        meta_numero_exibicao: str(r.body["display_phone_number"]), meta_nome_verificado: str(r.body["verified_name"]),
        meta_qualidade: str(r.body["quality_rating"]), meta_nome_status: str(r.body["name_status"]), meta_limite: str(r.body["messaging_limit_tier"]),
      };
      await gravarConfig(db, filial, info);
      return json(200, { ok: true, ...info });
    }

    if (acao === "modelos") {
      if (!wabaId) return json(400, { erro: "Informe o ID da conta do WhatsApp Business (WABA) em Configurações > WhatsApp." });
      const r = await graph(versao, `${wabaId}/message_templates?fields=name,language,status,category,components&limit=200`, token);
      if (!r.ok) return json(200, { ok: false, erro: erroMeta(r.body) });
      const modelos = arr(r.body["data"]).map((x) => {
        const m = obj(x);
        const corpo = arr(m["components"]).map(obj).find((k) => k["type"] === "BODY");
        const texto = str(corpo?.["text"]) ?? "";
        const params = (texto.match(/\{\{\s*\d+\s*\}\}/g) ?? []).length;
        return { nome: str(m["name"]), idioma: str(m["language"]), status: str(m["status"]), categoria: str(m["category"]), texto, params };
      });
      return json(200, { ok: true, modelos });
    }

    if (acao === "enviar") {
      const contatoId = str(entrada["contato_id"]);
      let para = (str(entrada["telefone"]) ?? "").replace(/\D/g, "");
      let ultimaEntrada: string | null = null;
      if (contatoId) {
        const { data: ct } = await db.from("whatsapp_contatos").select("telefone, filial_id").eq("id", contatoId).maybeSingle();
        if (!ct || ct.filial_id !== filial) return json(404, { erro: "contato não encontrado" });
        para = (ct.telefone ?? "").replace(/\D/g, "");
        const { data: ult } = await db.from("whatsapp_mensagens").select("enviada_em").eq("contato_id", contatoId).eq("direcao", "entrada")
          .order("enviada_em", { ascending: false }).limit(1).maybeSingle();
        ultimaEntrada = ult?.enviada_em ?? null;
      } else if (para) {
        const { data: ct } = await db.from("whatsapp_contatos").select("id").eq("filial_id", filial).eq("telefone", para).maybeSingle();
        if (ct) {
          const { data: ult } = await db.from("whatsapp_mensagens").select("enviada_em").eq("contato_id", ct.id).eq("direcao", "entrada")
            .order("enviada_em", { ascending: false }).limit(1).maybeSingle();
          ultimaEntrada = ult?.enviada_em ?? null;
        }
      }
      if (!/^\d{10,15}$/.test(para)) return json(400, { erro: "telefone inválido (use o código do país, ex.: 5511999998888)" });

      const texto = str(entrada["texto"]);
      const tpl = obj(entrada["template"]);
      let corpo: Obj;
      let registro: string;
      if (str(tpl["nome"])) {
        const params = arr(tpl["params"]).map((p) => String(p ?? "").slice(0, 900) || "-");
        corpo = {
          messaging_product: "whatsapp", to: para, type: "template",
          template: { name: str(tpl["nome"]), language: { code: str(tpl["idioma"]) ?? "pt_BR" },
            ...(params.length ? { components: [{ type: "body", parameters: params.map((t) => ({ type: "text", text: t })) }] } : {}) },
        };
        registro = str(entrada["previa"]) ?? `[modelo ${tpl["nome"]}] ${params.join(" · ")}`;
      } else if (texto) {
        // regra da Meta: texto livre só dentro de 24 h desde a última mensagem do cliente
        const dentro = ultimaEntrada && Date.now() - new Date(ultimaEntrada).getTime() < 24 * 3600 * 1000;
        if (!dentro) return json(409, { erro: "Fora da janela de 24 horas: o cliente não falou com a oficina nas últimas 24 h. Use um modelo aprovado.", fora_janela: true });
        corpo = { messaging_product: "whatsapp", recipient_type: "individual", to: para, type: "text", text: { body: texto.slice(0, 4096), preview_url: true } };
        registro = texto;
      } else return json(400, { erro: "informe o texto ou o modelo" });

      const r = await graph(versao, `${phoneId}/messages`, token, { method: "POST", body: JSON.stringify(corpo) });
      if (!r.ok) return json(200, { ok: false, erro: erroMeta(r.body) });
      const idMsg = str(obj(arr(r.body["messages"])[0])["id"]);
      const waId = str(obj(arr(r.body["contacts"])[0])["wa_id"]) ?? para;
      if (idMsg) {
        await db.rpc("whatsapp_registrar_mensagem", {
          p_filial: filial, p_wa_id: `${waId}@c.us`, p_telefone: waId, p_nome: null, p_waha_id: idMsg, p_direcao: "saida",
          p_tipo: str(tpl["nome"]) ? "modelo" : "texto", p_texto: registro, p_tem_midia: false, p_enviada_em: new Date().toISOString(), p_anuncio: null,
        });
      }
      // envio de campanha: registra para medir quem voltou
      const regra = str(entrada["regra_id"]), cliente = str(entrada["cliente_id"]);
      if (regra && cliente && UUID.test(regra) && UUID.test(cliente)) {
        const { data: rg } = await db.from("marketing_regras").select("filial_id").eq("id", regra).maybeSingle();
        if (rg?.filial_id === filial) {
          await db.from("marketing_envios").insert({ filial_id: filial, regra_id: regra, cliente_id: cliente, acao: "enviado",
            veiculo_id: str(entrada["veiculo_id"]), referencia_id: str(entrada["referencia_id"]) });
        }
      }
      return json(200, { ok: true, id: idMsg });
    }
    return json(400, { erro: "ação desconhecida" });
  }

  // ---------- 2) eventos da Meta ----------
  const filial = url.searchParams.get("f") ?? "";
  if (!UUID.test(filial)) return json(400, { erro: "parâmetro f (filial) ausente ou inválido" });
  const corpo = await req.text();
  if (corpo.length > 2_000_000) return json(413, { erro: "corpo grande demais" });
  const segredoApp = await segredo(db, "meta_app_secret", filial);
  if (!segredoApp) return json(503, { erro: "WhatsApp oficial não configurado para esta filial (sem App Secret)" });
  const recebida = (req.headers.get("x-hub-signature-256") ?? "").trim().toLowerCase().replace(/^sha256=/, "");
  const esperada = await hmacSha256Hex(segredoApp, corpo);
  if (!recebida || !iguais(recebida, esperada)) return json(401, { erro: "assinatura inválida" });

  let ev: Obj;
  try { ev = obj(JSON.parse(corpo)); } catch { return json(400, { erro: "JSON inválido" }); }
  if (ev["object"] !== "whatsapp_business_account") return json(200, { ok: true, ignorado: "objeto" });

  const cfg = await lerConfig(db, filial);
  const meuNumero = str(cfg["meta_phone_number_id"]);
  if (!meuNumero) return json(200, { ok: true, ignorado: "ID do número da Meta não configurado nesta filial" });
  let gravadas = 0, status = 0, ignoradas = 0;
  for (const e of arr(ev["entry"])) {
    for (const ch of arr(obj(e)["changes"])) {
      const c = obj(ch);
      if (c["field"] !== "messages") { ignoradas++; continue; }
      const v = obj(c["value"]);
      const pid = str(obj(v["metadata"])["phone_number_id"]);
      if (pid !== meuNumero) { ignoradas++; continue; } // evento de outro número: não é desta oficina
      const nomes = new Map<string, string>();
      for (const ct of arr(v["contacts"])) { const k = obj(ct); const w = str(k["wa_id"]); const n = str(obj(k["profile"])["name"]); if (w && n) nomes.set(w, n); }
      for (const mm of arr(v["messages"])) {
        const m = obj(mm);
        const de = str(m["from"]), id = str(m["id"]);
        if (!de || !id) continue;
        const t = textoDe(m);
        const ts = Number(m["timestamp"]);
        const { error } = await db.rpc("whatsapp_registrar_mensagem", {
          p_filial: filial, p_wa_id: `${de}@c.us`, p_telefone: de, p_nome: nomes.get(de) ?? null, p_waha_id: id, p_direcao: "entrada",
          p_tipo: t.tipo, p_texto: t.texto, p_tem_midia: t.midia, p_enviada_em: new Date(Number.isFinite(ts) ? ts * 1000 : Date.now()).toISOString(),
          p_anuncio: anuncioDe(m),
        });
        if (error) return json(500, { erro: error.message });
        gravadas++;
      }
      for (const ss of arr(v["statuses"])) {
        const s = obj(ss);
        const id = str(s["id"]), st = str(s["status"]);
        if (!id || !st || ACK[st] == null) continue;
        const erros = arr(s["errors"]).map(obj);
        const motivo = erros.length ? `${str(erros[0]!["title"]) ?? ""} ${str(obj(erros[0]!["error_data"])["details"]) ?? ""}`.trim().slice(0, 500) : null;
        // a Meta pode mandar fora de ordem: o status só avança (enviada → entregue → lida); falha sempre vale
        let q = db.from("whatsapp_mensagens").update({ ack: ACK[st], ...(motivo ? { erro: motivo } : {}) }).eq("filial_id", filial).eq("waha_id", id);
        if (ACK[st]! > 0) q = q.or(`ack.is.null,ack.lt.${ACK[st]}`);
        await q;
        status++;
      }
    }
  }
  await gravarConfig(db, filial, { meta_ultimo_evento_em: new Date().toISOString() });
  return json(200, { ok: true, gravadas, status, ignoradas });
});
