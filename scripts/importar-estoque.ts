// FEAT-BUSCA-001 — importação da aba "ESTOQUE OFICINA INTELIGENTE" (planilha oficial
// "Estoque Pneucom x Oficina Inteligente - COM APLICACOES (copia 07-12)").
//
// Etapa 1 (este script): lê o JSON exportado da aba ({ values: string[][] }, como o
// spreadsheets.values.get do Google), valida, normaliza e grava na tabela de preparação
// public.importacao_estoque_20261210 (RLS: só super_admin). Não toca em public.pecas.
// Etapa 2 (scripts/importar-estoque.sql): dry-run e upsert em public.pecas, executados no banco.
//
// Uso:
//   IMPORT_EMAIL=... IMPORT_SENHA=... NODE_USE_ENV_PROXY=1 \
//     node --experimental-strip-types scripts/importar-estoque.ts <arquivo.json> [--dry-run]
//   --dry-run: só valida e imprime o relatório, sem gravar nada.
//
// Regras: não inventa valores (campo vazio = NULL; exceção pedida: Unidade vazia = "UN");
// linha sem código é pulada; código repetido: vale a 1ª ocorrência, as demais são puladas e
// relatadas (sem sobrescrever).
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://mdltfalemremexylbizc.supabase.co";
// chave publicável (pública por definição; a mesma de src/lib/supabase.ts)
const SUPABASE_KEY = "sb_publishable_jQEiz4hSUIChAUaTPQg1vw_edihyr09";
const TABELA = "importacao_estoque_20261210";

// Colunas da aba (linha 1 = cabeçalho, linha 2 = apelidos; dados a partir da 3ª)
const COL = {
  codigo: 0, descricao: 1, grupo: 3, unidade: 6, estoque: 7, ideal: 8, venda: 9, custo: 10,
  aplicacao: 12, refPrincipal: 13, barras: 14, ncm: 15, localizacao: 18, ref1: 21, ref2: 22,
  marca: 24, similaridade: 25,
} as const;

type Linha = {
  linha_planilha: number;
  codigo: string;
  nome: string;
  categoria: string | null;
  unidade: string;
  quantidade_estoque: number | null;
  quantidade_minima: number | null;
  valor_venda: number | null;
  valor_custo: number | null;
  aplicacoes: string | null;
  codigo_barras: string | null;
  ncm: string | null;
  localizacao: string | null;
  referencia_fabricante: string | null;
  codigo_importacao: string | null;
  fornecedor: string | null;
  codigo_similaridade: string | null;
};

const texto = (v: string | undefined): string | null => {
  const t = (v ?? "").trim();
  return t === "" ? null : t;
};

// "R$ 1.234,56" → 1234.56 ; vazio → null
function moeda(v: string | undefined, campo: string, linha: number): number | null {
  const t = texto(v);
  if (t === null) return null;
  const n = Number(t.replace(/R\$\s*/i, "").replace(/\./g, "").replace(",", ".").trim());
  if (!Number.isFinite(n)) throw new Error(`Linha ${linha}: ${campo} inválido "${t}"`);
  return Math.round(n * 100) / 100;
}

function inteiro(v: string | undefined, campo: string, linha: number): number | null {
  const t = texto(v);
  if (t === null) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  if (!Number.isInteger(n)) throw new Error(`Linha ${linha}: ${campo} não é inteiro "${t}"`);
  return n;
}

