// FEAT-OS-CHECKLIST-001 — checklist de entrada (vistoria) da OS.
// Modelo: config_oficina.checklist_modelo (migration 047; cada empresa configura o seu; nulo = CHECKLIST_PADRAO).
// Preenchido: os_checklists (cópia do modelo usado + respostas + fotos + ciência do cliente).

export type SituacaoItem = "ok" | "problema" | "nao_tem";
export const SITUACOES: { id: SituacaoItem; nome: string; curto: string }[] = [
  { id: "ok", nome: "OK", curto: "OK" },
  { id: "problema", nome: "Com problema", curto: "Problema" },
  { id: "nao_tem", nome: "Não tem", curto: "Não tem" },
];

export type TipoAvaria = "risco" | "amassado" | "quebrado" | "trincado" | "ferrugem" | "outro";
export const TIPOS_AVARIA: { id: TipoAvaria; nome: string; letra: string; cor: string }[] = [
  { id: "risco", nome: "Risco", letra: "R", cor: "#e76624" },
  { id: "amassado", nome: "Amassado", letra: "A", cor: "#338ced" },
  { id: "quebrado", nome: "Quebrado", letra: "Q", cor: "#d03b3b" },
  { id: "trincado", nome: "Trincado", letra: "T", cor: "#8e5cd9" },
  { id: "ferrugem", nome: "Ferrugem", letra: "F", cor: "#9a6b2f" },
  { id: "outro", nome: "Outro", letra: "O", cor: "#5c6670" },
];

export interface ChecklistItemModelo { id: string; nome: string }
export interface ChecklistSecao { id: string; titulo: string; itens: ChecklistItemModelo[] }

export interface ChecklistModelo {
  versao: 1;
  combustivel: boolean;
  km: boolean;
  luzes: { ativo: boolean; itens: string[] };
  secoes: ChecklistSecao[];
  avarias: boolean;
  fotos: { ativo: boolean; minimo: number; sugeridas: string[] };
  objetos: boolean;
  observacoes: boolean;
  termo: string;
  assinatura: boolean;
}

export const LIMITES_CHECKLIST = { secoes: 12, itens: 40, nome: 60, luzes: 20, sugeridas: 12, minimo_fotos: [0, 12], termo: 800 } as const;

let seq = 0;
/** id curto para itens/seções criados na tela (estável depois de salvo) */
export const novoId = (prefixo: string) => `${prefixo}${Date.now().toString(36)}${(seq++).toString(36)}`;

const itens = (prefixo: string, nomes: string[]): ChecklistItemModelo[] => nomes.map((nome, i) => ({ id: `${prefixo}${i + 1}`, nome }));

/** Padrão pensado para diesel leve e linha leve (vans, utilitários e carros). O dono ajusta em Configurações > Checklist de entrada. */
export const CHECKLIST_PADRAO: ChecklistModelo = {
  versao: 1,
  combustivel: true,
  km: true,
  luzes: {
    ativo: true,
    itens: ["Injeção / motor", "Óleo", "Bateria", "Temperatura", "Freio / ABS", "Airbag", "Pré-aquecimento (diesel)", "Filtro de partículas (DPF)", "Arla 32", "Direção"],
  },
  secoes: [
    { id: "s_itens", titulo: "Itens do veículo", itens: itens("iv", ["Estepe", "Macaco", "Chave de roda", "Triângulo", "Extintor", "Documento (CRLV)", "Tapetes", "Rádio / multimídia", "Antena", "Calotas", "Chave reserva"]) },
    { id: "s_externo", titulo: "Externo", itens: itens("ex", ["Faróis", "Lanternas traseiras", "Setas", "Luz de freio", "Para-brisa", "Retrovisores", "Palhetas", "Pneus"]) },
    { id: "s_interno", titulo: "Interno e funcionamento", itens: itens("in", ["Ar-condicionado", "Vidros elétricos", "Travas", "Buzina", "Bancos / estofamento", "Painel / instrumentos"]) },
  ],
  avarias: true,
  fotos: { ativo: true, minimo: 0, sugeridas: ["Frente", "Traseira", "Lateral esquerda", "Lateral direita", "Painel (KM e combustível)"] },
  objetos: true,
  observacoes: true,
  termo: "Declaro que o veículo foi entregue nas condições descritas neste checklist. A oficina não se responsabiliza por objetos não relacionados acima.",
  assinatura: true,
};

