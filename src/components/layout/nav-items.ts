import { BarChart3, Car, ClipboardList, FileText, Home, MessageCircle, Package, Settings, ShoppingCart, Star, Tags, Users, Wallet, Wrench, type LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon; // A11Y-001: ícones de linha (antes emojis), iguais ao resto do app
  children?: { label: string; to: string }[];
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Painel", to: "/dashboard", icon: Home },
  { label: "Atendimento", to: "/atendimento", icon: ClipboardList },
  {
    label: "OS",
    to: "/os/kanban",
    icon: Wrench,
    children: [
      { label: "Entrada rápida", to: "/os/entrada" },
      { label: "Pátio", to: "/os/kanban" },
      { label: "Lista", to: "/os/lista" },
      { label: "Nova OS", to: "/os/nova" },
    ],
  },
  // PDV-001: venda direta no balcão (baixa estoque, caixa, relatório de vendas)
  {
    label: "Vendas",
    to: "/vendas/balcao",
    icon: ShoppingCart,
    children: [
      { label: "Venda balcão", to: "/vendas/balcao" },
      { label: "Relatório de vendas", to: "/relatorios/vendas" },
    ],
  },
  { label: "Orçamentos", to: "/orcamentos", icon: FileText },
  { label: "Clientes", to: "/clientes", icon: Users },
  { label: "Veículos", to: "/veiculos", icon: Car },
  {
    label: "Catálogo",
    to: "/catalogo/servicos",
    icon: Package,
    children: [
      { label: "Serviços", to: "/catalogo/servicos" },
      { label: "Peças", to: "/catalogo/pecas" },
    ],
  },
  {
    label: "Estoque",
    to: "/estoque/inventario",
    icon: Tags,
    children: [
      { label: "Peças", to: "/catalogo/pecas" },
      { label: "Inventário", to: "/estoque/inventario" },
      { label: "Etiquetas", to: "/estoque/etiquetas" },
      { label: "Ruptura e parado", to: "/estoque/inteligencia" },
      { label: "Sugestão de compra", to: "/estoque/compras" },
      { label: "Grupos sem área", to: "/estoque/grupos-sem-area" },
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
    label: "CRM",
    to: "/crm/conversas",
    icon: MessageCircle,
    children: [
      { label: "Conversas (WhatsApp)", to: "/crm/conversas" },
      { label: "Origem dos contatos", to: "/crm/origens" },
      { label: "Manual (uso e conexão)", to: "/crm/manual" },
    ],
  },
  {
    label: "Marketing",
    to: "/marketing",
    icon: Star,
    children: [
      { label: "Painel", to: "/marketing" },
      { label: "Clientes novos", to: "/marketing/clientes-novos" },
      { label: "Campanhas e retorno", to: "/marketing/retorno" },
      { label: "Serviços que voltam", to: "/marketing/servicos-que-voltam" },
      { label: "Pesquisas de satisfação", to: "/marketing/pesquisas" },
      { label: "Satisfação (NPS e CES)", to: "/marketing/satisfacao" },
      { label: "Como funciona", to: "/marketing/como-funciona" },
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
      { label: "Financeiro", to: "/relatorios/financeiro" },
      { label: "Produtividade", to: "/relatorios/produtividade" },
      { label: "Vendas (balcão)", to: "/relatorios/vendas" },
      { label: "Comissões", to: "/comissoes" },
      { label: "Comissões: como funciona", to: "/comissoes/manual" },
      { label: "Estoque (grupo/área/marca)", to: "/relatorios/estoque" },
    ],
  },
  {
    label: "Configurações",
    to: "/configuracoes",
    icon: Settings,
    // CFG-HUB-001: a Central reúne todas as configurações agrupadas; aqui ficam só os atalhos mais usados
    children: [
      { label: "Central de configurações", to: "/configuracoes" },
      { label: "Dados da oficina", to: "/configuracoes/oficina" },
      { label: "Logo e identidade", to: "/configuracoes/identidade" },
      { label: "Usuários e permissões", to: "/configuracoes/usuarios" },
      { label: "Status e pátio", to: "/configuracoes/status" },
      { label: "Impressão (OS e orçamento)", to: "/configuracoes/impressao" },
      { label: "Meu plano", to: "/configuracoes/assinatura" },
      { label: "Plataforma (oficinas)", to: "/plataforma" },
    ],
  },
];

export const BOTTOM_NAV = [
  { label: "OS", to: "/os/kanban", icon: Wrench },
  { label: "Clientes", to: "/clientes", icon: Users },
  { label: "Financeiro", to: "/financeiro/caixa", icon: Wallet },
  { label: "Config", to: "/configuracoes/oficina", icon: Settings },
];
