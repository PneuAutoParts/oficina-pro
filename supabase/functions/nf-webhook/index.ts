// NF-EMI-002 — Edge Function nf-webhook: aviso do provedor (Focus NFe) de que a nota mudou de situação.
// Não confia no conteúdo do aviso: usa só a referência (id da nota) e PERGUNTA de novo ao provedor, com a chave
// guardada no cofre, antes de atualizar. Aviso falso ou repetido não muda nada. Sem sessão de usuário (verify_jwt off).
import { createClient } from "npm:@supabase/supabase-js@2";

const ok = () => new Response("ok", { status: 200 });
const base = (amb: string) => amb === "producao" ? "https://api.focusnfe.com.br" : "https://homologacao.focusnfe.com.br";
const t = (v: unknown) => String(v ?? "").trim();

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  let body: Record<string, unknown> = {}; try { body = await req.json(); } catch { return ok(); }
  const ref = t(body.ref);
  if (!/^[0-9a-f-]{36}$/i.test(ref)) return ok();
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: n } = await admin.from("nf_emissoes").select("id, filial_id, tipo, status, ambiente, provedor, provedor_ref").eq("provedor_ref", ref).eq("provedor", "focus_nfe").maybeSingle();
  if (!n || !["enviando", "autorizada"].includes(String(n.status))) return ok();
  const { data: tk } = await admin.rpc("fiscal_ler_token_provedor", { p_filial: n.filial_id });
  if (!tk) return ok();
  const amb = n.ambiente === "producao" ? "producao" : "homologacao";
  const r = await fetch(`${base(amb)}/v2/${n.tipo}/${ref}`, { headers: { Authorization: `Basic ${btoa(`${tk}:`)}` } });
  let j: Record<string, unknown> = {}; try { j = await r.json(); } catch { return ok(); }
  const st = String(j.status ?? "");
  const url = (c: unknown) => (c ? (String(c).startsWith("http") ? String(c) : `${base(amb)}${c}`) : null);
  const campos: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (st === "autorizado" && n.status !== "autorizada") {
    Object.assign(campos, { status: "autorizada", emitida_em: new Date().toISOString(), numero: j.numero ? String(j.numero) : null, serie: j.serie ? String(j.serie) : null,
      chave: n.tipo === "nfse" ? null : (j.chave_nfe ? String(j.chave_nfe).replace(/^NFe/, "") : null), protocolo: j.protocolo ? String(j.protocolo) : null,
      codigo_verificacao: j.codigo_verificacao ? String(j.codigo_verificacao) : null, xml_url: url(j.caminho_xml_nota_fiscal),
      pdf_url: n.tipo === "nfse" ? (j.url ? String(j.url) : url(j.caminho_pdf_nota_fiscal)) : url(j.caminho_danfe), mensagem: t(j.mensagem_sefaz) || "Autorizada." });
  } else if (st === "cancelado" && n.status !== "cancelada") {
    Object.assign(campos, { status: "cancelada", cancelada_em: new Date().toISOString(), mensagem: "Cancelada no provedor." });
  } else if ((st.startsWith("erro") || st === "denegado") && n.status === "enviando") {
    const erros = Array.isArray(j.erros) ? (j.erros as Array<Record<string, unknown>>).map((e) => t(e.mensagem)).join(" | ") : "";
    Object.assign(campos, { status: "rejeitada", mensagem: erros || t(j.mensagem_sefaz) || "Rejeitada pelo órgão." });
  } else return ok();
  await admin.from("nf_emissoes").update(campos).eq("id", n.id);
  return ok();
});