type Obj = Record<string, unknown>;
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const lista = (v: unknown, max: number, maxLen: number) =>
  Array.isArray(v) ? [...new Set(v.map((x) => txt(x, maxLen)).filter(Boolean))].slice(0, max) : null;

/** lê o jsonb salvo, completando com o padrão e respeitando limites (nunca confia no que veio do banco) */
export function lerChecklistModelo(raw: unknown): ChecklistModelo {
  if (!raw || typeof raw !== "object") return CHECKLIST_PADRAO;
  const r = raw as Obj;
  const P = CHECKLIST_PADRAO;
  const lu = (r["luzes"] && typeof r["luzes"] === "object" ? r["luzes"] : {}) as Obj;
  const fo = (r["fotos"] && typeof r["fotos"] === "object" ? r["fotos"] : {}) as Obj;
  const ids = new Set<string>();
  const secoes = Array.isArray(r["secoes"])
    ? (r["secoes"] as unknown[]).slice(0, LIMITES_CHECKLIST.secoes).flatMap((s): ChecklistSecao[] => {
        if (!s || typeof s !== "object") return [];
        const so = s as Obj;
        const id = txt(so["id"], 40);
        if (!id || ids.has(id)) return [];
        ids.add(id);
        const its = Array.isArray(so["itens"])
          ? (so["itens"] as unknown[]).slice(0, LIMITES_CHECKLIST.itens).flatMap((it): ChecklistItemModelo[] => {
              if (!it || typeof it !== "object") return [];
              const io = it as Obj;
              const iid = txt(io["id"], 40), nome = txt(io["nome"], LIMITES_CHECKLIST.nome);
              if (!iid || !nome || ids.has(iid)) return [];
              ids.add(iid);
              return [{ id: iid, nome }];
            })
          : [];
        return [{ id, titulo: txt(so["titulo"], LIMITES_CHECKLIST.nome) || "Seção", itens: its }];
      })
    : P.secoes;
  const minimo = typeof fo["minimo"] === "number" && Number.isFinite(fo["minimo"]) ? Math.round(fo["minimo"] as number) : P.fotos.minimo;
  return {
    versao: 1,
    combustivel: bool(r["combustivel"], P.combustivel),
    km: bool(r["km"], P.km),
    luzes: { ativo: bool(lu["ativo"], P.luzes.ativo), itens: lista(lu["itens"], LIMITES_CHECKLIST.luzes, LIMITES_CHECKLIST.nome) ?? P.luzes.itens },
    secoes,
    avarias: bool(r["avarias"], P.avarias),
    fotos: {
      ativo: bool(fo["ativo"], P.fotos.ativo),
      minimo: Math.min(LIMITES_CHECKLIST.minimo_fotos[1], Math.max(LIMITES_CHECKLIST.minimo_fotos[0], minimo)),
      sugeridas: lista(fo["sugeridas"], LIMITES_CHECKLIST.sugeridas, LIMITES_CHECKLIST.nome) ?? P.fotos.sugeridas,
    },
    objetos: bool(r["objetos"], P.objetos),
    observacoes: bool(r["observacoes"], P.observacoes),
    termo: typeof r["termo"] === "string" ? (r["termo"] as string).slice(0, LIMITES_CHECKLIST.termo) : P.termo,
    assinatura: bool(r["assinatura"], P.assinatura),
  };
}

// ---------- respostas ----------

