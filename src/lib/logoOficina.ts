// CFG-LOGO-001 — logo único da oficina. A base é o logo cadastrado nas etiquetas (quadrado 1:1 e retangular 3:1,
// já recortados e com limite de tamanho); vale em todo o sistema. logo_url (antigo, sem tela de envio) fica de reserva.
// - "retangular": cabeçalho de OS, orçamento, checklist, etiquetas e notas
// - "quadrado": menu lateral e ícones
type ComLogos = { etiqueta_logo_quadrado?: string | null; etiqueta_logo_retangular?: string | null; logo_url?: string | null; logo_nota_fiscal?: string | null; identidade_modo?: string | null } | null | undefined;

/** logo cadastrado, independente da escolha logo/nome (para a tela de identidade e as etiquetas) */
export function logoCadastrado(cfg: ComLogos, formato: "retangular" | "quadrado" = "retangular"): string | null {
  if (!cfg) return null;
  return formato === "quadrado"
    ? cfg.etiqueta_logo_quadrado || cfg.logo_url || cfg.etiqueta_logo_retangular || null
    : cfg.etiqueta_logo_retangular || cfg.logo_url || cfg.etiqueta_logo_quadrado || null;
}

/** CFG-LOGO-002: logo a exibir no menu e nos documentos — null quando a oficina escolheu aparecer só pelo nome */
export function logoOficina(cfg: ComLogos, formato: "retangular" | "quadrado" = "retangular"): string | null {
  if (cfg?.identidade_modo === "nome") return null;
  return logoCadastrado(cfg, formato);
}

/** mostrar o nome em texto? Só quando não há logo a exibir (logo e nome nunca aparecem os dois) */
export function exibirNomeOficina(cfg: ComLogos): boolean {
  return !logoOficina(cfg, "retangular");
}

/** logo das notas fiscais: o próprio das notas, se houver; senão o logo retangular da oficina */
export function logoNotaFiscal(cfg: ComLogos): string | null {
  if (cfg?.identidade_modo === "nome") return null;
  return cfg?.logo_nota_fiscal || logoOficina(cfg, "retangular");
}
