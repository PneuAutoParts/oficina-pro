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

// MENU-001: todo "Menu › Grupo › Item" da ajuda precisa existir no menu de verdade (src/components/layout/nav-items.ts)
const navSrc = readFileSync(join(raiz, "src/components/layout/nav-items.ts"), "utf8");
const navBloco = navSrc.slice(navSrc.indexOf("export const NAV_ITEMS"), navSrc.indexOf("\n];", navSrc.indexOf("export const NAV_ITEMS")));
const caminhos = new Set(); let grupo = null;
for (const l of navBloco.split("\n")) {
  let m;
  if ((m = l.match(/^  \{ label: "([^"]+)", to:/))) { grupo = null; caminhos.add(m[1]); }
  else if ((m = l.match(/^    label: "([^"]+)",/))) { grupo = m[1]; caminhos.add(m[1]); }
  else if ((m = l.match(/^      \{ label: "([^"]+)", to:/)) && grupo) caminhos.add(`${grupo} › ${m[1]}`);
}
const menuRuim = [];
for (const f of readdirSync(dir)) for (const m of readFileSync(join(dir, f), "utf8").matchAll(/Menu › ([^"(,.]+)/g)) {
  const partes = m[1].trim().split(" › ");
  const caminho = partes.slice(0, 2).join(" › ");
  if (!caminhos.has(caminho)) menuRuim.push(`Menu › ${m[1].trim()} (${f})`);
}
if (menuRuim.length) console.log("Ajuda citando caminho que NÃO existe no menu:\n  " + [...new Set(menuRuim)].join("\n  "));

const semArtigo = [...telas.keys()].filter((t) => !cobertas.has(t));
const orfaos = [...cobertas.keys()].filter((r) => !telas.has(r));
console.log(`Ajuda: ${telas.size} telas, ${new Set(cobertas.values()).size} artigos ligados a telas.`);
if (semArtigo.length) console.log("Telas SEM artigo:\n  " + semArtigo.map((t) => `${t}  (${telas.get(t)})`).join("\n  "));
if (orfaos.length) console.log("Artigos apontando para tela que NÃO existe:\n  " + orfaos.map((r) => `${r}  ← ${cobertas.get(r)}`).join("\n  "));
if (semArtigo.length || orfaos.length || destinoRuim.length || menuRuim.length) process.exit(1);
console.log(`Cobertura OK: toda tela tem artigo, nenhum artigo aponta para tela inexistente e os ${caminhos.size} caminhos do menu citados na ajuda existem.`);
