// FEAT-MKT-001 — configuração de marketing (config_oficina.marketing_config, migration 051) e pesquisa de satisfação.
// Padrões iguais aos do banco (marketing_pesquisa_cfg): pesquisa ligada, intervalo 60 dias, CES e aspectos ligados.

/** como chamar o cliente na mensagem e na página da pesquisa (cada empresa escolhe) */
export type ModoSaudacao = "primeiro_nome" | "nome_completo" | "sem_nome";
export interface Saudacao { modo: ModoSaudacao; iniciais: boolean; detectar_empresa: boolean }
export const SAUDACAO_PADRAO: Saudacao = { modo: "primeiro_nome", iniciais: true, detectar_empresa: true };
export const MODOS_SAUDACAO: Array<{ id: ModoSaudacao; nome: string }> = [
  { id: "primeiro_nome", nome: "Primeiro nome (Olá, Maria!)" },
  { id: "nome_completo", nome: "Nome completo (Olá, Maria Aparecida Silva!)" },
  { id: "sem_nome", nome: "Sem nome (Olá!)" },
];

export interface MarketingConfig {
  links: { google: string; site: string; instagram: string; facebook: string };
  pesquisa: { ativa: boolean; intervalo_dias: number; perguntar_ces: boolean; perguntar_aspectos: boolean; mensagem: string; saudacao: Saudacao };
}

export const MENSAGEM_PADRAO =
  "Olá, {nome}! Aqui é da {oficina}. Obrigado pela confiança no serviço do seu {veiculo}. Pode nos contar como foi? Leva menos de 1 minuto: {link}";

export const MARKETING_PADRAO: MarketingConfig = {
  links: { google: "", site: "", instagram: "", facebook: "" },
  pesquisa: { ativa: true, intervalo_dias: 60, perguntar_ces: true, perguntar_aspectos: true, mensagem: MENSAGEM_PADRAO, saudacao: SAUDACAO_PADRAO },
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
      saudacao: {
        modo: MODOS_SAUDACAO.some((m) => m.id === o(p["saudacao"])["modo"]) ? (o(p["saudacao"])["modo"] as ModoSaudacao) : SAUDACAO_PADRAO.modo,
        iniciais: bool(o(p["saudacao"])["iniciais"], SAUDACAO_PADRAO.iniciais),
        detectar_empresa: bool(o(p["saudacao"])["detectar_empresa"], SAUDACAO_PADRAO.detectar_empresa),
      },
    },
  };
}

export const linkPesquisa = (token: string) => `${typeof window !== "undefined" ? window.location.origin : ""}/avaliacao/${token}`;

