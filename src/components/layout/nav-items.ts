import { BarChart3, ClipboardList, HelpCircle, Home, LayoutDashboard, Megaphone, Package, Percent, ShoppingCart, Users, Wallet, Wrench, type LucideIcon } from "lucide-react";
import type { UserRole } from "@/types/database";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon; // A11Y-001: ícones de linha (antes emojis), iguais ao resto do app
  children?: { label: string; to: string; ativoEm?: string[] }[];
  /** MENU-002: outras telas que contam como este item (abas da mesma tela) */
  ativoEm?: string[];
}

// MENU-001 (28/12/2026): menu em 8 grupos, na ordem do dia da oficina. Cada tela aparece UMA vez e com nome único.
// Os endereços das telas não mudaram. Configurações saiu da lista e abre pela engrenagem do topo (AppHeader);
// os manuais abrem pelo botão "?" e pelos botões das próprias telas; "Grupos sem área" é aviso na tela de Peças
// e cartão na Central de configurações. Mudou o menu? Atualize os campos ondeFica da ajuda
// (npm run ajuda:cobertura confere) e docs/mapa-mental/MAPA-MENTAL.md.
export const NAV_ITEMS: NavItem[] = [
  // MENU-002: Painel e Atendimento são abas da mesma tela; o atendente abre direto no Atendimento (AppSidebar)
  { label: "Início", to: "/dashboard", icon: Home, ativoEm: ["/atendimento"] },
  {
    label: "Oficina",
    to: "/os/kanban",
    icon: Wrench,
    children: [
      { label: "Entrada rápida", to: "/os/entrada" },
      { label: "Pátio", to: "/os/kanban" },
      { label: "Lista de OS", to: "/os/lista" },
      { label: "Nova OS", to: "/os/nova" },
      { label: "Orçamentos", to: "/orcamentos" },
    ],
  },
  { label: "Venda balcão", to: "/vendas/balcao", icon: ShoppingCart },
  {
    label: "Clientes e veículos",
    to: "/clientes",
    icon: Users,
    children: [
      { label: "Clientes", to: "/clientes" },
      { label: "Veículos", to: "/veiculos" },
    ],
  },
  {
    label: "Catálogo e estoque",
    to: "/catalogo/pecas",
    icon: Package,
    children: [
      { label: "Peças", to: "/catalogo/pecas" },
      { label: "Serviços", to: "/catalogo/servicos" },
      { label: "Inventário", to: "/estoque/inventario" },
      { label: "Etiquetas", to: "/estoque/etiquetas" },
      { label: "Ruptura e parado", to: "/estoque/inteligencia" },
      { label: "Sugestão de compra", to: "/estoque/compras" },
    ],
  },
  {
    label: "Financeiro",
    to: "/financeiro/contas-receber",
    icon: Wallet,
    children: [
      { label: "Contas a receber", to: "/financeiro/contas-receber" },
      { label: "Contas a pagar", to: "/financeiro/contas-pagar" },
      { label: "Entrada de notas", to: "/financeiro/entrada-notas" },
      { label: "Caixa", to: "/financeiro/caixa" },
      { label: "Fechamento de caixa", to: "/financeiro/fechamento" },
      { label: "Conciliação bancária", to: "/financeiro/conciliacao" },
      { label: "Notas fiscais", to: "/financeiro/notas-fiscais" },
      { label: "DRE", to: "/financeiro/dre" },
    ],
  },
  {
    label: "Marketing",
    to: "/marketing",
    icon: Megaphone,
    children: [
      { label: "Conversas do WhatsApp", to: "/crm/conversas" },
      { label: "Origem dos contatos", to: "/crm/origens" },
      { label: "Resumo do marketing", to: "/marketing" },
      { label: "Clientes novos", to: "/marketing/clientes-novos" },
      { label: "Campanhas e retorno", to: "/marketing/retorno" },
      { label: "Serviços que voltam", to: "/marketing/servicos-que-voltam" },
      { label: "Pesquisas de satisfação", to: "/marketing/pesquisas", ativoEm: ["/marketing/satisfacao"] }, // MENU-002: abas Enviar | Resultados
    ],
  },
  {
    label: "Relatórios",
    to: "/relatorios/os",
    icon: BarChart3,
    children: [
      { label: "OS", to: "/relatorios/os" },
      { label: "Análise de OS", to: "/relatorios/analise" },
      { label: "Oportunidades de retorno", to: "/relatorios/oportunidades" },
      { label: "Resultado financeiro", to: "/relatorios/financeiro" },
      { label: "Produtividade", to: "/relatorios/produtividade" },
      { label: "Vendas do balcão", to: "/relatorios/vendas" },
      { label: "Comissões", to: "/comissoes" },
      { label: "Estoque por grupo e marca", to: "/relatorios/estoque" },
    ],
  },
];

// Telas fora do menu: nome no topo da página (as de Configurações ficam em AppLayout)
export const TITULOS_FORA_DO_MENU: Record<string, string> = {
  "/crm/manual": "Marketing · Manual do WhatsApp",
  "/marketing/como-funciona": "Marketing · Como funciona",
  "/comissoes/manual": "Relatórios · Comissões: como funciona",
  "/estoque/grupos-sem-area": "Catálogo e estoque · Grupos sem área",
  "/plataforma": "Plataforma · Oficinas",
  "/dashboard": "Início · Painel",
  "/atendimento": "Início · Atendimento",
  "/marketing/pesquisas": "Marketing · Pesquisas de satisfação",
  "/marketing/satisfacao": "Marketing · Pesquisas de satisfação",
};

// MENU-001: barra de baixo do celular por perfil (até 5 atalhos; quem não pode abrir não vê — MobileNav confere)
export interface AtalhoCelular { label: string; to: string | null; icon: LucideIcon } // to null = abre a ajuda
const AJUDA: AtalhoCelular = { label: "Ajuda", to: null, icon: HelpCircle };
const GESTAO_CEL: AtalhoCelular[] = [
  { label: "Painel", to: "/dashboard", icon: LayoutDashboard },
  { label: "Pátio", to: "/os/kanban", icon: Wrench },
  { label: "Balcão", to: "/vendas/balcao", icon: ShoppingCart },
  { label: "Financeiro", to: "/financeiro/caixa", icon: Wallet },
  { label: "Relatórios", to: "/relatorios/os", icon: BarChart3 },
];
export const BARRA_CELULAR: Record<UserRole, AtalhoCelular[]> = {
  super_admin: GESTAO_CEL,
  gerencial: GESTAO_CEL,
  gestor: GESTAO_CEL,
  atendente: [
    { label: "Atendimento", to: "/atendimento", icon: ClipboardList },
    { label: "Pátio", to: "/os/kanban", icon: Wrench },
    { label: "Balcão", to: "/vendas/balcao", icon: ShoppingCart },
    { label: "Clientes", to: "/clientes", icon: Users },
    AJUDA,
  ],
  mecanico: [
    { label: "Pátio", to: "/os/kanban", icon: Wrench },
    { label: "Lista de OS", to: "/os/lista", icon: ClipboardList },
    { label: "Comissões", to: "/comissoes", icon: Percent },
    AJUDA,
  ],
  financeiro: [
    { label: "Painel", to: "/dashboard", icon: LayoutDashboard },
    { label: "Caixa", to: "/financeiro/caixa", icon: Wallet },
    { label: "A receber", to: "/financeiro/contas-receber", icon: ClipboardList },
    { label: "Relatórios", to: "/relatorios/financeiro", icon: BarChart3 },
    AJUDA,
  ],
};
