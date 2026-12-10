// FEAT-BUSCA-001 — regras da busca de peças (mesma lógica da aba "BUSCA PECA" da planilha oficial).
// A busca em si roda no banco (RPC buscar_pecas, migration 023). Aqui ficam só as regras que a
// tela precisa: limite de 5 palavras e normalização para destacar os trechos encontrados.

export const MAX_PALAVRAS_BUSCA = 5;
export const MSG_BUSCA_VAZIA = "Nenhum item encontrado com esses termos";

// MAIÚSCULAS e sem acento, caractere a caractere (mantém o tamanho do texto para o destaque)
export function normalizarBusca(texto: string): string {
  let saida = "";
  for (const c of texto) saida += c.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().charAt(0) || c;
  return saida;
}

// Palavras usadas na busca (as 5 primeiras) e quantas foram ignoradas
export function palavrasDaBusca(consulta: string): { usadas: string[]; ignoradas: number } {
  const todas = consulta.trim().split(/\s+/).filter(Boolean);
  return { usadas: todas.slice(0, MAX_PALAVRAS_BUSCA), ignoradas: Math.max(0, todas.length - MAX_PALAVRAS_BUSCA) };
}

export type TrechoDestacado = { texto: string; destaque: boolean };

// Quebra o texto em trechos, marcando onde aparece alguma das palavras buscadas
// (ignora maiúsculas/acentos; tenta também a palavra sem - . /, como no banco).
export function destacarTrechos(texto: string, consulta: string): TrechoDestacado[] {
  if (!texto) return [];
  const { usadas } = palavrasDaBusca(consulta);
  const alvos = new Set<string>();
  for (const p of usadas) {
    const n = normalizarBusca(p);
    if (n) alvos.add(n);
    const semPont = n.replace(/[-./]/g, "");
    if (semPont && semPont !== n) alvos.add(semPont);
  }
  if (!alvos.size) return [{ texto, destaque: false }];

  const base = normalizarBusca(texto);
  const marcado = new Array<boolean>(texto.length).fill(false);
  for (const alvo of alvos) {
    let i = base.indexOf(alvo);
    while (i !== -1) {
      for (let k = i; k < i + alvo.length && k < marcado.length; k++) marcado[k] = true;
      i = base.indexOf(alvo, i + 1);
    }
  }
  const trechos: TrechoDestacado[] = [];
  for (let i = 0; i < texto.length; i++) {
    const ultimo = trechos[trechos.length - 1];
    if (ultimo && ultimo.destaque === marcado[i]) ultimo.texto += texto[i];
    else trechos.push({ texto: texto[i] ?? "", destaque: Boolean(marcado[i]) });
  }
  return trechos;
}
