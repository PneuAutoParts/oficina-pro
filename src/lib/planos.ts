// SITE-003 — planos e preços do OficinaCalc Pro (PROPOSTA v1, 25/12/2026 — o dono valida no site).
// Fonte única: o site lê daqui. Os "modulos" usam os mesmos grupos do menu do sistema, para no futuro
// liberar/bloquear telas por plano (PLANO-GATE, ainda não ligado: hoje toda oficina vê tudo).
//
// Lógica dos degraus (pedido do dono): quem quer só orçamento e OS paga o básico; nota fiscal é um plano
// acima; consulta automática de placa fica nos planos mais completos.
// Preços: referência de mercado de sistemas para oficina no Brasil (R$ 100 a R$ 500/mês) — ajustar à vontade.

export type PlanoId = "oficina" | "gestao" | "fiscal" | "completo";

export interface Plano {
  id: PlanoId;
  nome: string;
  resumo: string;
  mensal: number;        // R$/mês no plano mensal
  usuarios: string;      // texto curto
  destaque?: boolean;
  selo?: string;
  inclui: string[];      // o que este plano acrescenta (cartão)
  modulos: string[];     // grupos do menu liberados (para o PLANO-GATE futuro)
}

/** desconto do plano anual (pagamento à vista ou 12x): 2 meses grátis */
export const DESCONTO_ANUAL = 2 / 12;

export const PLANOS: Plano[] = [
  {
    id: "oficina", nome: "Oficina", resumo: "Orçamento e ordem de serviço, do balcão à entrega.",
    mensal: 149, usuarios: "até 3 usuários",
    inclui: [
      "Entrada rápida pela placa (veículos já cadastrados)",
      "Ordem de serviço e orçamento aprovado por item",
      "Pátio com status da sua oficina",
      "Checklist de entrada com fotos e assinatura",
      "Clientes, veículos e histórico",
      "Catálogo de serviços e custo da hora técnica",
      "OS e orçamento com o seu logo, impressos ou em PDF",
    ],
    modulos: ["painel", "atendimento", "os", "orcamentos", "clientes", "veiculos", "catalogo.servicos", "configuracoes"],
  },
  {
    id: "gestao", nome: "Gestão", resumo: "A oficina inteira: peças, estoque e dinheiro.",
    mensal: 249, usuarios: "até 8 usuários", destaque: true, selo: "Mais escolhido",
    inclui: [
      "Tudo do plano Oficina",
      "Peças com baixa no estoque, inventário e sugestão de compra",
      "Entrada de notas de fornecedor pelo XML",
      "Etiquetas de prateleira e de peça",
      "Contas a receber e a pagar, caixa do dia e fechamento",
      "Conciliação bancária e DRE",
      "Comissões e painel por perfil",
      "Relatórios de OS, produtividade e estoque",
    ],
    modulos: ["catalogo.pecas", "estoque", "financeiro", "comissoes", "relatorios"],
  },
  {
    id: "fiscal", nome: "Fiscal", resumo: "Gestão completa + notas fiscais saindo da OS.",
    mensal: 349, usuarios: "até 10 usuários", selo: "Emite nota",
    inclui: [
      "Tudo do plano Gestão",
      "NFS-e da mão de obra e NF-e das peças geradas da OS",
      "Conferência automática antes de emitir (cliente, NCM, impostos)",
      "Certificado digital guardado em cofre criptografado",
      "Até 100 notas por mês incluídas",
    ],
    modulos: ["financeiro.notas-fiscais", "configuracoes.fiscal", "configuracoes.integracoes"],
  },
  {
    id: "completo", nome: "Completo", resumo: "Tudo liberado, com consulta de placa e WhatsApp.",
    mensal: 479, usuarios: "usuários ilimitados", selo: "Tudo incluso",
    inclui: [
      "Tudo do plano Fiscal",
      "Consulta automática da placa: marca, modelo e ano ao digitar",
      "Consulta de CNPJ: razão social e endereço da empresa cliente",
      "WhatsApp no sistema e origem de cada cliente",
      "Cliente que volta: lembretes por tempo e quilometragem",
      "Pesquisa de satisfação e convite para o Google",
      "Até 300 notas e 300 consultas de placa por mês",
      "Suporte prioritário",
    ],
    modulos: ["crm", "marketing", "integracoes.placa", "integracoes.cpf"],
  },
];

