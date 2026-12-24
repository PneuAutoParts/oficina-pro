// F9 / FEAT-NF-002 fase 2a — certificado digital A1 (.pfx) da empresa.
// POST ?acao=enviar  { pfx_base64, senha }  → abre o .pfx com a senha, confere chave privada e validade, lê titular/CNPJ
//                                             (padrão ICP-Brasil: OID 2.16.76.1.3.3 ou "RAZÃO:CNPJ" no CN) e guarda no Vault.
// POST ?acao=remover                         → apaga o certificado do Vault.
// Só super_admin/gerencial. O arquivo e a senha nunca voltam para o navegador nem ficam em tabela.
import { createClient } from "npm:@supabase/supabase-js@2";
import forge from "npm:node-forge@1.3.1";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
type Obj = Record<string, unknown>;
const json = (status: number, body: Obj) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const MAX_PFX = 64 * 1024; // um A1 tem poucos KB

/** CNPJ do titular: extensão ICP-Brasil (otherName 2.16.76.1.3.3) no SubjectAltName, senão "NOME:CNPJ" no CN */
function cnpjDoCertificado(cert: forge.pki.Certificate): string | null {
  try {
    const ext = cert.getExtension("subjectAltName") as { value?: string } | null;
    if (ext?.value) {
      const asn = forge.asn1.fromDer(ext.value);
      for (const nome of (asn.value as forge.asn1.Asn1[])) {
        if (nome.tagClass === forge.asn1.Class.CONTEXT_SPECIFIC && nome.type === 0) {
          const partes = nome.value as forge.asn1.Asn1[];
          const oid = forge.asn1.derToOid(partes[0]!.value as string);
          if (oid === "2.16.76.1.3.3") {
            const bruto = JSON.stringify(partes[1]);
            const m = bruto.match(/\d{14}/);
            if (m) return m[0];
          }
        }
      }
    }
  } catch { /* segue para o CN */ }
  const cn = String(cert.subject.getField("CN")?.value ?? "");
  const m = cn.match(/(\d{14})\s*$/) ?? cn.match(/\d{14}/);
  return m ? m[0] ?? m[1] ?? null : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json(405, { erro: "método não permitido" });
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json(401, { erro: "faça login" });
  const usuario = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${jwt}` } },
  });
  const { data: u } = await usuario.auth.getUser(jwt);
  const { data: ctx } = await usuario.rpc("fiscal_contexto_usuario");
  const c = (Array.isArray(ctx) ? ctx[0] : ctx) as { filial_id?: string; papel?: string } | null;
  if (!u?.user || !c?.filial_id) return json(403, { erro: "sem acesso" });
  if (!["super_admin", "gerencial"].includes(c.papel ?? "")) return json(403, { erro: "Só o administrador da empresa gerencia o certificado digital." });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const acao = new URL(req.url).searchParams.get("acao");

  if (acao === "remover") {
    const { error } = await admin.rpc("fiscal_remover_certificado", { p_filial: c.filial_id });
    return error ? json(500, { erro: error.message }) : json(200, { ok: true });
  }
  if (acao !== "enviar") return json(400, { erro: "ação inválida" });

  let corpo: Obj;
  try { corpo = await req.json(); } catch { return json(400, { erro: "envie o arquivo e a senha" }); }
  const b64 = String(corpo["pfx_base64"] ?? "").replace(/^data:[^,]*,/, "");
  const senha = String(corpo["senha"] ?? "");
  if (!b64) return json(400, { erro: "Escolha o arquivo do certificado (.pfx ou .p12)." });
  if (b64.length > MAX_PFX * 1.4) return json(400, { erro: "Arquivo grande demais para um certificado A1." });

  let cert: forge.pki.Certificate | null = null; let temChave = false;
  try {
    const der = forge.util.decode64(b64);
    const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(der), false, senha);
    const certs = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? [];
    const chaves = [...(p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] ?? []),
                    ...(p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] ?? [])];
    temChave = chaves.some((k) => !!k.key);
    // certificado do titular = o que não é de autoridade certificadora (ou o primeiro)
    cert = (certs.map((b) => b.cert).filter(Boolean) as forge.pki.Certificate[])
      .sort((a, b) => Number(!!a.getExtension("basicConstraints") && (a.getExtension("basicConstraints") as { cA?: boolean }).cA) - Number(!!b.getExtension("basicConstraints") && (b.getExtension("basicConstraints") as { cA?: boolean }).cA))[0] ?? null;
  } catch (e) {
    const m = String((e as Error)?.message ?? e);
    if (/mac|password|invalid/i.test(m)) return json(400, { erro: "Senha incorreta ou arquivo não é um certificado .pfx/.p12." });
    return json(400, { erro: "Não foi possível abrir o certificado: " + m.slice(0, 120) });
  }
  if (!cert) return json(400, { erro: "O arquivo não tem certificado." });
  if (!temChave) return json(400, { erro: "O arquivo não tem a chave privada (exporte o A1 COM a chave privada)." });
  const agora = new Date();
  if (cert.validity.notAfter < agora) return json(400, { erro: `Certificado vencido em ${cert.validity.notAfter.toLocaleDateString("pt-BR")}.` });
  if (cert.validity.notBefore > agora) return json(400, { erro: "Certificado ainda não está válido." });

  const meta = {
    titular: String(cert.subject.getField("CN")?.value ?? "").slice(0, 200),
    cnpj: cnpjDoCertificado(cert),
    emissor: String(cert.issuer.getField("CN")?.value ?? cert.issuer.getField("O")?.value ?? "").slice(0, 200),
    serial: cert.serialNumber,
    valido_de: cert.validity.notBefore.toISOString(),
    valido_ate: cert.validity.notAfter.toISOString(),
  };
  const { error } = await admin.rpc("fiscal_salvar_certificado", { p_filial: c.filial_id, p_pfx_base64: b64, p_senha: senha, p_meta: meta, p_usuario: u.user.id });
  if (error) return json(500, { erro: error.message });
  return json(200, { ok: true, certificado: meta });
});
