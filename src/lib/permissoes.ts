// INF-001 — matriz de acesso por papel (espelha a SESSION 2026-09-07 do Notion).
// O banco (RLS) é quem protege os dados; aqui só se decide o que aparece no menu e quais telas abrem.
import type { UserRole } from "@/types/database";

export const ROLES: UserRole[] = ["super_admin", "gerencial", "gestor", "atendente", "mecanico", "financeiro"];

export const ROLE_LABEL: Record<UserRole, string> = {
  super_admin: "Super admin",
  gerencial: "Gerencial",
  gestor: "Gestor",
  atendente: "Atendente",
  mecanico: "Mecânico",
  financeiro: "Financeiro",
};

const GESTAO: UserRole[] = ["super_admin", "gerencial", "gestor"];

// Prefixo de rota → papéis que podem abrir. O primeiro prefixo que casar vale.
const ACESSO: Array<[string, UserRole[]]> = [
  ["/dashboard", [...GESTAO, "financeiro", "atendente", "mecanico"]], // FEAT-DASH-001: cada perfil vê os blocos dele (conferido no banco)
  ["/comissoes", [...GESTAO, "atendente", "mecanico", "financeiro"]], // FEAT-COM-001: gestão vê todas; os demais, só as próprias (RLS)
  ["/atendimento", [...GESTAO, "atendente", "mecanico"]],
  // abrir OS (entrada rápida / nova): o banco só deixa gestão e atendente inserir
  ["/os/entrada", [...GESTAO, "atendente"]],
  ["/os/nova", [...GESTAO, "atendente"]],
  ["/os", [...GESTAO, "atendente", "mecanico"]],
  ["/vendas", [...GESTAO, "atendente"]], // PDV-001: o banco deixa vender quem movimenta estoque
  ["/orcamentos", [...GESTAO, "atendente"]],
  ["/clientes", [...GESTAO, "atendente"]],
  ["/veiculos", [...GESTAO, "atendente"]],
  ["/catalogo", [...GESTAO, "atendente"]],
  // FEAT-EST-004/005/006: inventário (atendente conta), inteligência e compras só gestão
  ["/estoque/inteligencia", GESTAO],
  ["/estoque/compras", GESTAO],
  ["/estoque/grupos-sem-area", GESTAO],
  ["/estoque", [...GESTAO, "atendente"]],
  ["/financeiro", [...GESTAO, "financeiro"]],
  ["/relatorios", [...GESTAO, "financeiro"]],
  // FEAT-CRM-001: conversas do WhatsApp e origem dos contatos — quem atende (RLS igual)
  ["/crm", [...GESTAO, "atendente"]],
  // FEAT-MKT-001: pesquisas de satisfação e métricas — quem atende (RLS igual)
  ["/marketing", [...GESTAO, "atendente"]],
  // FEAT-OS-STATUS-001: status e pátio — gestão (o banco aceita super_admin, gerencial, gestor)
  ["/configuracoes/status", GESTAO],
  // FEAT-IMP-003: impressão da OS — gestão (RLS config_update)
  ["/configuracoes/impressao", GESTAO],
  ["/configuracoes/checklist", GESTAO], // FEAT-OS-CHECKLIST-001: modelo do checklist de entrada
  ["/configuracoes/marketing", GESTAO], // FEAT-MKT-001: links e pesquisa (RLS config_update)
  ["/configuracoes/painel", ["super_admin", "gerencial"]], // FEAT-DASH-001: blocos por perfil e meta
  ["/configuracoes/fiscal", ["super_admin", "gerencial", "gestor", "financeiro"]], // F9: CNPJ/UF/ambiente e certificado A1 (envio só super_admin/gerencial, conferido no servidor)
  ["/configuracoes/whatsapp", GESTAO], // FEAT-CRM-001: conexão WAHA (chaves: só super_admin/gerencial, conferido no banco)
  ["/configuracoes/comissoes", GESTAO], // FEAT-COM-001: regras de comissão e equipe
  ["/configuracoes/assinatura", [...GESTAO, "financeiro"]], // PLANO-GATE-001: ver o plano e pedir troca (a troca é da plataforma)
  ["/plataforma", ["super_admin"]], // MT-001: cadastro de oficinas (o servidor confere plataforma_admins)
  ["/configuracoes", ["super_admin", "gerencial"]],
  ["/onboarding", ["super_admin", "gerencial"]],
];

export function podeAcessar(pathname: string, role: UserRole | null | undefined): boolean {
  if (!role) return false;
  // CFG-HUB-001: a Central de configurações abre para quem tem ao menos uma configuração (cada cartão confere a sua)
  if (pathname === "/configuracoes" || pathname === "/configuracoes/") return [...GESTAO, "financeiro"].includes(role);
  const regra = ACESSO.find(([prefixo]) => pathname === prefixo || pathname.startsWith(`${prefixo}/`));
  return regra ? regra[1].includes(role) : true;
}

// Tela inicial de cada papel
export function rotaInicial(role: UserRole | null | undefined): string {
  if (role === "mecanico") return "/os";
  if (role === "atendente") return "/atendimento";
  return "/dashboard";
}

// FEAT-EST-003: ajuste de estoque, inventário e sugestão de compra — só gestão.
// (O banco também bloqueia: private.estoque_aplicar recusa outros papéis.)
export function podeGerirEstoque(role: UserRole | null | undefined): boolean {
  return !!role && GESTAO.includes(role);
}
