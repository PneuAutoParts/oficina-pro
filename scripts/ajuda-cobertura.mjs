#!/usr/bin/env node
// AJUDA-001 — confere se a base de conhecimento acompanha as telas:
//  - toda tela do app (src/routes/_app.*.tsx) tem um artigo em src/lib/ajuda/artigos/
//  - nenhum artigo aponta para tela que não existe mais
// Rodar: npm run ajuda:cobertura  (sai com erro se faltar algo)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const raiz = new URL("..", import.meta.url).pathname;
const norm = (r) => { const x = r.replace(/^\/_app/, "").replace(/_(?=\/|$)/g, "").replace(/\/+$/, ""); return x === "" ? "/" : x; };

const telas = new Map();
for (const f of readdirSync(join(raiz, "src/routes"))) {
  if (!/^_app\..+\.tsx$/.test(f)) continue;
  const m = readFileSync(join(raiz, "src/routes", f), "utf8").match(/createFileRoute\("([^"]+)"\)/);
  if (m) telas.set(norm(m[1]), f);
}

const cobertas = new Map();
const dir = join(raiz, "src/lib/ajuda/artigos");
for (const f of readdirSync(dir)) {
  const s = readFileSync(join(dir, f), "utf8");
  for (const m of s.matchAll(/id: "([^"]+)"[\s\S]*?rotas: \[([^\]]*)\]/g)) {
    for (const r of m[2].matchAll(/"([^"]+)"/g)) cobertas.set(norm(r[1]), `${m[1]} (${f})`);
  }
}

// destinos do botão "Ir para a tela" de telas que dependem de um registro
const destinos = [];
for (const f of readdirSync(dir)) for (const m of readFileSync(join(dir, f), "utf8").matchAll(/irPara: \{ rota: "([^"]+)"/g)) destinos.push([norm(m[1]), f]);
const destinoRuim = destinos.filter(([r]) => !telas.has(r));
if (destinoRuim.length) console.log("Botão 'Ir para a tela' apontando para tela que NÃO existe:\n  " + destinoRuim.map(([r, f]) => `${r} (${f})`).join("\n  "));

const semArtigo = [...telas.keys()].filter((t) => !cobertas.has(t));
const orfaos = [...cobertas.keys()].filter((r) => !telas.has(r));
console.log(`Ajuda: ${telas.size} telas, ${new Set(cobertas.values()).size} artigos ligados a telas.`);
if (semArtigo.length) console.log("Telas SEM artigo:\n  " + semArtigo.map((t) => `${t}  (${telas.get(t)})`).join("\n  "));
if (orfaos.length) console.log("Artigos apontando para tela que NÃO existe:\n  " + orfaos.map((r) => `${r}  ← ${cobertas.get(r)}`).join("\n  "));
if (semArtigo.length || orfaos.length || destinoRuim.length) process.exit(1);
console.log("Cobertura OK: toda tela tem artigo e nenhum artigo aponta para tela inexistente.");
