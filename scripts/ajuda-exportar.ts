// AJUDA-002 — grava a "impressão digital" (SHA-256) do texto de cada artigo para a Edge Function ajuda-ia
// (supabase/functions/ajuda-ia/hashes.json). A função só aceita texto de artigo cujo hash bate: a IA recebe
// apenas o conteúdo oficial da base, mesmo que alguém altere o que o navegador envia.
//   npm run ajuda:exportar               → grava hashes.json
//   npm run ajuda:exportar -- --conferir → falha se hashes.json estiver desatualizado (roda na verificação)
// Depois de mudar artigos: exportar e publicar a função ajuda-ia de novo.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { ARTIGOS } from "../src/lib/ajuda/index.ts";
import { textoParaIA } from "../src/lib/ajuda/texto-ia.ts";

const destino = new URL("../supabase/functions/ajuda-ia/hashes.json", import.meta.url);
const hashes = Object.fromEntries(ARTIGOS.map((a) => [a.id, createHash("sha256").update(textoParaIA(a), "utf8").digest("hex")]));
const json = JSON.stringify(hashes, null, 1) + "\n";
if (process.argv.includes("--conferir")) {
  const atual = existsSync(destino) ? readFileSync(destino, "utf8") : "";
  if (atual !== json) { console.log("Ajuda IA: hashes.json DESATUALIZADO — rode npm run ajuda:exportar e publique a função ajuda-ia"); process.exit(1); }
  console.log(`Ajuda IA: hashes.json em dia (${ARTIGOS.length} artigos).`);
} else {
  writeFileSync(destino, json);
  console.log(`Ajuda IA: hashes.json gravado (${ARTIGOS.length} artigos, ${Math.round(json.length / 1024)} KB).`);
}
