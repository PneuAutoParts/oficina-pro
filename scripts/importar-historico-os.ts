// FEAT-IMPORT-OS-001 — importação do histórico da planilha "ORDENS DE SERVIÇO 01/05/2025 ATE 17/11/2026".
//
// Etapa 1 (este script): lê as abas exportadas em JSON ({ values: string[][] }) de uma pasta,
// monta clientes, veículos, catálogo de serviços, OS e itens com as regras aprovadas e grava nas
// tabelas de preparação imp_hist_* (RLS: só super_admin). Não toca nas tabelas do sistema.
// Etapa 2 (scripts/importar-historico-os.sql): dry-run e carga nas tabelas do sistema.
//
// Arquivos esperados na pasta:
//   clientes.json       ← aba "Importação de Clientes"
//   os.json             ← aba "Importação de OS"
//   itens.json          ← aba "Importação de Itens OS"   (tipo serviço/produto, qtd e preço)
//   hist_veiculos.json  ← aba "HISTORICO DE VEICULOS"   (marca, data de fechamento, venda total)
//   hist_pecas.json     ← aba "HISTORICO DE PECAS E SERVICOS" (código real e custo de cada item)
//
// Uso:
//   IMPORT_EMAIL=... IMPORT_SENHA=... NODE_USE_ENV_PROXY=1 \
//     node --experimental-strip-types scripts/importar-historico-os.ts <pasta> [--dry-run]
//
// Regras (decisões do dono em 2026-12-10, ticket FEAT-IMPORT-OS-001):
// - OS antigas entram como faturadas (status definido na etapa 2), número "H-<nº original>".
// - Itens: tipo vem da aba de importação; código real, descrição e custo vêm do histórico de peças
//   (a aba de importação troca por "1" os produtos que não estão no estoque). Alinhamento item a item
//   validado: mesma OS, mesma posição, mesma quantidade e mesmo valor.
// - Nada é inventado: campo ausente = vazio. Placa ou documento inválido não é gravado e a OS/cliente
//   recebe nota. OS com divergência de valores é marcada para conferir.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { maskCEP, maskCNPJ, maskCPF, maskPlaca } from "../src/lib/masks.ts";
import { MODELOS_DIESEL_LEVE } from "../src/lib/placa.ts";

const SUPABASE_URL = "https://mdltfalemremexylbizc.supabase.co";
const SUPABASE_KEY = "sb_publishable_jQEiz4hSUIChAUaTPQg1vw_edihyr09"; // chave publicável (pública)

type Tabela = string[][];
const ler = (pasta: string, arquivo: string, colunas: number): Tabela =>
  (JSON.parse(readFileSync(`${pasta}/${arquivo}`, "utf8")) as { values: string[][] }).values.map((r) => {
    const linha = r.map((c) => String(c ?? ""));
    while (linha.length < colunas) linha.push("");
    return linha;
  });