const iniciais = (t: string) => t.toLocaleLowerCase("pt-BR").replace(/(^|[\s/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase("pt-BR"));
/** mesma regra de nome_saudacao no banco: empresa (jurídica ou nome com LTDA/ME/EIRELI…) usa o nome sem o sufixo */
export function nomeSaudacao(nome: string | null | undefined, tipo?: string | null | undefined, cfg: Saudacao = SAUDACAO_PADRAO): string {
  const n = (nome ?? "").trim();
  if (!n || cfg.modo === "sem_nome") return "";
  const sufixo = /\s+(LTDA|ME|EIRELI|EPP|S\/?A|MEI)\.?$/i;
  const empresa = tipo === "juridica" || (cfg.detectar_empresa && sufixo.test(n));
  const v = empresa ? n.replace(sufixo, "").trim() : cfg.modo === "nome_completo" ? n : (n.split(/\s+/)[0] ?? "");
  return cfg.iniciais ? iniciais(v) : v;
}

export function montarMensagem(modelo: string, d: { nome?: string | null | undefined; tipo?: string | null | undefined; saudacao?: Saudacao | undefined; veiculo?: string | null | undefined; placa?: string | null | undefined; os?: string | null | undefined; oficina?: string | null | undefined; link: string }) {
  const cfg = d.saudacao ?? SAUDACAO_PADRAO;
  const saud = nomeSaudacao(d.nome, d.tipo, cfg);
  return modelo
    // sem nome: "Olá, {nome}!" vira "Olá!"
    .replace(/,\s*\{nome\}/g, saud ? ", {nome}" : "")
    .replaceAll("{nome}", saud)
    .replaceAll("{veiculo}", d.veiculo?.trim() ? (cfg.iniciais ? iniciais(d.veiculo.trim()) : d.veiculo.trim()) : d.placa || "veículo")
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
  if (v >= 75) return { rotulo: "excelente", cor: "text-success-strong" };
  if (v >= 50) return { rotulo: "muito bom", cor: "text-success-strong" };
  if (v >= 0) return { rotulo: "razoável — dá para melhorar", cor: "text-warning-strong" };
  return { rotulo: "crítico", cor: "text-danger-strong" };
}
export const ASPECTOS = [
  { k: "atendimento", nome: "Atendimento" },
  { k: "prazo", nome: "Prazo" },
  { k: "preco", nome: "Preço" },
  { k: "qualidade", nome: "Qualidade do serviço" },
] as const;

/** fuso horário da empresa (Configurações > Oficina); padrão America/Sao_Paulo — igual a fuso_da_filial no banco */
export const FUSO_PADRAO = "America/Sao_Paulo";
export const FUSOS_BR: Array<{ id: string; nome: string }> = [
  { id: "America/Sao_Paulo", nome: "Brasília (SP, RJ, MG, Sul, GO, DF…)" },
  { id: "America/Bahia", nome: "Bahia" },
  { id: "America/Fortaleza", nome: "CE, RN, PB, PI, MA" },
  { id: "America/Recife", nome: "Pernambuco" },
  { id: "America/Maceio", nome: "Alagoas e Sergipe" },
  { id: "America/Belem", nome: "Pará e Amapá" },
  { id: "America/Araguaina", nome: "Tocantins" },
  { id: "America/Cuiaba", nome: "Mato Grosso" },
  { id: "America/Campo_Grande", nome: "Mato Grosso do Sul" },
  { id: "America/Manaus", nome: "Amazonas" },
  { id: "America/Porto_Velho", nome: "Rondônia" },
  { id: "America/Boa_Vista", nome: "Roraima" },
  { id: "America/Rio_Branco", nome: "Acre" },
  { id: "America/Noronha", nome: "Fernando de Noronha" },
];
export function fusoEmpresa(cfg: { fuso_horario?: unknown } | null | undefined): string {
  const f = typeof cfg?.fuso_horario === "string" ? cfg.fuso_horario : "";
  try { if (f) { new Intl.DateTimeFormat("pt-BR", { timeZone: f }); return f; } } catch { /* inválido → padrão */ }
  return FUSO_PADRAO;
}
/** data (AAAA-MM-DD) no fuso da empresa */
export const dataNoFuso = (d: Date, fuso: string) => d.toLocaleDateString("sv-SE", { timeZone: fuso });

// ---------- FEAT-MKT-002: ações de retorno ----------
export type TipoRetorno = "servico" | "recusado" | "inativo" | "novo";
/** público da campanha: nulo = todos; pf = pessoa física; pj = empresa */
export type PublicoCampanha = "pf" | "pj" | null;
export const TIPOS_RETORNO: Array<{ id: TipoRetorno; nome: string; explica: string; dias: number; repetir: number; mensagem: string }> = [
  {
    id: "servico", nome: "Revisão por serviço", dias: 180, repetir: 90,
    explica: "O veículo fez um serviço do catálogo há X dias e não voltou para repetir (ex.: troca de óleo a cada 180 dias).",
    mensagem: "Olá, {nome}! Aqui é da {oficina}. Já faz {dias} dias da última {servico} do seu {veiculo} ({placa}). Que tal agendar a próxima?",
  },
  {
    id: "recusado", nome: "Orçamento recusado", dias: 15, repetir: 90,
    explica: "Item recusado no orçamento há X dias, sem OS do veículo depois.",
    mensagem: "Olá, {nome}! Aqui é da {oficina}. No último orçamento do seu {veiculo} ficou pendente: {servico}. Quer aproveitar para resolver agora?",
  },
  {
    id: "novo", nome: "Cliente novo que não voltou", dias: 90, repetir: 120,
    explica: "Cliente que veio UMA vez (primeira visita nos últimos 12 meses) e não voltou há X dias. Use 30, 90 e 180 dias para boas-vindas, revisão e reconquista.",
    mensagem: "Olá, {nome}! Aqui é da {oficina}. Obrigado por ter escolhido a gente para o seu {veiculo}. Cuidamos também de freios, suspensão, motor e revisão completa. Quer agendar uma avaliação sem compromisso?",
  },
  {
    id: "inativo", nome: "Cliente inativo", dias: 365, repetir: 180,
    explica: "Cliente sem nenhuma OS há X dias.",
    mensagem: "Olá, {nome}! Aqui é da {oficina}. Faz um tempo que não vemos o seu {veiculo} por aqui. Que tal uma revisão?",
  },
];
export const VARIAVEIS_RETORNO = [
  { v: "{nome}", d: "como chamar o cliente (Configurações > Marketing)" },
  { v: "{veiculo}", d: "marca e modelo" },
  { v: "{placa}", d: "placa" },
  { v: "{servico}", d: "serviço do catálogo ou item recusado" },
  { v: "{grupo}", d: "nome do grupo de serviço da regra (ex.: alinhamento)" },
  { v: "{km_rodados}", d: "km rodados desde o serviço (regra por km; estimado pelo ritmo do veículo)" },
  { v: "{km_estimado}", d: "km estimado do veículo hoje (regra por km)" },
  { v: "{dias}", d: "dias desde a última vez" },
  { v: "{data}", d: "data da última vez" },
  { v: "{oficina}", d: "nome da oficina" },
];

export function montarMensagemRetorno(modelo: string, d: {
  nome?: string | null | undefined; tipo?: string | null | undefined; saudacao?: Saudacao | undefined; veiculo?: string | null | undefined;
  placa?: string | null | undefined; servico?: string | null | undefined; grupo?: string | null | undefined; kmRodados?: number | null | undefined; kmEstimado?: number | null | undefined; dias?: number | null | undefined; data?: string | null | undefined; oficina?: string | null | undefined;
}) {
  const cfg = d.saudacao ?? SAUDACAO_PADRAO;
  const saud = nomeSaudacao(d.nome, d.tipo, cfg);
  const cap = (t: string) => (cfg.iniciais ? iniciais(t) : t);
  return modelo
    .replace(/,\s*\{nome\}/g, saud ? ", {nome}" : "")
    .replaceAll("{nome}", saud)
    .replaceAll("{veiculo}", d.veiculo?.trim() ? cap(d.veiculo.trim()) : "veículo")
    .replaceAll("{placa}", d.placa ?? "")
    .replaceAll("{servico}", d.servico ? (cfg.iniciais ? d.servico.toLocaleLowerCase("pt-BR") : d.servico) : "serviço")
    .replaceAll("{grupo}", (d.grupo ?? d.servico ?? "serviço").toLocaleLowerCase("pt-BR"))
    .replaceAll("{km_rodados}", d.kmRodados != null ? `${(Math.round(d.kmRodados / 100) * 100).toLocaleString("pt-BR")} km` : "")
    .replaceAll("{km_estimado}", d.kmEstimado != null ? `${(Math.round(d.kmEstimado / 100) * 100).toLocaleString("pt-BR")} km` : "")
    .replaceAll("{dias}", d.dias != null ? String(d.dias) : "")
    .replaceAll("{data}", d.data ? new Date(d.data).toLocaleDateString("pt-BR") : "")
    .replaceAll("{oficina}", d.oficina ?? "oficina")
    .replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ").trim();
}
