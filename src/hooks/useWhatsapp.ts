// FEAT-CRM-001 · CRM-1 — dados do WhatsApp (WAHA): contatos, mensagens em tempo real, origens/links rastreáveis e métricas.
// Gravação das mensagens: só pelo servidor (Edge Function whatsapp-webhook). A tela lê e reclassifica a origem.
import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export type OrigemTipo = "link" | "anuncio" | "cliente_base" | "indicacao" | "nao_identificado" | "outro";
export const ORIGEM_NOME: Record<OrigemTipo, string> = {
  link: "Link rastreável",
  anuncio: "Anúncio (Meta)",
  cliente_base: "Cliente da base",
  indicacao: "Indicação",
  nao_identificado: "Não identificado",
  outro: "Outro",
};

export type ProvedorWA = "meta" | "waha";
export interface WhatsappConfig {
  /** FEAT-CRM-002: como a empresa conecta o WhatsApp — API oficial da Meta ou WAHA (auto-hospedado) */
  provedor: ProvedorWA | null;
  waha_url: string;
  sessao: string;
  numero: string;
  status: string | null;
  status_em: string | null;
  conectado_como: string | null;
  waha_hmac_definida_em: string | null;
  waha_api_key_definida_em: string | null;
  // ---- Meta (WhatsApp Business Platform / Cloud API) ----
  meta_phone_number_id: string;
  meta_waba_id: string;
  meta_api_versao: string;
  meta_token_definida_em: string | null;
  meta_app_secret_definida_em: string | null;
  meta_verify_token_definida_em: string | null;
  meta_webhook_verificado_em: string | null;
  meta_ultimo_evento_em: string | null;
  meta_status: string | null;
  meta_status_em: string | null;
  meta_erro: string | null;
  meta_numero_exibicao: string | null;
  meta_nome_verificado: string | null;
  meta_qualidade: string | null;
  meta_limite: string | null;
}
export function lerWhatsappConfig(raw: unknown): WhatsappConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const s = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : null);
  return {
    waha_url: s("waha_url") ?? "", sessao: s("sessao") ?? "default", numero: s("numero") ?? "",
    status: s("status"), status_em: s("status_em"), conectado_como: s("conectado_como"),
    waha_hmac_definida_em: s("waha_hmac_definida_em"), waha_api_key_definida_em: s("waha_api_key_definida_em"),
    provedor: r["provedor"] === "meta" || r["provedor"] === "waha" ? (r["provedor"] as ProvedorWA) : null,
    meta_phone_number_id: s("meta_phone_number_id") ?? "", meta_waba_id: s("meta_waba_id") ?? "", meta_api_versao: s("meta_api_versao") ?? "v23.0",
    meta_token_definida_em: s("meta_token_definida_em"), meta_app_secret_definida_em: s("meta_app_secret_definida_em"),
    meta_verify_token_definida_em: s("meta_verify_token_definida_em"), meta_webhook_verificado_em: s("meta_webhook_verificado_em"),
    meta_ultimo_evento_em: s("meta_ultimo_evento_em"), meta_status: s("meta_status"), meta_status_em: s("meta_status_em"), meta_erro: s("meta_erro"),
    meta_numero_exibicao: s("meta_numero_exibicao"), meta_nome_verificado: s("meta_nome_verificado"), meta_qualidade: s("meta_qualidade"), meta_limite: s("meta_limite"),
  };
}

export interface ContatoWA {
  id: string;
  wa_id: string;
  telefone: string | null;
  nome_whatsapp: string | null;
  cliente_id: string | null;
  ja_era_cliente: boolean;
  primeiro_contato_em: string;
  ultimo_contato_em: string;
  primeira_mensagem: string | null;
  origem: OrigemTipo;
  origem_id: string | null;
  origem_detalhe: string | null;
  origem_por: "automatico" | "manual";
  recebidas: number;
  enviadas: number;
  primeira_resposta_em: string | null;
  nao_lidas: number;
  clientes?: { nome: string } | null;
  whatsapp_origens?: { nome: string } | null;
}
export interface MensagemWA { id: string; direcao: "entrada" | "saida"; tipo: string; texto: string | null; tem_midia: boolean; ack: number | null; enviada_em: string; erro?: string | null }
export interface OrigemWA { id: string; nome: string; codigo: string | null; mensagem: string | null; ativo: boolean; created_at: string }

export function nomeContato(c: Pick<ContatoWA, "nome_whatsapp" | "telefone" | "clientes">, ddi = "55"): string {
  return c.clientes?.nome ?? c.nome_whatsapp ?? (c.telefone ? formatarTelefone(c.telefone, ddi) : "Contato sem número");
}
/** mostra o telefone: Brasil como (11) 99999-9999; outros países como +DDI número */
export function formatarTelefone(t: string, ddi = "55"): string {
  const tudo = t.replace(/\D/g, "");
  if (ddi !== "55") return tudo.startsWith(ddi) ? `+${ddi} ${tudo.slice(ddi.length)}` : t;
  const d = tudo.replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}