/** marca no desenho: x/y de 0 a 1 em relação ao desenho inteiro */
export interface Avaria { id: string; x: number; y: number; tipo: TipoAvaria; obs: string }
export interface Foto { path: string; legenda: string; enviada_em: string }

export interface ChecklistRespostas {
  /** quartos de tanque: 0 = reserva/vazio … 4 = cheio; null = não informado */
  combustivel: number | null;
  km: number | null;
  luzes: string[];
  sem_luzes: boolean;
  itens: Record<string, { s: SituacaoItem | null; obs: string }>;
  avarias: Avaria[];
  sem_avarias: boolean;
  objetos: string;
  observacoes: string;
}

export const RESPOSTAS_VAZIAS: ChecklistRespostas = {
  combustivel: null, km: null, luzes: [], sem_luzes: false, itens: {}, avarias: [], sem_avarias: false, objetos: "", observacoes: "",
};

const SIT = new Set<string>(SITUACOES.map((s) => s.id));
const TIP = new Set<string>(TIPOS_AVARIA.map((t) => t.id));
const clamp01 = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5);

export function lerRespostas(raw: unknown): ChecklistRespostas {
  if (!raw || typeof raw !== "object") return RESPOSTAS_VAZIAS;
  const r = raw as Obj;
  const itensRaw = (r["itens"] && typeof r["itens"] === "object" ? r["itens"] : {}) as Obj;
  const itens: ChecklistRespostas["itens"] = {};
  for (const [k, v] of Object.entries(itensRaw)) {
    if (!v || typeof v !== "object") continue;
    const vo = v as Obj;
    itens[k] = { s: SIT.has(vo["s"] as string) ? (vo["s"] as SituacaoItem) : null, obs: txt(vo["obs"], 200) };
  }
  const comb = r["combustivel"];
  const km = r["km"];
  return {
    combustivel: typeof comb === "number" && comb >= 0 && comb <= 4 ? Math.round(comb) : null,
    km: typeof km === "number" && Number.isFinite(km) && km >= 0 ? Math.round(km) : null,
    luzes: lista(r["luzes"], 40, LIMITES_CHECKLIST.nome) ?? [],
    sem_luzes: bool(r["sem_luzes"], false),
    itens,
    avarias: Array.isArray(r["avarias"])
      ? (r["avarias"] as unknown[]).slice(0, 60).flatMap((a): Avaria[] => {
          if (!a || typeof a !== "object") return [];
          const ao = a as Obj;
          return [{ id: txt(ao["id"], 40) || novoId("av"), x: clamp01(ao["x"]), y: clamp01(ao["y"]), tipo: TIP.has(ao["tipo"] as string) ? (ao["tipo"] as TipoAvaria) : "outro", obs: txt(ao["obs"], 200) }];
        })
      : [],
    sem_avarias: bool(r["sem_avarias"], false),
    objetos: txt(r["objetos"], 1000),
    observacoes: txt(r["observacoes"], 2000),
  };
}

export function lerFotos(raw: unknown): Foto[] {
  return Array.isArray(raw)
    ? raw.flatMap((f): Foto[] => {
        if (!f || typeof f !== "object") return [];
        const fo = f as Obj;
        const path = txt(fo["path"], 300);
        return path ? [{ path, legenda: txt(fo["legenda"], LIMITES_CHECKLIST.nome), enviada_em: txt(fo["enviada_em"], 40) }] : [];
      })
    : [];
}

export const COMBUSTIVEL_NOMES = ["Reserva", "1/4", "1/2", "3/4", "Cheio"] as const;

