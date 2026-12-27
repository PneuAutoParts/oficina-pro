// NF-EMI-002 — Edge Function nf-transmitir: transmite as notas geradas da OS pelo provedor da oficina.
// POST { acao, ... } com a sessão do usuário. Conferido AQUI, no servidor:
//   - perfil ativo; nota da filial do usuário (lida com a sessão dele: RLS de nf_emissoes = gestão + financeiro);
//   - plano Fiscal ou Completo (plano_permite); provedor escolhido e chave no cofre (menos no "simulado").
// Ações:
//   transmitir { id }               → só nota "pronta" sem erro; envia e marca "enviando" (ou já o resultado)
//   consultar  { id }               → pergunta a situação ao provedor e atualiza (autorizada / rejeitada)
//   cancelar   { id, justificativa } → cancela nota autorizada (15 a 255 caracteres)
//   salvar_chave { chave } / remover_chave → chave do provedor no cofre (só super_admin e gerencial)
// Provedores: "simulado" (homologação, sem valor fiscal) e "focus_nfe" (Focus NFe, API v2). Os demais: ainda não ligados.
// PDV-002: NFC-e (modelo 65, venda balcão) também é transmitida; na autorização grava o QR Code e a URL de consulta
// (para a DANFE NFC-e). O atendente pode transmitir a NFC-e do balcão (a leitura da nota com a sessão dele confere).
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
type Obj = Record<string, unknown>;
const resposta = (status: number, body: Obj) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const d = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const t = (v: unknown) => String(v ?? "").trim();

interface Nota { id: string; filial_id: string; tipo: "nfse" | "nfe" | "nfce"; status: string; ambiente: string | null; serie: string | null;
  tomador: Obj; itens: Obj[]; totais: Obj; pendencias: Array<{ g: string; t: string }>; provedor: string | null; provedor_ref: string | null; os_id: string | null }
interface Fiscal { cnpj: string | null; uf: string | null; ambiente: string | null; inscricao_municipal: string | null; inscricao_estadual: string | null;
  codigo_municipio: string | null; regime_tributario: string | null; provedor: string | null; nfse_item_lista: string | null; nfse_codigo_municipal: string | null; nfse_iss_retido: boolean | null }
type Resultado = { status: "enviando" | "autorizada" | "rejeitada" | "cancelada"; numero?: string | null; serie?: string | null; chave?: string | null; protocolo?: string | null;
  codigo_verificacao?: string | null; xml_url?: string | null; pdf_url?: string | null; mensagem?: string | null; qrcode_url?: string | null; url_consulta?: string | null };