export const nomeOrigem = (c: Pick<ContatoWA, "origem" | "whatsapp_origens">) =>
  c.origem === "link" && c.whatsapp_origens?.nome ? c.whatsapp_origens.nome : ORIGEM_NOME[c.origem] ?? c.origem;

const CAMPOS_CONTATO = "id,wa_id,telefone,nome_whatsapp,cliente_id,ja_era_cliente,primeiro_contato_em,ultimo_contato_em,primeira_mensagem,origem,origem_id,origem_detalhe,origem_por,recebidas,enviadas,primeira_resposta_em,nao_lidas,clientes(nome),whatsapp_origens(nome)";

export function useContatosWA(filtro: { busca: string; somenteNovos: boolean; origem: string }) {
  return useQuery({
    queryKey: ["wa-contatos", filtro],
    queryFn: async () => {
      let q = supabase.from("whatsapp_contatos").select(CAMPOS_CONTATO).order("ultimo_contato_em", { ascending: false }).limit(300);
      if (filtro.somenteNovos) q = q.eq("ja_era_cliente", false);
      if (filtro.origem) q = filtro.origem.startsWith("o:") ? q.eq("origem_id", filtro.origem.slice(2)) : q.eq("origem", filtro.origem);
      const b = filtro.busca.trim();
      if (b) {
        const dig = b.replace(/\D/g, "");
        q = dig.length >= 4 ? q.ilike("telefone", `%${dig}%`) : q.ilike("nome_whatsapp", `%${b.replace(/[%_,()]/g, " ")}%`);
      }
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as ContatoWA[];
    },
  });
}

export function useMensagensWA(contatoId: string | null) {
  return useQuery({
    queryKey: ["wa-mensagens", contatoId],
    enabled: !!contatoId,
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_mensagens").select("id,direcao,tipo,texto,tem_midia,ack,enviada_em,erro")
        .eq("contato_id", contatoId!).order("enviada_em", { ascending: true }).limit(500);
      if (error) throw new Error(error.message);
      return (data ?? []) as MensagemWA[];
    },
  });
}

/** escuta inserções/alterações em tempo real e atualiza a tela (o Realtime respeita a RLS) */
export function useTempoRealWA(aoReceber?: (m: { contato_id: string; direcao: string }) => void) {
  const qc = useQueryClient();
  const cb = useRef(aoReceber);
  cb.current = aoReceber;
  useEffect(() => {
    const canal = supabase.channel("crm-whatsapp")
      .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_mensagens" }, (ev) => {
        const n = (ev.new ?? {}) as { contato_id?: string; direcao?: string };
        if (n.contato_id) qc.invalidateQueries({ queryKey: ["wa-mensagens", n.contato_id] });
        if (ev.eventType === "INSERT" && n.contato_id && n.direcao) cb.current?.({ contato_id: n.contato_id, direcao: n.direcao });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_contatos" }, () => {
        qc.invalidateQueries({ queryKey: ["wa-contatos"] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(canal); };
  }, [qc]);
}

export function useOrigensWA() {
  return useQuery({
    queryKey: ["wa-origens"],
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_origens").select("id,nome,codigo,mensagem,ativo,created_at")
        .is("deleted_at", null).order("nome");
      if (error) throw new Error(error.message);
      return (data ?? []) as OrigemWA[];
    },
  });
}

export interface MetricaOrigem { origem: OrigemTipo; origem_id: string | null; origem_nome: string; contatos: number; novos: number; viraram_cliente: number; com_os: number; resposta_media_min: number | null }
export function useMetricasOrigem(inicio: string, fim: string) {
  return useQuery({
    queryKey: ["wa-metricas", inicio, fim],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("whatsapp_metricas_origem", { p_inicio: inicio, p_fim: fim });
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as MetricaOrigem[]).map((m) => ({ ...m, contatos: Number(m.contatos), novos: Number(m.novos), viraram_cliente: Number(m.viraram_cliente), com_os: Number(m.com_os), resposta_media_min: m.resposta_media_min == null ? null : Number(m.resposta_media_min) }));
    },
  });
}