/** o que ainda falta para concluir (vazio = pode concluir) */
export function pendencias(m: ChecklistModelo, r: ChecklistRespostas, fotos: Foto[], ciencia: { nome: string; assinatura: string | null }): string[] {
  const p: string[] = [];
  if (m.combustivel && r.combustivel == null) p.push("Nível de combustível");
  if (m.km && r.km == null) p.push("KM");
  if (m.luzes.ativo && m.luzes.itens.length > 0 && r.luzes.length === 0 && !r.sem_luzes) p.push("Luzes do painel (marque as acesas ou \"Nenhuma acesa\")");
  const semResposta = m.secoes.flatMap((s) => s.itens).filter((i) => !r.itens[i.id]?.s);
  if (semResposta.length > 0) p.push(`${semResposta.length} ${semResposta.length === 1 ? "item sem resposta" : "itens sem resposta"}`);
  if (m.avarias && r.avarias.length === 0 && !r.sem_avarias) p.push("Avarias (marque no desenho ou \"Sem avarias\")");
  if (m.fotos.ativo && fotos.length < m.fotos.minimo) p.push(`Fotos: mínimo ${m.fotos.minimo} (tem ${fotos.length})`);
  if (!ciencia.nome.trim()) p.push("Nome de quem entregou o veículo");
  if (m.assinatura && !ciencia.assinatura) p.push("Assinatura do cliente");
  return p;
}

/** texto para o WhatsApp (as fotos não vão no link; vão na impressão/PDF) */
export function textoWhatsapp(d: {
  oficina: string; numero: string; placa: string; veiculo: string; m: ChecklistModelo; r: ChecklistRespostas; fotos: number; concluidoEm: string | null; ciencia: string | null;
}): string {
  const { m, r } = d;
  const L: string[] = [`*Checklist de entrada · ${d.oficina}*`, `OS ${d.numero} · ${d.placa}${d.veiculo ? ` · ${d.veiculo}` : ""}`];
  if (m.km && r.km != null) L.push(`KM: ${r.km.toLocaleString("pt-BR")}`);
  if (m.combustivel && r.combustivel != null) L.push(`Combustível: ${COMBUSTIVEL_NOMES[r.combustivel]}`);
  if (m.luzes.ativo) L.push(`Luzes acesas no painel: ${r.luzes.length ? r.luzes.join(", ") : r.sem_luzes ? "nenhuma" : "não informado"}`);
  const todos = m.secoes.flatMap((s) => s.itens);
  const prob = todos.filter((i) => r.itens[i.id]?.s === "problema");
  const falta = todos.filter((i) => r.itens[i.id]?.s === "nao_tem");
  if (prob.length) L.push(`Com problema: ${prob.map((i) => (r.itens[i.id]?.obs ? `${i.nome} (${r.itens[i.id]!.obs})` : i.nome)).join("; ")}`);
  if (falta.length) L.push(`Não tem: ${falta.map((i) => i.nome).join(", ")}`);
  if (todos.length && !prob.length && !falta.length) L.push("Itens conferidos: todos OK");
  if (m.avarias) {
    if (r.avarias.length) {
      const porTipo = TIPOS_AVARIA.map((t) => [t.nome, r.avarias.filter((a) => a.tipo === t.id).length] as const).filter(([, n]) => n > 0);
      L.push(`Avarias marcadas: ${r.avarias.length} (${porTipo.map(([n, q]) => `${q} ${n.toLowerCase()}`).join(", ")})`);
    } else if (r.sem_avarias) L.push("Avarias: nenhuma");
  }
  if (m.objetos && r.objetos) L.push(`Objetos no veículo: ${r.objetos}`);
  if (m.observacoes && r.observacoes) L.push(`Obs.: ${r.observacoes}`);
  if (d.fotos) L.push(`${d.fotos} foto(s) registradas na OS.`);
  if (d.concluidoEm && d.ciencia) L.push(`Ciência de ${d.ciencia} em ${new Date(d.concluidoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.`);
  return L.join("\n");
}

/** telefone BR para wa.me (só dígitos, com 55); null se não parece telefone */
export function telefoneWhatsapp(tel: string | null | undefined): string | null {
  const d = (tel ?? "").replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) return `55${d}`;
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d;
  return null;
}
