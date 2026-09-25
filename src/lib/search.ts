export function removeAcentos(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Retorna um filtro .or() para busca em um campo com e sem acento.
 * Uso: q = q.or(searchOr("nome", busca))
 */
export function searchOr(campo: string, busca: string): string {
  const original = busca.trim().toLowerCase();
  const semAcento = removeAcentos(busca);

  if (original === semAcento) {
    // Sem acento na busca — busca simples
    return `${campo}.ilike.%${original}%`;
  }
  // Com acento — busca os dois
  return `${campo}.ilike.%${original}%,${campo}.ilike.%${semAcento}%`;
}

/**
 * Para buscas em múltiplos campos.
 * Retorna string para uso em .or()
 * Exemplo: q = q.or(searchMulti(["nome","cpf_cnpj"], busca))
 */
export function searchMulti(campos: string[], busca: string): string {
  const original = busca.trim().toLowerCase();
  const semAcento = removeAcentos(busca);
  const filtros: string[] = [];

  for (const campo of campos) {
    filtros.push(`${campo}.ilike.%${original}%`);
    if (original !== semAcento) {
      filtros.push(`${campo}.ilike.%${semAcento}%`);
    }
  }
  return filtros.join(",");
}