/** novos contatos por dia (1º contato no período) para o gráfico */
export function useNovosPorDia(inicio: string, fim: string, fuso: string) {
  return useQuery({
    queryKey: ["wa-novos-dia", inicio, fim, fuso],
    queryFn: async () => {
      // busca com folga de 1 dia para cada lado e agrupa pelo dia no fuso da empresa
      const ini = new Date(new Date(`${inicio}T00:00:00Z`).getTime() - 86400000).toISOString();
      const fi = new Date(new Date(`${fim}T23:59:59Z`).getTime() + 86400000).toISOString();
      const { data, error } = await supabase.from("whatsapp_contatos").select("primeiro_contato_em,ja_era_cliente")
        .gte("primeiro_contato_em", ini).lte("primeiro_contato_em", fi).limit(5000);
      if (error) throw new Error(error.message);
      const mapa = new Map<string, { novos: number; base: number }>();
      for (const r of (data ?? []) as Array<{ primeiro_contato_em: string; ja_era_cliente: boolean }>) {
        const dia = new Date(r.primeiro_contato_em).toLocaleDateString("sv-SE", { timeZone: fuso });
        if (dia < inicio || dia > fim) continue;
        const v = mapa.get(dia) ?? { novos: 0, base: 0 };
        if (r.ja_era_cliente) v.base++; else v.novos++;
        mapa.set(dia, v);
      }
      return mapa;
    },
  });
}

/** link wa.me com a mensagem pronta (o código no texto identifica a origem quando o cliente manda) */
export function linkRastreavel(numero: string, mensagem: string): string | null {
  const d = numero.replace(/\D/g, "");
  if (d.length < 12) return null;
  return `https://wa.me/${d}?text=${encodeURIComponent(mensagem)}`;
}

// ---------- FEAT-CRM-002: API oficial da Meta ----------
/** a empresa usa a API oficial e ela está pronta para enviar (número + token + teste ok) */
export const metaPronta = (w: WhatsappConfig) => w.provedor === "meta" && !!w.meta_phone_number_id && !!w.meta_token_definida_em && w.meta_status === "CONECTADO";

export interface ModeloMeta { nome: string; idioma: string; status: string; categoria: string; texto: string; params: number }
type RespostaMeta = { ok?: boolean; erro?: string; fora_janela?: boolean; [k: string]: unknown };

/** chama a função do servidor whatsapp-meta (com o login do usuário; o token da Meta nunca vem para o navegador) */
export async function chamarMeta(acao: "testar" | "modelos" | "enviar", corpo: Record<string, unknown> = {}): Promise<RespostaMeta> {
  const { data, error } = await supabase.functions.invoke(`whatsapp-meta?acao=${acao}`, { body: corpo });
  if (error) {
    // erro HTTP (400/403/409): a função manda o motivo no corpo
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") { try { return (await ctx.json()) as RespostaMeta; } catch { /* sem corpo */ } }
    return { ok: false, erro: error.message };
  }
  return data as RespostaMeta;
}

export function useModelosMeta(habilitado: boolean) {
  return useQuery({
    queryKey: ["whatsapp", "modelos-meta"],
    enabled: habilitado,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const r = await chamarMeta("modelos");
      if (!r.ok) throw new Error(r.erro ?? "não foi possível ler os modelos");
      return (r["modelos"] as ModeloMeta[]) ?? [];
    },
  });
}

/** modelo ligado a uma campanha: nome, idioma e a variável de cada {{n}} do texto do modelo */
export interface ModeloCampanha { nome: string; idioma: string; params: string[] }
export function lerModeloCampanha(raw: unknown): ModeloCampanha | null {
  const r = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  if (!r || typeof r["nome"] !== "string" || !r["nome"]) return null;
  return { nome: r["nome"] as string, idioma: typeof r["idioma"] === "string" ? (r["idioma"] as string) : "pt_BR",
    params: Array.isArray(r["params"]) ? (r["params"] as unknown[]).map(String) : [] };
}

/** valores das variáveis {{1}}, {{2}}… do modelo, a partir das variáveis da campanha ({nome}, {veiculo}…) */
export function valoresModelo(m: ModeloCampanha, render: (variavel: string) => string): string[] {
  return m.params.map((v) => render(`{${v}}`).trim() || "-");
}
/** texto do modelo com as variáveis preenchidas (para guardar na conversa e mostrar a prévia) */
export const previaModelo = (texto: string, valores: string[]) => texto.replace(/\{\{\s*(\d+)\s*\}\}/g, (_t, n: string) => valores[Number(n) - 1] ?? `{{${n}}}`);

/** envia a mensagem de uma campanha pelo modelo aprovado (a função do servidor registra o envio da campanha) */
export async function enviarCampanhaMeta(a: {
  modelo: ModeloCampanha; textoModelo: string | null; telefone: string; valores: string[];
  regraId: string; clienteId: string; veiculoId?: string | null | undefined; referenciaId?: string | null | undefined;
}) {
  return chamarMeta("enviar", {
    telefone: a.telefone, template: { nome: a.modelo.nome, idioma: a.modelo.idioma, params: a.valores },
    previa: a.textoModelo ? previaModelo(a.textoModelo, a.valores) : undefined,
    regra_id: a.regraId, cliente_id: a.clienteId, veiculo_id: a.veiculoId ?? null, referencia_id: a.referenciaId ?? null,
  });
}