// ── Focus NFe (https://focusnfe.com.br/doc) ───────────────────────────────────────────────────────────
const focusBase = (amb: string) => amb === "producao" ? "https://api.focusnfe.com.br" : "https://homologacao.focusnfe.com.br";
async function focus(token: string, amb: string, metodo: string, caminho: string, corpo?: Obj): Promise<{ status: number; json: Obj }> {
  const r = await fetch(`${focusBase(amb)}${caminho}`, {
    method: metodo, headers: { Authorization: `Basic ${btoa(`${token}:`)}`, "Content-Type": "application/json" },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  });
  let json: Obj = {}; try { json = await r.json(); } catch { /* sem corpo */ }
  return { status: r.status, json };
}
async function ibgeDoCep(cep: string): Promise<string | null> {
  if (cep.length !== 8) return null;
  try { const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`); const j = await r.json(); return j?.ibge ? String(j.ibge) : null; } catch { return null; }
}
async function payloadFocus(n: Nota, f: Fiscal): Promise<Obj> {
  const tom = n.tomador, doc = d(tom.cpf_cnpj), cep = d(tom.cep);
  const agora = new Date().toISOString();
  if (n.tipo === "nfse") {
    const ibge = await ibgeDoCep(cep);
    const tot = n.totais;
    return {
      data_emissao: agora,
      prestador: { cnpj: d(f.cnpj), inscricao_municipal: t(f.inscricao_municipal), codigo_municipio: t(f.codigo_municipio) },
      tomador: {
        ...(doc.length === 14 ? { cnpj: doc } : doc.length === 11 ? { cpf: doc } : {}), razao_social: t(tom.nome),
        ...(t(tom.email) ? { email: t(tom.email) } : {}), ...(d(tom.telefone) ? { telefone: d(tom.telefone) } : {}),
        endereco: { logradouro: t(tom.endereco), numero: t(tom.numero) || "S/N", ...(t(tom.complemento) ? { complemento: t(tom.complemento) } : {}),
          bairro: t(tom.bairro), ...(ibge ? { codigo_municipio: ibge } : {}), uf: t(tom.uf), cep },
      },
      servico: {
        discriminacao: n.itens.map((i) => `${t(i.descricao)} (${Number(i.quantidade ?? 1)} x R$ ${Number(i.valor_unitario ?? 0).toFixed(2)})`).join("; ").slice(0, 2000),
        valor_servicos: Number(tot.valor_servicos ?? 0), ...(Number(tot.desconto ?? 0) > 0 ? { desconto_incondicionado: Number(tot.desconto) } : {}),
        aliquota: Number(tot.aliquota_iss ?? 0), iss_retido: !!tot.iss_retido,
        item_lista_servico: d(tot.item_lista ?? f.nfse_item_lista), ...(t(tot.codigo_municipal ?? f.nfse_codigo_municipal) ? { codigo_tributario_municipio: t(tot.codigo_municipal ?? f.nfse_codigo_municipal) } : {}),
      },
    };
  }
  // NF-e (peças) e NFC-e (balcão): mesmos itens
  const descTotal = Number(n.totais.desconto ?? 0), bruto = n.itens.reduce((s, i) => s + Number(i.valor_total ?? 0), 0);
  let descRest = Math.round(descTotal * 100);
  const items = n.itens.map((i, k) => {
    const vt = Number(i.valor_total ?? 0);
    const desc = k === n.itens.length - 1 ? descRest : Math.round(bruto > 0 ? (descTotal * vt / bruto) * 100 : 0);
    descRest -= desc;
    return {
      numero_item: k + 1, codigo_produto: t(i.codigo) || String(k + 1), descricao: t(i.descricao).slice(0, 120), cfop: t(i.cfop) || "5102",
      unidade_comercial: t(i.unidade) || "UN", quantidade_comercial: Number(i.quantidade ?? 1), valor_unitario_comercial: Number(i.valor_unitario ?? 0),
      unidade_tributavel: t(i.unidade) || "UN", quantidade_tributavel: Number(i.quantidade ?? 1), valor_unitario_tributavel: Number(i.valor_unitario ?? 0),
      valor_bruto: vt, ...(desc > 0 ? { valor_desconto: desc / 100 } : {}), codigo_ncm: d(i.ncm), icms_origem: 0,
      icms_situacao_tributaria: t(i.csosn) || "102", pis_situacao_tributaria: "07", cofins_situacao_tributaria: "07",
    };
  });
  if (n.tipo === "nfce") {
    // forma de pagamento (tPag): 01 dinheiro, 02 cheque, 03 crédito, 04 débito, 05 crédito loja, 15 boleto, 17 PIX, 18 transferência
    const TPAG: Record<string, string> = { dinheiro: "01", cheque: "02", credito: "03", debito: "04", parcelado: "05", boleto: "15", pix: "17", transferencia: "18" };
    const pags = (Array.isArray(n.totais.pagamentos) ? n.totais.pagamentos as Obj[] : []).filter((p) => Number(p.valor ?? 0) > 0);
    const total = Number(n.totais.valor_total ?? 0);
    const formas = (pags.length ? pags : [{ forma: "dinheiro", valor: total }]).map((p) => {
      const cod = TPAG[t(p.forma)] ?? "99";
      return { forma_pagamento: cod, valor_pagamento: Number(Number(p.valor ?? 0).toFixed(2)), ...(["03", "04", "17"].includes(cod) ? { tipo_integracao: 2 } : {}) };
    });
    return {
      natureza_operacao: "Venda ao consumidor", data_emissao: agora, tipo_documento: 1, finalidade_emissao: 1, local_destino: 1,
      consumidor_final: 1, presenca_comprador: 1, modalidade_frete: 9, cnpj_emitente: d(f.cnpj), ...(n.serie ? { serie: n.serie } : {}),
      ...(doc.length === 14 ? { cnpj_destinatario: doc } : doc.length === 11 ? { cpf_destinatario: doc } : {}),
      ...(doc && t(tom.nome) ? { nome_destinatario: t(tom.nome) } : {}),
      indicador_inscricao_estadual_destinatario: 9, items, formas_pagamento: formas,
    };
  }
  return {
    natureza_operacao: "Venda de mercadoria", data_emissao: agora, tipo_documento: 1, finalidade_emissao: 1,
    local_destino: t(tom.uf) && t(f.uf) && t(tom.uf) !== t(f.uf) ? 2 : 1, consumidor_final: 1, presenca_comprador: 1, modalidade_frete: 9,
    cnpj_emitente: d(f.cnpj), ...(n.serie ? { serie: n.serie } : {}),
    nome_destinatario: t(tom.nome), ...(doc.length === 14 ? { cnpj_destinatario: doc } : { cpf_destinatario: doc }),
    logradouro_destinatario: t(tom.endereco), numero_destinatario: t(tom.numero) || "S/N", bairro_destinatario: t(tom.bairro),
    municipio_destinatario: t(tom.cidade), uf_destinatario: t(tom.uf), cep_destinatario: cep,
    ...(d(tom.telefone) ? { telefone_destinatario: d(tom.telefone) } : {}), ...(t(tom.email) ? { email_destinatario: t(tom.email) } : {}),
    indicador_inscricao_estadual_destinatario: 9, items,
  };
}
function lerFocus(n: Nota, amb: string, j: Obj): Resultado {
  const st = String(j.status ?? ""), base = focusBase(amb);
  const url = (c: unknown) => (c ? (String(c).startsWith("http") ? String(c) : `${base}${c}`) : null);
  const erros = Array.isArray(j.erros) ? (j.erros as Obj[]).map((e) => t(e.mensagem)).filter(Boolean).join(" | ") : "";
  if (st === "autorizado") return {
    status: "autorizada", numero: j.numero ? String(j.numero) : null, serie: j.serie ? String(j.serie) : null,
    chave: n.tipo === "nfse" ? null : (j.chave_nfe ? String(j.chave_nfe).replace(/^NFe/, "") : null),
    protocolo: j.protocolo ? String(j.protocolo) : null, codigo_verificacao: j.codigo_verificacao ? String(j.codigo_verificacao) : null,
    xml_url: url(j.caminho_xml_nota_fiscal), pdf_url: n.tipo === "nfse" ? (j.url ? String(j.url) : url(j.caminho_pdf_nota_fiscal)) : url(j.caminho_danfe),
    ...(n.tipo === "nfce" ? { qrcode_url: j.qrcode_url ? String(j.qrcode_url) : null, url_consulta: j.url_consulta_nf ? String(j.url_consulta_nf) : null } : {}),
    mensagem: t(j.mensagem_sefaz) || "Autorizada.",
  };
  if (st === "cancelado") return { status: "cancelada", mensagem: "Cancelada no provedor." };
  if (st.startsWith("erro") || st === "denegado") return { status: "rejeitada", mensagem: erros || t(j.mensagem_sefaz) || t(j.mensagem) || "Rejeitada pelo órgão." };
  return { status: "enviando", mensagem: "Em processamento no provedor." };
}

// ── simulado (homologação, sem valor fiscal) ─────────────────────────────────────────────────────────
async function simulado(admin: SupabaseClient, n: Nota): Promise<Resultado> {
  const { count } = await admin.from("nf_emissoes").select("id", { count: "exact", head: true })
    .eq("filial_id", n.filial_id).eq("tipo", n.tipo).eq("provedor", "simulado").not("numero", "is", null);
  const numero = `SIM-${String((count ?? 0) + 1).padStart(4, "0")}`;
  if (n.tipo === "nfce") { // chave e QR Code de mentira, só para conferir a DANFE (não são válidos na SEFAZ)
    const chave = Array.from({ length: 44 }, () => Math.floor(Math.random() * 10)).join("");
    return { status: "autorizada", numero, serie: n.serie ?? "1", chave, protocolo: `SIMULACAO${Date.now()}`,
      qrcode_url: `SIMULACAO-SEM-VALOR-FISCAL?chave=${chave}`, url_consulta: "(simulação: sem consulta na SEFAZ)",
      mensagem: "SIMULAÇÃO em homologação: sem valor fiscal. Nada foi enviado à SEFAZ." };
  }
  return { status: "autorizada", numero, serie: n.serie ?? "1",
    mensagem: "SIMULAÇÃO em homologação: sem valor fiscal. Nada foi enviado à prefeitura nem à SEFAZ." };
}

async function gravar(admin: SupabaseClient, id: string, r: Resultado, extra: Obj = {}) {
  const campos: Obj = { status: r.status, mensagem: r.mensagem ?? null, updated_at: new Date().toISOString(), ...extra };
  for (const k of ["numero", "serie", "chave", "protocolo", "codigo_verificacao", "xml_url", "pdf_url", "qrcode_url", "url_consulta"] as const) if (r[k] !== undefined && r[k] !== null) campos[k] = r[k];
  if (r.status === "autorizada") campos.emitida_em = new Date().toISOString();
  if (r.status === "cancelada") campos.cancelada_em = new Date().toISOString();
  const { error } = await admin.from("nf_emissoes").update(campos).eq("id", id);
  if (error) throw new Error(error.message);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return resposta(405, { erro: "Método não permitido." });
  const url = Deno.env.get("SUPABASE_URL")!, anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const auth = req.headers.get("Authorization") ?? "";
  const usuario = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: quem } = await admin.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (!quem?.user) return resposta(401, { erro: "Sessão inválida." });
  const { data: ctx } = await usuario.rpc("fiscal_contexto_usuario");
  const c = (Array.isArray(ctx) ? ctx[0] : ctx) as { filial_id: string; papel: string } | null;
  if (!c?.filial_id) return resposta(403, { erro: "Usuário sem acesso ativo." });

  let body: Obj; try { body = await req.json(); } catch { return resposta(400, { erro: "JSON inválido." }); }
  const acao = String(body.acao ?? "");

  try {
    if (acao === "salvar_chave" || acao === "remover_chave") {
      if (!["super_admin", "gerencial"].includes(c.papel)) return resposta(403, { erro: "Só o administrador ou o gerente cadastra a chave do provedor." });
      if (acao === "remover_chave") { const { error } = await admin.rpc("fiscal_remover_token_provedor", { p_filial: c.filial_id }); if (error) throw new Error(error.message); return resposta(200, { ok: true }); }
      const chave = t(body.chave);
      if (chave.length < 8 || chave.length > 500) return resposta(400, { erro: "Chave de acesso inválida." });
      const { error } = await admin.rpc("fiscal_salvar_token_provedor", { p_filial: c.filial_id, p_token: chave });
      if (error) throw new Error(error.message);
      return resposta(200, { ok: true });
    }

    const { data: permite } = await usuario.rpc("plano_permite", { p_minimo: "fiscal" });
    if (permite !== true) return resposta(403, { erro: "A emissão de notas faz parte do plano Fiscal ou superior.", plano: true });

    // a nota é lida com a sessão do usuário: se ele não pode ver, não pode transmitir
    const { data: nota } = await usuario.from("nf_emissoes").select("*").eq("id", String(body.id ?? "")).maybeSingle();
    if (!nota) return resposta(404, { erro: "Nota não encontrada." });
    const n = nota as unknown as Nota;
    const { data: fc } = await admin.from("fiscal_config").select("cnpj, uf, ambiente, inscricao_municipal, inscricao_estadual, codigo_municipio, regime_tributario, provedor, nfse_item_lista, nfse_codigo_municipal, nfse_iss_retido").eq("filial_id", n.filial_id).maybeSingle();
    const f = (fc ?? {}) as Fiscal;
    const amb = f.ambiente === "producao" ? "producao" : "homologacao";
    const provedor = acao === "transmitir" ? (f.provedor ?? "nenhum") : (n.provedor ?? f.provedor ?? "nenhum");

    if (provedor === "nenhum") return resposta(400, { erro: "Escolha o provedor de notas em Configurações → Fiscal." });
    if (provedor === "simulado" && amb !== "homologacao") return resposta(400, { erro: "O provedor simulado só funciona em homologação." });
    if (!["simulado", "focus_nfe"].includes(provedor)) return resposta(400, { erro: "Este provedor ainda não está ligado no sistema. Use Focus NFe ou fale com o suporte." });
    let token = "";
    if (provedor !== "simulado") {
      const { data: tk } = await admin.rpc("fiscal_ler_token_provedor", { p_filial: n.filial_id });
      token = String(tk ?? "");
      if (!token) return resposta(400, { erro: "Cadastre a chave de acesso do provedor em Configurações → Fiscal." });
    }

    if (acao === "transmitir") {
      if (n.status !== "pronta") return resposta(400, { erro: "Só nota pronta pode ser transmitida." });
      if ((n.pendencias ?? []).some((p) => p.g === "erro")) return resposta(400, { erro: "Corrija as pendências da nota antes de transmitir." });
      // trava: marca "enviando" só se ainda estiver "pronta" (evita envio duplo por dois cliques)
      const { data: trava } = await admin.from("nf_emissoes").update({ status: "enviando", provedor, provedor_ref: n.id, ambiente: amb, mensagem: "Enviando…", updated_at: new Date().toISOString() })
        .eq("id", n.id).eq("status", "pronta").select("id");
      if (!trava?.length) return resposta(409, { erro: "Esta nota já está sendo transmitida." });
      if (provedor === "simulado") { const r = await simulado(admin, n); await gravar(admin, n.id, r); return resposta(200, { resultado: r }); }
      const caminho = `/v2/${n.tipo}?ref=${n.id}`;
      let envio: { status: number; json: Obj };
      try { envio = await focus(token, amb, "POST", caminho, await payloadFocus(n, f)); }
      catch {
        await admin.from("nf_emissoes").update({ status: "pronta", mensagem: "Sem resposta do provedor: a nota não foi enviada. Transmita de novo.", updated_at: new Date().toISOString() }).eq("id", n.id);
        return resposta(503, { erro: "Sem resposta do provedor. A nota voltou para pronta: transmita de novo." });
      }
      if (envio.status === 401 || envio.status === 403) { // chave errada/sem permissão: não é rejeição do órgão — a nota volta para pronta
        await admin.from("nf_emissoes").update({ status: "pronta", mensagem: "O provedor recusou a chave de acesso. Confira a chave em Configurações → Fiscal e transmita de novo.", updated_at: new Date().toISOString() }).eq("id", n.id);
        return resposta(400, { erro: `O provedor recusou a chave de acesso (${t(envio.json.mensagem) || `HTTP ${envio.status}`}). Confira em Configurações → Fiscal.` });
      }
      if (envio.status >= 400) {
        const msg = (Array.isArray(envio.json.erros) ? (envio.json.erros as Obj[]).map((e) => t(e.mensagem)).join(" | ") : "") || t(envio.json.mensagem) || `Provedor recusou (HTTP ${envio.status}).`;
        const r: Resultado = { status: "rejeitada", mensagem: msg }; await gravar(admin, n.id, r); return resposta(200, { resultado: r });
      }
      const r = lerFocus(n, amb, envio.json); await gravar(admin, n.id, r); return resposta(200, { resultado: r });
    }

    if (acao === "consultar") {
      if (n.status !== "enviando" && n.status !== "autorizada") return resposta(400, { erro: "Nada a consultar nesta nota." });
      if (provedor === "simulado") return resposta(200, { resultado: { status: n.status } });
      const q = await focus(token, n.ambiente ?? amb, "GET", `/v2/${n.tipo}/${n.provedor_ref ?? n.id}`);
      if (q.status === 404 && n.status === "enviando") { // não chegou ao provedor: libera para enviar de novo
        await admin.from("nf_emissoes").update({ status: "pronta", mensagem: "A nota não chegou ao provedor. Transmita de novo.", updated_at: new Date().toISOString() }).eq("id", n.id);
        return resposta(200, { resultado: { status: "pronta", mensagem: "A nota não chegou ao provedor. Transmita de novo." } });
      }
      const r = lerFocus(n, n.ambiente ?? amb, q.json);
      if (r.status !== n.status) await gravar(admin, n.id, r);
      return resposta(200, { resultado: r });
    }

    if (acao === "cancelar") {
      if (!["super_admin", "gerencial", "gestor", "financeiro"].includes(c.papel)) return resposta(403, { erro: "Sem permissão para cancelar notas." });
      if (n.status !== "autorizada") return resposta(400, { erro: "Só nota autorizada pode ser cancelada." });
      const just = t(body.justificativa);
      if (just.length < 15 || just.length > 255) return resposta(400, { erro: "A justificativa precisa ter de 15 a 255 caracteres." });
      if (provedor === "simulado") { const r: Resultado = { status: "cancelada", mensagem: `Cancelada (simulação): ${just}` }; await gravar(admin, n.id, r); return resposta(200, { resultado: r }); }
      const cx = await focus(token, n.ambiente ?? amb, "DELETE", `/v2/${n.tipo}/${n.provedor_ref ?? n.id}`, { justificativa: just });
      const st = String(cx.json.status ?? "");
      if (cx.status >= 400 || (st && st !== "cancelado")) return resposta(400, { erro: t(cx.json.mensagem) || t(cx.json.mensagem_sefaz) || "O provedor não aceitou o cancelamento." });
      const r: Resultado = { status: "cancelada", mensagem: `Cancelada: ${just}` }; await gravar(admin, n.id, r); return resposta(200, { resultado: r });
    }
    return resposta(400, { erro: "Ação desconhecida." });
  } catch (e) {
    return resposta(500, { erro: e instanceof Error ? e.message : "Erro ao transmitir." });
  }
});
