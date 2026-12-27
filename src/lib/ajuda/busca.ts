// AJUDA-001 — busca nos artigos, no próprio navegador (não usa o banco nem IA).
// Ignora acentos e maiúsculas, palavras vazias ("como", "onde", "faço"...), entende plural simples e alguns sinônimos
// do dia a dia da oficina. Só mostra artigos de telas que o perfil e o plano da pessoa abrem.
import type { ArtigoAjuda } from "./tipos";

export const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9$/ ]+/g, " ").replace(/\s+/g, " ").trim();

const VAZIAS = new Set(("a o as um uma uns umas de do da dos das no na nos nas em por para pra pro com sem e ou que " +
  "como onde quando qual quais quem eu meu minha meus minhas voce faco fazer faz consigo posso pode ver vejo esta estao " +
  "isso essa esse aqui la ja nao sim tem ter ao aos se me mim lo la").split(" "));

// sinônimos: o que a pessoa digita → palavra que aparece nos artigos
const SINONIMOS: Record<string, string[]> = {
  carro: ["veiculo"], carros: ["veiculo"], caminhao: ["veiculo"], van: ["veiculo"], moto: ["veiculo"], placa: ["veiculo", "placa"],
  ordem: ["os"], servicos: ["servico"], oficina: ["oficina"], patio: ["patio", "kanban"],
  nota: ["nota", "nf"], notas: ["nota", "nf"], nfe: ["nf", "nota"], nfse: ["nf", "nota"], cupom: ["nota"],
  dinheiro: ["caixa"], gaveta: ["caixa", "fechamento"], pagar: ["pagar"], receber: ["receber"], boleto: ["receber", "pagar"],
  dre: ["dre", "resultado"], lucro: ["dre", "margem"], prejuizo: ["dre"], faturamento: ["faturamento", "fatura"],
  peca: ["peca"], pecas: ["peca"], produto: ["peca"], produtos: ["peca"], estoque: ["estoque", "peca"],
  zap: ["whatsapp"], wpp: ["whatsapp"], whats: ["whatsapp"], mensagem: ["whatsapp", "mensagem"],
  senha: ["senha", "usuario"], login: ["usuario", "acesso"], funcionario: ["usuario", "equipe"], mecanico: ["mecanico"],
  preco: ["preco", "valor"], valor: ["valor", "preco"], cobrar: ["preco", "faturar"], desconto: ["desconto"],
  imprimir: ["impressao", "imprimir"], logo: ["logo", "identidade"], etiqueta: ["etiqueta"], etiquetas: ["etiqueta"],
  avaliacao: ["pesquisa", "satisfacao"], mexeu: ["alterou", "historico"], mudou: ["alterou", "historico"], alterou: ["alterou", "historico"],
  acho: ["procurar"], achar: ["procurar"], encontrar: ["procurar"], caro: ["preco"], barato: ["preco"], campos: ["campo"], nps: ["nps", "satisfacao"], cliente: ["cliente"], clientes: ["cliente"],
};

const raiz = (t: string) => (t.length > 4 && t.endsWith("s") ? t.slice(0, -1) : t);
export const termos = (q: string) =>
  normalizar(q).split(" ").filter((t) => t.length > 1 && !VAZIAS.has(t)).slice(0, 8);

interface Indexado { a: ArtigoAjuda; titulo: string; perguntas: string; palavras: string; resumo: string; resto: string }
let cache: { fonte: ArtigoAjuda[]; idx: Indexado[] } | null = null;
function indexar(artigos: ArtigoAjuda[]): Indexado[] {
  if (cache?.fonte === artigos) return cache.idx;
  const idx = artigos.map((a) => ({
    a,
    titulo: normalizar(`${a.titulo} ${a.modulo}`),
    perguntas: normalizar(a.perguntas.join(" ")),
    palavras: normalizar(a.palavras ?? ""),
    resumo: normalizar(`${a.resumo} ${a.ondeFica ?? ""}`),
    resto: normalizar([...(a.tarefas ?? []).flatMap((t) => [t.titulo, ...t.passos]), ...(a.problemas ?? []).flatMap((p) => [p.problema, p.solucao])].join(" ")),
  }));
  cache = { fonte: artigos, idx };
  return idx;
}

const contem = (texto: string, t: string) => {
  if (t.length < 4) return new RegExp(`(^| )${t}( |$)`).test(texto);
  return texto.includes(raiz(t));
};

export interface ResultadoBusca { artigo: ArtigoAjuda; pontos: number }

/** busca: soma pontos por onde cada palavra aparece; exige que ao menos metade das palavras apareça */
export function buscarArtigos(q: string, artigos: ArtigoAjuda[], limite = 8): ResultadoBusca[] {
  const ts = termos(q);
  if (ts.length === 0) return [];
  const out: ResultadoBusca[] = [];
  for (const i of indexar(artigos)) {
    let pontos = 0, achou = 0;
    for (const t of ts) {
      const variantes = [t, ...(SINONIMOS[t] ?? [])];
      let melhor = 0;
      for (const v of variantes) {
        const p = (contem(i.titulo, v) ? 6 : 0) + (contem(i.palavras, v) ? 4 : 0) + (contem(i.perguntas, v) ? 3 : 0)
          + (contem(i.resumo, v) ? 2 : 0) + (contem(i.resto, v) ? 1 : 0);
        melhor = Math.max(melhor, p);
      }
      if (melhor > 0) { achou++; pontos += melhor; }
    }
    if (achou > 0 && achou >= Math.ceil(ts.length / 2)) out.push({ artigo: i.a, pontos: pontos + achou * 2 });
  }
  return out.sort((x, y) => y.pontos - x.pontos).slice(0, limite);
}
