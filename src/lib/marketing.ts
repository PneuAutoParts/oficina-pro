// FEAT-MKT-001 — configuração de marketing (config_oficina.marketing_config, migration 051) e pesquisa de satisfação.
// Padrões iguais aos do banco (marketing_pesquisa_cfg): pesquisa ligada, intervalo 60 dias, CES e aspectos ligados.

export interface MarketingConfig {
  links: { google: string; site: string; instagram: string; facebook: string };
  pesquisa: { ativa: boolean; intervalo_dias: number; perguntar_ces: boolean; perguntar_aspectos: boolean; mensagem: string };
}

export const MENSAGEM_PADRAO =
  "Olá, {nome}! Aqui é da {oficina}. Obrigado pela confiança no serviço do seu {veiculo}. Pode nos contar como foi? Leva menos de 1 minuto: {link}";

export const MARKETING_PADRAO: MarketingConfig = {
  links: { google: "", site: "", instagram: "", facebook: "" },
  pesquisa: { ativa: true, intervalo_dias: 60, perguntar_ces: true, perguntar_aspectos: true, mensagem: MENSAGEM_PADRAO },
};

export const VARIAVEIS = [
  { v: "{nome}", d: "primeiro nome do cliente" },
  { v: "{veiculo}", d: "marca e modelo (ou a placa)" },
  { v: "{placa}", d: "placa" },
  { v: "{os}", d: "número da OS" },
  { v: "{oficina}", d: "nome da oficina" },
  { v: "{link}", d: "link da pesquisa (obrigatório)" },
];

type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const url = (v: unknown) => (typeof v === "string" && /^https:\/\/\S{4,300}$/i.test(v.trim()) ? v.trim() : "");
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);

export function lerMarketingConfig(raw: unknown): MarketingConfig {
  const r = o(raw), l = o(r["links"]), p = o(r["pesquisa"]);
  const P = MARKETING_PADRAO;
  const msg = typeof p["mensagem"] === "string" && (p["mensagem"] as string).includes("{link}") ? (p["mensagem"] as string).slice(0, 600) : P.pesquisa.mensagem;
  const iv = typeof p["intervalo_dias"] === "number" ? Math.round(p["intervalo_dias"] as number) : P.pesquisa.intervalo_dias;
  return {
    links: { google: url(l["google"]), site: url(l["site"]), instagram: url(l["instagram"]), facebook: url(l["facebook"]) },
    pesquisa: {
      ativa: bool(p["ativa"], P.pesquisa.ativa),
      intervalo_dias: Math.min(365, Math.max(0, iv)),
      perguntar_ces: bool(p["perguntar_ces"], P.pesquisa.perguntar_ces),
      perguntar_aspectos: bool(p["perguntar_aspectos"], P.pesquisa.perguntar_aspectos),
      mensagem: msg,
    },
  };
}

export const linkPesquisa = (token: string) => `${typeof window !== "undefined" ? window.location.origin : ""}/avaliacao/${token}`;

const iniciais = (t: string) => t.toLocaleLowerCase("pt-BR").replace(/(^|[\s/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase("pt-BR"));
/** pessoa física: primeiro nome; empresa: nome sem LTDA/ME/EIRELI — sempre com iniciais maiúsculas (igual a nome_saudacao no banco) */
export function nomeSaudacao(nome: string | null | undefined, tipo?: string | null | undefined): string {
  const n = (nome ?? "").trim();
  if (!n) return "";
  const sufixo = /\s+(LTDA|ME|EIRELI|EPP|S\/?A|MEI)\.?$/i; // empresa cadastrada como física ainda tem o sufixo no nome
  if (tipo === "juridica" || sufixo.test(n)) return iniciais(n.replace(sufixo, "").trim());
  return iniciais(n.split(/\s+/)[0] ?? "");
}

export function montarMensagem(modelo: string, d: { nome?: string | null | undefined; tipo?: string | null | undefined; veiculo?: string | null | undefined; placa?: string | null | undefined; os?: string | null | undefined; oficina?: string | null | undefined; link: string }) {
  const saud = nomeSaudacao(d.nome, d.tipo);
  return modelo
    .replaceAll("{nome}", saud || "tudo bem")
    .replaceAll("{veiculo}", d.veiculo?.trim() ? iniciais(d.veiculo.trim()) : d.placa || "veículo")
    .replaceAll("{placa}", d.placa ?? "")
    .replaceAll("{os}", d.os ?? "")
    .replaceAll("{oficina}", d.oficina ?? "oficina")
    .replaceAll("{link}", d.link);
}

/** NPS: 9–10 promotor, 7–8 neutro, 0–6 detrator; índice = %promotores − %detratores (−100 a +100) */
export const classeNps = (n: number) => (n >= 9 ? "promotor" : n >= 7 ? "neutro" : "detrator");
export const indiceNps = (prom: number, det: number, total: number) => (total > 0 ? Math.round(((prom - det) / total) * 100) : null);
export function faixaNps(v: number | null): { rotulo: string; cor: string } {
  if (v == null) return { rotulo: "sem respostas", cor: "text-muted-foreground" };
  if (v >= 75) return { rotulo: "excelente", cor: "text-emerald-500" };
  if (v >= 50) return { rotulo: "muito bom", cor: "text-emerald-500" };
  if (v >= 0) return { rotulo: "razoável — dá para melhorar", cor: "text-amber-500" };
  return { rotulo: "crítico", cor: "text-red-500" };
}
export const ASPECTOS = [
  { k: "atendimento", nome: "Atendimento" },
  { k: "prazo", nome: "Prazo" },
  { k: "preco", nome: "Preço" },
  { k: "qualidade", nome: "Qualidade do serviço" },
] as const;