/** linhas da tabela de comparação: [grupo, item, plano mínimo que inclui, observação] */
export const COMPARACAO: Array<[string, string, PlanoId, string?]> = [
  ["Atendimento e OS", "Entrada rápida pela placa", "oficina"],
  ["Atendimento e OS", "Ordem de serviço e orçamento por item", "oficina"],
  ["Atendimento e OS", "Pátio e checklist de entrada", "oficina"],
  ["Atendimento e OS", "Documentos com o seu logo", "oficina"],
  ["Atendimento e OS", "Custo da hora técnica e catálogo de serviços", "oficina"],
  ["Peças e estoque", "Peças com baixa no estoque", "gestao"],
  ["Peças e estoque", "Inventário, ruptura e sugestão de compra", "gestao"],
  ["Peças e estoque", "Entrada pelo XML do fornecedor", "gestao"],
  ["Peças e estoque", "Etiquetas", "gestao"],
  ["Financeiro", "Contas a receber e a pagar", "gestao"],
  ["Financeiro", "Caixa do dia e fechamento", "gestao"],
  ["Financeiro", "Conciliação bancária e DRE", "gestao"],
  ["Equipe", "Comissões e painel por perfil", "gestao"],
  ["Notas fiscais", "NFS-e e NF-e geradas da OS", "fiscal", "transmissão em implantação"],
  ["Consultas automáticas", "Placa (marca, modelo, ano)", "completo"],
  ["Consultas automáticas", "CNPJ (razão social e endereço)", "completo"],
  ["Consultas automáticas", "CEP preenche o endereço", "oficina"],
  ["Clientes e WhatsApp", "WhatsApp no sistema", "completo"],
  ["Clientes e WhatsApp", "Lembretes de retorno e pesquisa de satisfação", "completo"],
];

export const ORDEM: PlanoId[] = ["oficina", "gestao", "fiscal", "completo"];
export const incluiNoPlano = (minimo: PlanoId, plano: PlanoId) => ORDEM.indexOf(plano) >= ORDEM.indexOf(minimo);

export const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 0 });
/** preço por mês no anual, arredondado para baixo */
export const mensalNoAnual = (p: Plano) => Math.floor(p.mensal * (1 - DESCONTO_ANUAL));

// ── PLANO-GATE-001: telas por plano ─────────────────────────────────────────────────────────────────
// Prefixo de rota → plano mínimo. O mais específico vale (ordem: do mais longo ao mais curto).
// O que não está aqui é do plano Oficina (todas as oficinas). O banco também bloqueia a gravação dos
// módulos pagos (gatilho plano_exige, migration 084); aqui decide o menu, o cadeado e a tela de aviso.
const ROTA_PLANO: Array<[string, PlanoId]> = [
  ["/financeiro/notas-fiscais", "fiscal"],
  ["/configuracoes/fiscal", "fiscal"],
  ["/catalogo/pecas", "gestao"],
  ["/estoque", "gestao"],
  ["/vendas", "gestao"], // PDV-001: venda balcão mexe no estoque
  ["/financeiro", "gestao"],
  ["/comissoes", "gestao"],
  ["/configuracoes/comissoes", "gestao"],
  ["/configuracoes/painel", "gestao"],
  ["/relatorios", "gestao"],
  ["/crm", "completo"],
  ["/marketing", "completo"],
  ["/configuracoes/whatsapp", "completo"],
  ["/configuracoes/marketing", "completo"],
];

export const nivelPlano = (p: PlanoId) => ORDEM.indexOf(p) + 1;
export const nomePlano = (p: PlanoId) => PLANOS.find((x) => x.id === p)?.nome ?? p;

/** plano mínimo para abrir a rota (null = todas as oficinas) */
export function planoMinimoDaRota(pathname: string): PlanoId | null {
  const regra = [...ROTA_PLANO].sort((a, b) => b[0].length - a[0].length)
    .find(([prefixo]) => pathname === prefixo || pathname.startsWith(`${prefixo}/`));
  return regra ? regra[1] : null;
}

/** o plano atual libera a rota? (sem plano carregado ainda = libera, para não piscar cadeado) */
export function planoLiberaRota(pathname: string, plano: PlanoId | null | undefined): boolean {
  const minimo = planoMinimoDaRota(pathname);
  return !minimo || !plano || incluiNoPlano(minimo, plano);
}
