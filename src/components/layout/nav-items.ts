export interface NavItem {
  label: string;
  to: string;
  icon: string;
  children?: { label: string; to: string }[];
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Painel", to: "/dashboard", icon: "🏠" },
  { label: "Atendimento", to: "/atendimento", icon: "📋" },
  {
    label: "OS",
    to: "/os/kanban",
    icon: "🔧",
    children: [
      { label: "Entrada rápida", to: "/os/entrada" },
      { label: "Pátio", to: "/os/kanban" },
      { label: "Lista", to: "/os/lista" },
      { label: "Nova OS", to: "/os/nova" },
    ],
  },
  { label: "Orçamentos", to: "/orcamentos", icon: "📄" },
  { label: "Clientes", to: "/clientes", icon: "👥" },
  { label: "Veículos", to: "/veiculos", icon: "🚗" },
  {
    label: "Catálogo",
    to: "/catalogo/servicos",
    icon: "📦",
    children: [
      { label: "Serviços", to: "/catalogo/servicos" },
      { label: "Peças", to: "/catalogo/pecas" },
    ],
  },
  {
    label: "Estoque",
    to: "/estoque/inventario",
    icon: "🏷️",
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
    icon: "💰",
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
    icon: "💬",
    children: [
      { label: "Conversas (WhatsApp)", to: "/crm/conversas" },
      { label: "Origem dos contatos", to: "/crm/origens" },
      { label: "Manual (uso e conexão)", to: "/crm/manual" },
    ],
  },
  {
    label: "Marketing",
    to: "/marketing",
    icon: "⭐",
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
    icon: "📊",
    children: [
      { label: "OS", to: "/relatorios/os" },
      { label: "Análise de OS", to: "/relatorios/analise" },
      { label: "Oportunidades de retorno", to: "/relatorios/oportunidades" },
      { label: "Financeiro", to: "/relatorios/financeiro" },
      { label: "Produtividade", to: "/relatorios/produtividade" },
      { label: "Comissões", to: "/comissoes" },
      { label: "Comissões: como funciona", to: "/comissoes/manual" },
      { label: "Estoque (grupo/área/marca)", to: "/relatorios/estoque" },
    ],
  },
  {
    label: "Configurações",
    to: "/configuracoes/oficina",
    icon: "⚙️",
    children: [
      { label: "Oficina", to: "/configuracoes/oficina" },
      { label: "Custos", to: "/configuracoes/custos" },
      { label: "Equipe", to: "/configuracoes/equipe" },
      { label: "Comissões e equipe", to: "/configuracoes/comissoes" },
      { label: "Precificação", to: "/configuracoes/precificacao" },
      { label: "Status e pátio", to: "/configuracoes/status" },
      { label: "Impressão (OS e orçamento)", to: "/configuracoes/impressao" },
      { label: "Checklist de entrada", to: "/configuracoes/checklist" },
      { label: "Marketing", to: "/configuracoes/marketing" },
      { label: "WhatsApp", to: "/configuracoes/whatsapp" },
      { label: "Painel (por perfil)", to: "/configuracoes/painel" },
      { label: "Plataforma (oficinas)", to: "/plataforma" },
      { label: "Fiscal (NF-e e certificado)", to: "/configuracoes/fiscal" },
    ],
  },
];

export const BOTTOM_NAV = [
  { label: "OS", to: "/os/kanban", icon: "🔧" },
  { label: "Clientes", to: "/clientes", icon: "👥" },
  { label: "Financeiro", to: "/financeiro/caixa", icon: "💰" },
  { label: "Config", to: "/configuracoes/oficina", icon: "⚙️" },
];
