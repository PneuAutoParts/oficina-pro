// FEAT-IMP-003 — configuração da impressão personalizada da OS e do orçamento (cada empresa configura a sua).
// Guardada em config_oficina.impressao_config (jsonb, migration 045). Nulo/incompleto = padrões abaixo.
// Números das seções (1..7) aparecem no formulário e na prévia (marcadores), como na referência do dono.

export type PosicaoLogo = "esquerda" | "centro" | "direita" | "nenhum";

export const FONTES: { id: string; nome: string; css: string }[] = [
  { id: "arial", nome: "Arial / Helvetica", css: "Arial, Helvetica, sans-serif" },
  { id: "verdana", nome: "Verdana", css: "Verdana, Geneva, sans-serif" },
  { id: "trebuchet", nome: "Trebuchet", css: "'Trebuchet MS', Tahoma, sans-serif" },
  { id: "georgia", nome: "Georgia (serifa)", css: "Georgia, 'Times New Roman', serif" },
  { id: "courier", nome: "Courier (monoespaçada)", css: "'Courier New', Courier, monospace" },
  { id: "script", nome: "Manuscrita (só título)", css: "'Brush Script MT', 'Segoe Script', cursive" },
];
export const fonteCss = (id: string) => (FONTES.find((f) => f.id === id) ?? FONTES[0]!).css;

/** como os itens aparecem: separado (2 tabelas com total cada), junto com coluna Tipo, ou junto sem distinção */
export type ModoItens = "separado" | "junto_tipo" | "junto";
export const MODOS_ITENS: { id: ModoItens; nome: string; descricao: string }[] = [
  { id: "separado", nome: "Separar serviços e peças", descricao: "Uma tabela de serviços (mão de obra) e outra de peças, cada uma com o seu total." },
  { id: "junto_tipo", nome: "Tudo junto, indicando o tipo", descricao: "Uma tabela só, com a coluna Tipo (Serviço / Peça). Os totais de mão de obra e peças aparecem no fim." },
  { id: "junto", nome: "Tudo junto, sem separar", descricao: "Uma tabela só e apenas o total geral, sem mostrar mão de obra e peças à parte." },
];

export interface ImpressaoConfig {
  versao: 1;
  aplicar_orcamento: boolean;
  cabecalho: { logo: PosicaoLogo; titulo: string; fonte_titulo: string; tamanho_titulo: number; subtitulo: string; fonte_subtitulo: string; tamanho_subtitulo: number; dados_oficina: boolean };
  corpo: { fonte: string; tamanho: number };
  cliente: { documento: boolean; telefone: boolean; email: boolean; endereco: boolean };
  veiculo: { marca_modelo: boolean; ano: boolean; cor: boolean; km: boolean; chassi: boolean; linha: boolean };
  os: { abertura: boolean; previsao: boolean; conclusao: boolean; relato: boolean; prioridade: boolean; status: boolean };
  itens: { modo: ModoItens; /** legado (= modo "separado"), mantido em sincronia */ separar: boolean; codigo_peca: boolean; tempo: boolean; unitario: boolean };
  observacoes: { mostrar: boolean; texto_padrao: string; linhas: number };
  rodape: { texto: string; fonte: string; tamanho: number; data_impressao: boolean; assinaturas: boolean };
}

export const IMPRESSAO_PADRAO: ImpressaoConfig = {
  versao: 1,
  aplicar_orcamento: true, // decisão do dono 2026-12-20: vale para orçamento e OS (desligável por empresa)
  cabecalho: { logo: "esquerda", titulo: "", fonte_titulo: "arial", tamanho_titulo: 18, subtitulo: "", fonte_subtitulo: "arial", tamanho_subtitulo: 10, dados_oficina: true },
  corpo: { fonte: "arial", tamanho: 11 },
  cliente: { documento: true, telefone: true, email: false, endereco: false },
  veiculo: { marca_modelo: true, ano: true, cor: false, km: true, chassi: false, linha: true },
  os: { abertura: true, previsao: true, conclusao: true, relato: true, prioridade: false, status: false },
  itens: { modo: "separado", separar: true, codigo_peca: true, tempo: false, unitario: true },
  observacoes: { mostrar: true, texto_padrao: "", linhas: 0 },
  rodape: { texto: "", fonte: "arial", tamanho: 9, data_impressao: true, assinaturas: true },
};

export const LIMITES = { titulo: 40, subtitulo: 400, texto_padrao: 600, rodape: 400, tamanho_titulo: [12, 36], tamanho_subtitulo: [8, 16], corpo: [9, 14], rodape_tam: [7, 12], linhas: [0, 12] } as const;

const num = (v: unknown, def: number, [min, max]: readonly [number, number]) => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : def;
  return Math.min(max, Math.max(min, Math.round(n)));
};
const txt = (v: unknown, def: string, max: number) => (typeof v === "string" ? v.slice(0, max) : def);
const bool = (v: unknown, def: boolean) => (typeof v === "boolean" ? v : def);
const fonte = (v: unknown, def: string) => (typeof v === "string" && FONTES.some((f) => f.id === v) ? v : def);
type Obj = Record<string, unknown>;
const sec = (raw: Obj, k: string): Obj => (raw[k] && typeof raw[k] === "object" ? (raw[k] as Obj) : {});