function main() {
  const [arquivo, ...flags] = process.argv.slice(2);
  if (!arquivo) throw new Error("Informe o arquivo JSON da aba.");
  const dryRun = flags.includes("--dry-run");
  const { values } = JSON.parse(readFileSync(arquivo, "utf8")) as { values: string[][] };

  const linhas: Linha[] = [];
  const semCodigo: Array<{ linha: number; descricao: string }> = [];
  const duplicados: Array<{ linha: number; codigo: string; descricao: string; mantida_linha: number }> = [];
  const refPrincipalDiferente: number[] = [];
  const vistos = new Map<string, number>();

  values.slice(2).forEach((bruta, i) => {
    const linha = i + 3; // número da linha na planilha
    const r = [...bruta, ...Array(26).fill("")];
    if (!r.some((c) => String(c ?? "").trim())) return; // linha vazia
    const codigo = texto(r[COL.codigo]);
    const nome = texto(r[COL.descricao]);
    if (!codigo || !nome) {
      semCodigo.push({ linha, descricao: nome ?? "(sem descrição)" });
      return;
    }
    if (vistos.has(codigo)) {
      duplicados.push({ linha, codigo, descricao: nome, mantida_linha: vistos.get(codigo)! });
      return;
    }
    vistos.set(codigo, linha);
    const refPrincipal = texto(r[COL.refPrincipal]);
    if (refPrincipal && refPrincipal !== codigo) refPrincipalDiferente.push(linha);
    linhas.push({
      linha_planilha: linha,
      codigo,
      nome,
      categoria: texto(r[COL.grupo]),
      unidade: texto(r[COL.unidade]) ?? "UN",
      quantidade_estoque: inteiro(r[COL.estoque], "Estoque", linha),
      quantidade_minima: inteiro(r[COL.ideal], "Ideal", linha),
      valor_venda: moeda(r[COL.venda], "Preço de venda", linha),
      valor_custo: moeda(r[COL.custo], "Preço de custo", linha),
      aplicacoes: texto(r[COL.aplicacao]),
      codigo_barras: texto(r[COL.barras]),
      ncm: texto(r[COL.ncm]), // texto: preserva zeros à esquerda
      localizacao: texto(r[COL.localizacao]),
      referencia_fabricante: texto(r[COL.ref1]),
      codigo_importacao: texto(r[COL.ref2]),
      fornecedor: texto(r[COL.marca]), // marca do produto (não há coluna de marca em pecas)
      codigo_similaridade: texto(r[COL.similaridade]),
    });
  });

  const conta = (f: (l: Linha) => unknown) => linhas.filter((l) => f(l) !== null && f(l) !== undefined).length;
  const relatorio = {
    linhas_com_conteudo: linhas.length + semCodigo.length + duplicados.length,
    linhas_com_codigo: linhas.length + duplicados.length,
    a_carregar: linhas.length,
    codigos_unicos: vistos.size,
    puladas_sem_codigo: semCodigo,
    puladas_codigo_repetido: duplicados,
    ref_principal_diferente_do_codigo: refPrincipalDiferente.length,
    com_codigo_barras: conta((l) => l.codigo_barras),
    com_similaridade: conta((l) => l.codigo_similaridade),
    com_referencia_1: conta((l) => l.referencia_fabricante),
    com_codigo_importacao: conta((l) => l.codigo_importacao),
    com_ncm: conta((l) => l.ncm),
    ncm_nao_numerico: linhas.filter((l) => l.ncm && !/^\d+$/.test(l.ncm)).length,
    estoque_vazio: linhas.filter((l) => l.quantidade_estoque === null).length,
    custo_vazio: linhas.filter((l) => l.valor_custo === null).length,
  };
  console.log(JSON.stringify(relatorio, null, 2));
  return { linhas, dryRun };
}

async function carregar(linhas: Linha[]) {
  const email = process.env["IMPORT_EMAIL"];
  const senha = process.env["IMPORT_SENHA"];
  if (!email || !senha) throw new Error("Defina IMPORT_EMAIL e IMPORT_SENHA (usuário super_admin).");
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { error: errLogin } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (errLogin) throw new Error(`Login: ${errLogin.message}`);

  const LOTE = 500;
  for (let i = 0; i < linhas.length; i += LOTE) {
    const lote = linhas.slice(i, i + LOTE);
    // upsert pela linha da planilha: reexecutar o script não duplica a preparação
    const { error } = await supabase.from(TABELA).upsert(lote, { onConflict: "linha_planilha" });
    if (error) throw new Error(`Lote ${i / LOTE + 1}: ${error.message}`);
    console.log(`lote ${i / LOTE + 1}: ${lote.length} linhas gravadas na preparação`);
  }
  const { count, error } = await supabase.from(TABELA).select("*", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  console.log(`preparação contém ${count} linhas`);
  await supabase.auth.signOut();
}

const { linhas, dryRun } = main();
if (!dryRun) {
  carregar(linhas).catch((e: unknown) => {
    console.error("FALHA:", e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