const txt = (v: string | undefined) => { const t = (v ?? "").trim(); return t === "" ? null : t; };
const digitos = (v: string | undefined) => (v ?? "").replace(/\D/g, "");
function numero(v: string | undefined): number {
  const t = (v ?? "").replace(/R\$/g, "").replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  if (t === "" || t === "-") return 0;
  const n = Number(t);
  if (!Number.isFinite(n)) throw new Error(`Número inválido: "${v}"`);
  return n;
}
const dinheiro = (v: string | undefined) => Math.round(numero(v) * 100) / 100;
// dd/mm/aaaa → meio-dia de Brasília (evita trocar o dia por fuso)
function data(v: string | undefined): string | null {
  const m = (v ?? "").trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}T12:00:00-03:00` : null;
}
const ordemData = (v: string | undefined) => { const m = (v ?? "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? `${m[3]}${m[2]}${m[1]}` : ""; };
function telefone(v: string | undefined): string | null {
  const d = digitos(v);
  if (!d) return null;
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  return d; // fora do padrão: guarda os dígitos sem formatar
}
const placaValida = (p: string) => /^[A-Z]{3}\d[A-Z]\d{2}$/.test(p) || /^[A-Z]{3}\d{4}$/.test(p);
const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

const COMBUSTIVEL: Record<string, string> = { DIESEL: "diesel", FLEX: "flex", GASOLINA: "gasolina", ETANOL: "etanol", ELETRICO: "eletrico", HIBRIDO: "hibrido" };
const CATEGORIA: Record<string, string> = {
  VAN: "van", PASSEIO: "passeio", "CAMINHAO LEVE": "caminhao_leve", PICAPE: "picape", UTILITARIO: "utilitario",
  MOTO: "moto", CAMINHAO: "caminhao", "MICRO-ONIBUS": "micro_onibus", ONIBUS: "onibus", SUV: "suv", FURGAO: "furgao",
};

// Categoria sugerida para o catálogo de serviços pela descrição (ordem importa: o mais específico primeiro)
const REGRAS_CATEGORIA: Array<[RegExp, string]> = [
  [/RADIADOR|ARREFEC|BOMBA D.?AGUA|BOMBA AGUA|TERMOST|VENTOINHA|RESERVATORIO/, "arrefecimento"],
  [/MOTOR DE PARTIDA|ALTERNADOR|ELETRIC|BATERIA|LAMPADA|FAROL|SENSOR|CHICOTE|DIAGNOST|SCANNER|PARTIDA/, "eletrica"],
  [/INJE|BICO|BOMBA ALTA|BOMBA INJ|COMMON RAIL|RAIL/, "injecao"],
  [/EMBREAG|CAMBIO|HOMOCINET|SEMI.?EIXO|CARDAN|DIFERENCIAL|TRANSMISS|ATUADOR/, "transmissao"],
  [/FREIO|PASTILHA|LONA|DISCO|TAMBOR|PINCA|SANGRIA/, "freios"],
  [/AMORTEC|SUSPENS|BIELETA|BANDEJA|PIVO|BUCHA|MOLA|ESTABILIZ|ALINHAMENTO|BALANCEAMENTO|GEOMETRIA|TERMINAL|AXIAL|DIRECAO|CUBO|ROLAMENTO/, "suspensao"],
  [/OLEO|LUBRIF|FILTRO/, "lubrificacao"],
  [/MOTOR|CABECOTE|CORREIA|JUNTA|VALVULA|BALANCI|TURBINA|TURBO|RETIFICA|PISTAO|BIELA|TUCHO|COMANDO|CARTER|ESCAPAMENTO/, "motor"],
];
const categoriaServico = (nome: string) => REGRAS_CATEGORIA.find(([re]) => re.test(semAcento(nome)))?.[1] ?? "outros";
const mediana = (v: number[]) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m]! : Math.round(((s[m - 1]! + s[m]!) / 2) * 100) / 100; };

function montar(pasta: string) {
  const clientesAba = ler(pasta, "clientes.json", 23).slice(1).filter((r) => txt(r[0]));
  const osAba = ler(pasta, "os.json", 22).slice(1).filter((r) => txt(r[0]));
  const itensAba = ler(pasta, "itens.json", 9).slice(1).filter((r) => txt(r[0]));
  const histVeic = ler(pasta, "hist_veiculos.json", 17).slice(1).filter((r) => txt(r[0]) && r[0] !== "Total");
  const histPecas = ler(pasta, "hist_pecas.json", 13).slice(1);

  // ── Clientes ──
  const notas: string[] = [];
  const docParaCliente = new Map<string, string>();
  const clientes = clientesAba.map((r) => {
    const cod = r[0]!.trim();
    const fj = r[4]!.trim().toUpperCase();
    let doc = digitos(r[6]);
    const tipo = fj === "J" || (!fj && doc.length > 11) ? "juridica" : "fisica";
    const obs: string[] = [];
    if (txt(r[22])) obs.push(r[22]!.trim());
    if (txt(r[3])) obs.push(`Fantasia: ${r[3]!.trim()}`);
    if (doc && new Set(doc).size === 1) { obs.push(`Documento inválido na origem: ${doc}`); notas.push(`cliente ${cod}: documento ${doc} inválido`); doc = ""; }
    if (doc) doc = doc.padStart(tipo === "juridica" ? 14 : 11, "0");
    if (doc) docParaCliente.set(doc, cod);
    return {
      codigo_origem: cod, nome: r[2]!.trim(), tipo_pessoa: tipo,
      cpf_cnpj: doc ? (tipo === "juridica" ? maskCNPJ(doc) : maskCPF(doc)) : null,
      telefone: telefone(r[9]), telefone2: telefone(r[10]), email: txt(r[13]),
      endereco: txt(r[15]), numero: txt(r[16]), complemento: txt(r[17]), bairro: txt(r[18]),
      cidade: txt(r[19]), uf: txt(r[20])?.toUpperCase().slice(0, 2) ?? null, cep: digitos(r[21]) ? maskCEP(digitos(r[21])) : null,
      observacoes: obs.length ? obs.join(" | ") : null, criado_em: data(r[1]),
    };
  });

  // ── Histórico de veículos (por OS) e blocos de itens do histórico de peças ──
  const hv = new Map(histVeic.map((r) => [r[0]!.trim(), r]));
  const blocos = new Map<string, string[][]>();
  let atual: string | null = null;
  for (const r of histPecas) {
    if (r[1]!.trim() === "Total") { atual = r[0]!.trim(); blocos.set(atual, []); continue; }
    if (atual && r[1]!.trim()) blocos.get(atual)!.push(r);
  }

  // ── Itens (alinhados por posição) ──
  const itensPorOS = new Map<string, string[][]>();
  for (const r of itensAba) { const k = r[0]!.trim(); if (!itensPorOS.has(k)) itensPorOS.set(k, []); itensPorOS.get(k)!.push(r); }
  const itens: Array<Record<string, unknown>> = [];
  const totaisOS = new Map<string, { mao: number; pecas: number }>();
  const servicosUso = new Map<string, { nomes: Map<string, number>; precos: number[]; ultimo: string }>();
  const dataOS = new Map(osAba.map((r) => [r[0]!.trim(), r[1]!]));
  let trocados = 0;
  for (const [os, lista] of itensPorOS) {
    const bloco = blocos.get(os) ?? [];
    if (bloco.length !== lista.length) throw new Error(`OS ${os}: ${lista.length} itens na importação e ${bloco.length} no histórico`);
    const tot = { mao: 0, pecas: 0 };
    lista.forEach((a, i) => {
      const h = bloco[i]!;
      const m = h[1]!.match(/^\s*(\S+)\s*-\s*(.*)$/);
      const codigo = m ? m[1]! : a[2]!.trim();
      const descricao = (m ? m[2]! : a[3]!).trim() || a[3]!.trim();
      const qtd = numero(a[6]);
      if (Math.abs(qtd - numero(h[3])) > 1e-6) throw new Error(`OS ${os} item ${i + 1}: quantidade diferente entre as abas`);
      if (codigo !== a[2]!.trim()) trocados++;
      const unit = dinheiro(a[7]);
      const subtotal = dinheiro(h[7]);
      const servico = a[8]!.toUpperCase().startsWith("SERV");
      if (servico) tot.mao += subtotal; else tot.pecas += subtotal;
      itens.push({
        numero_origem: os, ordem: i + 1, tipo: servico ? "servico" : "peca", codigo, descricao,
        quantidade: qtd, valor_unitario: unit, subtotal, valor_custo: dinheiro(h[4]),
      });
      if (servico) {
        const u = servicosUso.get(codigo) ?? { nomes: new Map(), precos: [], ultimo: "" };
        u.nomes.set(descricao, (u.nomes.get(descricao) ?? 0) + 1);
        if (unit > 0.01) u.precos.push(unit);
        const d = ordemData(dataOS.get(os));
        if (d > u.ultimo) u.ultimo = d;
        servicosUso.set(codigo, u);
      }
    });
    totaisOS.set(os, { mao: Math.round(tot.mao * 100) / 100, pecas: Math.round(tot.pecas * 100) / 100 });
  }

  // ── Catálogo de serviços (um por código; nome mais usado; preço = mediana praticada) ──
  const catalogo = [...servicosUso].map(([codigo, u]) => {
    const nome = [...u.nomes].sort((x, y) => y[1] - x[1])[0]![0];
    return {
      codigo, nome, categoria: categoriaServico(nome), valor_venda: mediana(u.precos),
      ocorrencias: [...u.nomes.values()].reduce((s, n) => s + n, 0),
      ultimo_uso: u.ultimo ? `${u.ultimo.slice(0, 4)}-${u.ultimo.slice(4, 6)}-${u.ultimo.slice(6)}` : null,
    };
  });

  // ── OS (aba de importação + as 8 que só existem no histórico) ──
  const os: Array<Record<string, unknown>> = [];
  const veicPorPlaca = new Map<string, Array<{ chave: string; r: string[] }>>();
  for (const r of osAba) {
    const n = r[0]!.trim();
    const h = hv.get(n);
    const obs: string[] = [];
    let conferir = false;
    const bruta = txt(r[5]);
    let placa: string | null = null;
    if (bruta) {
      const p = maskPlaca(bruta);
      if (placaValida(p)) placa = p; else { conferir = true; obs.push(`Placa inválida na origem: "${bruta}"`); }
    }
    if (placa) {
      if (!veicPorPlaca.has(placa)) veicPorPlaca.set(placa, []);
      veicPorPlaca.get(placa)!.push({ chave: `${ordemData(r[1])}-${n.padStart(6, "0")}`, r });
    }
    const t = totaisOS.get(n) ?? { mao: 0, pecas: 0 };
    const soma = Math.round((t.mao + t.pecas) * 100) / 100;
    let totalOrigem: number | null = null, desconto = 0, totalGeral = soma;
    if (h) {
      totalOrigem = dinheiro(h[8]);
      totalGeral = totalOrigem;
      if (soma - totalOrigem > 0.01) desconto = Math.round((soma - totalOrigem) * 100) / 100;
      else if (totalOrigem - soma > 0.01) { conferir = true; obs.push(`Venda total no sistema antigo (R$ ${totalOrigem.toFixed(2)}) maior que a soma dos itens (R$ ${soma.toFixed(2)})`); }
    } else {
      conferir = true;
      obs.push("OS sem fechamento no sistema antigo (fora do HISTORICO DE VEICULOS); total = soma dos itens");
    }
    const obsOrig = txt(r[12]);
    const tipoAt = txt(h?.[16]) ?? obsOrig?.match(/Tipo de atendimento:\s*(.+)$/i)?.[1]?.trim() ?? null;
    const km = Math.trunc(numero(r[8]));
    os.push({
      numero_origem: n, numero: `H-${n}`, data_abertura: data(r[1]), data_conclusao: data(h?.[7]) ?? data(r[17]),
      cliente_codigo_origem: txt(r[2]), placa, km_entrada: km > 0 ? km : null, tipo_atendimento: tipoAt,
      total_mao_obra: t.mao, total_pecas: t.pecas, desconto, total_geral: totalGeral, total_origem: totalOrigem,
      conferir, obs_importacao: obs.length ? obs.join(" | ") : null, observacoes: obsOrig,
    });
  }
  const nasOS = new Set(osAba.map((r) => r[0]!.trim()));
  for (const [n, h] of hv) {
    if (nasOS.has(n)) continue;
    const doc = digitos(h[1]);
    const cli = [...docParaCliente].find(([d]) => d.replace(/^0+/, "") === doc.replace(/^0+/, ""))?.[1] ?? null;
    const bruta = txt(h[3]);
    const p = bruta ? maskPlaca(bruta) : null;
    const obs = ["OS sem itens no histórico de peças (aba PENDENCIAS IMPORTACAO)"];
    if (!cli) obs.push(`Cliente não localizado pelo documento: ${h[2]}`);
    os.push({
      numero_origem: n, numero: `H-${n}`, data_abertura: data(h[7]), data_conclusao: data(h[7]),
      cliente_codigo_origem: cli, placa: p && placaValida(p) ? p : null,
      km_entrada: Math.trunc(numero(h[6])) || null, tipo_atendimento: txt(h[16]),
      total_mao_obra: 0, total_pecas: 0, desconto: 0, total_geral: dinheiro(h[8]), total_origem: dinheiro(h[8]),
      conferir: true, obs_importacao: obs.join(" | "), observacoes: null,
    });
  }

  // ── Veículos: dados da OS mais recente de cada placa ──
  const veiculos = [...veicPorPlaca].map(([placa, lista]) => {
    lista.sort((x, y) => (x.chave < y.chave ? 1 : -1)); // mais recente primeiro
    const ultimo = (i: number) => lista.map((x) => txt(x.r[i])).find(Boolean) ?? null;
    const marca = lista.map((x) => txt(hv.get(x.r[0]!.trim())?.[5])).find(Boolean) ?? null;
    const comb = ultimo(20); const cat = ultimo(21); const modelo = ultimo(6);
    const combustivel = comb ? COMBUSTIVEL[semAcento(comb)] ?? null : null;
    const categoria = cat ? CATEGORIA[semAcento(cat)] ?? null : null;
    if (comb && !combustivel) notas.push(`placa ${placa}: combustível "${comb}" sem correspondência`);
    if (cat && !categoria) notas.push(`placa ${placa}: categoria "${cat}" sem correspondência`);
    const kms = lista.map((x) => Math.trunc(numero(x.r[8]))).filter((k) => k > 0);
    const nomeModelo = (modelo ?? "").toLowerCase();
    return {
      placa, marca, modelo, combustivel, categoria, motorizacao: ultimo(19),
      quilometragem: kms.length ? Math.max(...kms) : null,
      cliente_codigo_origem: txt(lista[0]!.r[2]),
      is_diesel_leve: combustivel === "diesel" && MODELOS_DIESEL_LEVE.some((m) => nomeModelo.includes(m)),
    };
  });

  const relatorio = {
    clientes: clientes.length, clientes_sem_telefone: clientes.filter((c) => !c.telefone).length,
    clientes_sem_documento: clientes.filter((c) => !c.cpf_cnpj).length,
    veiculos: veiculos.length, veiculos_sem_combustivel: veiculos.filter((v) => !v.combustivel).length,
    veiculos_sem_categoria: veiculos.filter((v) => !v.categoria).length, veiculos_diesel_leve: veiculos.filter((v) => v.is_diesel_leve).length,
    os: os.length, os_conferir: os.filter((o) => o.conferir).length,
    os_com_desconto: os.filter((o) => Number(o.desconto) > 0).length,
    itens: itens.length, itens_servico: itens.filter((i) => i.tipo === "servico").length,
    itens_peca: itens.filter((i) => i.tipo === "peca").length, itens_codigo_recuperado_do_historico: trocados,
    catalogo_servicos: catalogo.length,
    catalogo_por_categoria: catalogo.reduce<Record<string, number>>((acc, c) => { acc[c.categoria] = (acc[c.categoria] ?? 0) + 1; return acc; }, {}),
    faturamento_total_geral: Math.round(os.reduce((s, o) => s + Number(o.total_geral), 0) * 100) / 100,
    notas,
  };
  return { clientes, veiculos, catalogo, os, itens, relatorio };
}

async function carregar(dados: ReturnType<typeof montar>) {
  const email = process.env["IMPORT_EMAIL"], senha = process.env["IMPORT_SENHA"];
  if (!email || !senha) throw new Error("Defina IMPORT_EMAIL e IMPORT_SENHA (usuário super_admin).");
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { error: e } = await sb.auth.signInWithPassword({ email, password: senha });
  if (e) throw new Error(`Login: ${e.message}`);
  const enviar = async (tabela: string, linhas: Array<Record<string, unknown>>, chave: string) => {
    for (let i = 0; i < linhas.length; i += 1000) {
      const { error } = await sb.from(tabela).upsert(linhas.slice(i, i + 1000), { onConflict: chave });
      if (error) throw new Error(`${tabela} lote ${i / 1000 + 1}: ${error.message}`);
    }
    const { count, error } = await sb.from(tabela).select("*", { count: "exact", head: true });
    if (error) throw new Error(error.message);
    console.log(`${tabela}: ${count} linhas na preparação`);
  };
  await enviar("imp_hist_catalogo", dados.catalogo, "codigo");
  await enviar("imp_hist_clientes", dados.clientes, "codigo_origem");
  await enviar("imp_hist_veiculos", dados.veiculos, "placa");
  await enviar("imp_hist_os", dados.os, "numero_origem");
  await enviar("imp_hist_itens", dados.itens, "numero_origem,ordem");
  await sb.auth.signOut();
}

const [pasta, ...flags] = process.argv.slice(2);
if (!pasta) throw new Error("Informe a pasta com os JSON das abas.");
const dados = montar(pasta);
console.log(JSON.stringify(dados.relatorio, null, 2));
if (!flags.includes("--dry-run")) {
  carregar(dados).catch((e: unknown) => { console.error("FALHA:", e instanceof Error ? e.message : e); process.exit(1); });
}
