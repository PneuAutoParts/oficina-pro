// SITE-002 — nome e domínio do produto num lugar só. Trocar aqui quando o nome for definido e o domínio comprado.
// DOMINIO usa ".example", reservado (RFC 2606): nunca existe na internet, então não aponta para site de ninguém.
// Enquanto DOMINIO_DEFINITIVO = false, o domínio não é publicado em lugar nenhum (canonical, og:url, e-mail):
// o site funciona no endereço da Vercel, com links relativos.
export const MARCA = {
  NOME: "OficinaCalc Pro",
  DOMINIO: "oficinacalc.example",
  DOMINIO_DEFINITIVO: false,
} as const;

/** endereço absoluto (canonical/og:url) só quando houver domínio definitivo */
export function urlAbsoluta(caminho: string): string | null {
  return MARCA.DOMINIO_DEFINITIVO ? `https://${MARCA.DOMINIO}${caminho}` : null;
}

/** meta tags de endereço: vazias enquanto o domínio for fictício */
export function metaEndereco(caminho: string) {
  const url = urlAbsoluta(caminho);
  return url ? { meta: [{ property: "og:url", content: url }], links: [{ rel: "canonical", href: url }] } : { meta: [], links: [] };
}
