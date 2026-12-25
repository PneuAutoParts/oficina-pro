// CFG-LOGO-001 — logo único da oficina. A base é o logo cadastrado nas etiquetas (quadrado 1:1 e retangular 3:1,
// já recortados e com limite de tamanho); vale em todo o sistema. logo_url (antigo, sem tela de envio) fica de reserva.
// - "retangular": cabeçalho de OS, orçamento, checklist, etiquetas e notas
// - "quadrado": menu lateral e ícones
type ComLogos = { etiqueta_logo_quadrado?: string | null; etiqueta_logo_retangular?: string | null; logo_url?: string | null; logo_nota_fiscal?: string | null } | null | undefined;

export function logoOficina(cfg: ComLogos, formato: "retangular" | "quadrado" = "retangular"): string | null {
  if (!cfg) return null;
  return formato === "quadrado"
    ? cfg.etiqueta_logo_quadrado || cfg.logo_url || cfg.etiqueta_logo_retangular || null
    : cfg.etiqueta_logo_retangular || cfg.logo_url || cfg.etiqueta_logo_quadrado || null;
}

/** logo das notas fiscais: o próprio das notas, se houver; senão o logo retangular da oficina */
export function logoNotaFiscal(cfg: ComLogos): string | null {
  return cfg?.logo_nota_fiscal || logoOficina(cfg, "retangular");
}
