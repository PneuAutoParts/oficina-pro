// FEAT-EST-003 — backfill de pecas.data_ultima_venda / data_ultima_compra a partir da planilha oficial.
//
// Fonte: aba "ESTOQUE OFICINA INTELIGENTE" (planilha 1C2O1TQB2UP8tYaADPrO05fZbW_J10p0GlR-YDysSdWA),
// col. T = Data Última Venda, col. U = Data Última Compra, formato M/D/AAAA.
// Casa pelo código da peça (col. A) na filial Matriz. Pula as mesmas linhas que a importação do
// estoque pulou (código vazio e código repetido: fica a 1ª ocorrência). Só preenche data vazia
// (não sobrescreve o que o sistema já gravou). Idempotente.
//
// Uso:
//   IMPORT_EMAIL=... IMPORT_SENHA=... NODE_USE_ENV_PROXY=1 \
//   node --experimental-strip-types scripts/backfill-datas-estoque.ts <estoque_oficial.json> [--dry-run]
//   (o JSON é o retorno de get_values da aba: { values: [[...], ...] }, 2 linhas de cabeçalho)
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const URL = "https://mdltfalemremexylbizc.supabase.co";
const KEY = "sb_publishable_jQEiz4hSUIChAUaTPQg1vw_edihyr09"; // chave pública (mesma de src/lib/supabase.ts)
const FILIAL = "29a2154c-bdeb-4fd3-8bb2-3489ee0e9184";

function data(s: string | undefined): string | null {
  const m = (s ?? "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

async function main() {
  const [arq, flag] = process.argv.slice(2);
  const dry = flag === "--dry-run";
  const values: string[][] = JSON.parse(readFileSync(arq, "utf8")).values.slice(2);
  const vistos = new Set<string>();
  const alvo: Array<{ codigo: string; venda: string | null; compra: string | null }> = [];
  let pulados = 0;
  for (const r of values) {
    const codigo = (r[0] ?? "").trim();
    if (!codigo || vistos.has(codigo)) { pulados++; continue; }
    vistos.add(codigo);
    const venda = data(r[19]);
    const compra = data(r[20]);
    if (venda || compra) alvo.push({ codigo, venda, compra });
  }
  console.log(`linhas=${values.length} puladas=${pulados} com_data=${alvo.length} venda=${alvo.filter((a) => a.venda).length} compra=${alvo.filter((a) => a.compra).length}`);
  if (dry) return;

  const sb = createClient(URL, process.env.SUPABASE_KEY ?? KEY, { auth: { persistSession: false } });
  const { error: el } = await sb.auth.signInWithPassword({ email: process.env.IMPORT_EMAIL!, password: process.env.IMPORT_SENHA! });
  if (el) throw el;

  let ok = 0, semPeca = 0, iguais = 0;
  const fila = [...alvo];
  async function worker() {
    for (let a = fila.shift(); a; a = fila.shift()) {
      const { data: p, error } = await sb.from("pecas").select("id,data_ultima_venda,data_ultima_compra")
        .eq("codigo", a.codigo).eq("filial_id", FILIAL).maybeSingle();
      if (error) throw error;
      if (!p) { semPeca++; continue; }
      const patch: Record<string, string> = {};
      if (!p.data_ultima_venda && a.venda) patch.data_ultima_venda = a.venda;
      if (!p.data_ultima_compra && a.compra) patch.data_ultima_compra = a.compra;
      if (!Object.keys(patch).length) { iguais++; continue; }
      const { error: eu } = await sb.from("pecas").update(patch as never).eq("id", p.id);
      if (eu) throw eu;
      ok++;
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  console.log(`atualizadas=${ok} ja_preenchidas=${iguais} sem_peca=${semPeca}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