/** lê o jsonb salvo, completando com o padrão e respeitando limites (nunca confia no que veio do banco) */
export function lerImpressaoConfig(raw: unknown): ImpressaoConfig {
  const r: Obj = raw && typeof raw === "object" ? (raw as Obj) : {};
  const P = IMPRESSAO_PADRAO;
  const c = sec(r, "cabecalho"), co = sec(r, "corpo"), cl = sec(r, "cliente"), ve = sec(r, "veiculo"), os = sec(r, "os"),
    it = sec(r, "itens"), ob = sec(r, "observacoes"), ro = sec(r, "rodape");
  // configs salvas antes do "modo" só tinham "separar": true → separado, false → junto com tipo
  const modo: ModoItens = MODOS_ITENS.some((m) => m.id === it["modo"]) ? (it["modo"] as ModoItens)
    : typeof it["separar"] === "boolean" ? (it["separar"] ? "separado" : "junto_tipo") : P.itens.modo;
  const logo = ["esquerda", "centro", "direita", "nenhum"].includes(c["logo"] as string) ? (c["logo"] as PosicaoLogo) : P.cabecalho.logo;
  return {
    versao: 1,
    aplicar_orcamento: bool(r["aplicar_orcamento"], P.aplicar_orcamento),
    cabecalho: {
      logo,
      titulo: txt(c["titulo"], P.cabecalho.titulo, LIMITES.titulo),
      fonte_titulo: fonte(c["fonte_titulo"], P.cabecalho.fonte_titulo),
      tamanho_titulo: num(c["tamanho_titulo"], P.cabecalho.tamanho_titulo, LIMITES.tamanho_titulo),
      subtitulo: txt(c["subtitulo"], P.cabecalho.subtitulo, LIMITES.subtitulo),
      fonte_subtitulo: fonte(c["fonte_subtitulo"], P.cabecalho.fonte_subtitulo),
      tamanho_subtitulo: num(c["tamanho_subtitulo"], P.cabecalho.tamanho_subtitulo, LIMITES.tamanho_subtitulo),
      dados_oficina: bool(c["dados_oficina"], P.cabecalho.dados_oficina),
    },
    corpo: { fonte: fonte(co["fonte"], P.corpo.fonte), tamanho: num(co["tamanho"], P.corpo.tamanho, LIMITES.corpo) },
    cliente: { documento: bool(cl["documento"], P.cliente.documento), telefone: bool(cl["telefone"], P.cliente.telefone), email: bool(cl["email"], P.cliente.email), endereco: bool(cl["endereco"], P.cliente.endereco) },
    veiculo: { marca_modelo: bool(ve["marca_modelo"], P.veiculo.marca_modelo), ano: bool(ve["ano"], P.veiculo.ano), cor: bool(ve["cor"], P.veiculo.cor), km: bool(ve["km"], P.veiculo.km), chassi: bool(ve["chassi"], P.veiculo.chassi), linha: bool(ve["linha"], P.veiculo.linha) },
    os: { abertura: bool(os["abertura"], P.os.abertura), previsao: bool(os["previsao"], P.os.previsao), conclusao: bool(os["conclusao"], P.os.conclusao), relato: bool(os["relato"], P.os.relato), prioridade: bool(os["prioridade"], P.os.prioridade), status: bool(os["status"], P.os.status) },
    itens: { modo, separar: modo === "separado", codigo_peca: bool(it["codigo_peca"], P.itens.codigo_peca), tempo: bool(it["tempo"], P.itens.tempo), unitario: bool(it["unitario"], P.itens.unitario) },
    observacoes: { mostrar: bool(ob["mostrar"], P.observacoes.mostrar), texto_padrao: txt(ob["texto_padrao"], P.observacoes.texto_padrao, LIMITES.texto_padrao), linhas: num(ob["linhas"], P.observacoes.linhas, LIMITES.linhas) },
    rodape: { texto: txt(ro["texto"], P.rodape.texto, LIMITES.rodape), fonte: fonte(ro["fonte"], P.rodape.fonte), tamanho: num(ro["tamanho"], P.rodape.tamanho, LIMITES.rodape_tam), data_impressao: bool(ro["data_impressao"], P.rodape.data_impressao), assinaturas: bool(ro["assinaturas"], P.rodape.assinaturas) },
  };
}

/** dados que o documento impresso precisa (OS ou orçamento) */
export interface DadosDocumento {
  tipo: "os" | "orcamento";
  numero: string;
  emissao: string | null;
  validade?: string | null;
  abertura?: string | null;
  previsao?: string | null;
  conclusao?: string | null;
  status?: string | null;
  prioridade?: string | null;
  relato?: string | null;
  observacoes?: string | null;
  oficina: { nome: string; cnpj?: string | null; endereco?: string | null; telefone?: string | null; email?: string | null; logo?: string | null };
  cliente: { nome: string; documento?: string | null; telefone?: string | null; email?: string | null; endereco?: string | null } | null;
  veiculo: { placa: string; marca?: string | null; modelo?: string | null; ano?: number | null; cor?: string | null; km?: number | null; chassi?: string | null; diesel?: boolean | null; tipo?: string | null } | null;
  servicos: Array<{ descricao: string; quantidade: number; unitario: number; subtotal: number; tempo?: number | null }>;
  pecas: Array<{ descricao: string; codigo?: string | null; quantidade: number; unitario: number; subtotal: number }>;
  totais: { mao_obra: number; pecas: number; desconto: number; total: number };
}
