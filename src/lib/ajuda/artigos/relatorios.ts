import type { ArtigoAjuda } from "../tipos";

export const ARTIGOS_RELATORIOS: ArtigoAjuda[] = [
  {
    id: "relatorio-os", titulo: "Relatório de OS", modulo: "Relatórios", rotas: ["/relatorios/os"],
    ondeFica: "Menu › Relatórios › OS",
    resumo: "Volume, prazos e valores das ordens de serviço no período, com filtros por status e tipo de veículo.",
    perguntas: ["quantas os no mês", "relatório de os", "valor das os", "os atrasadas"],
    relacionados: ["analise-os"],
  },
  {
    id: "analise-os", titulo: "Análise de OS", modulo: "Relatórios", rotas: ["/relatorios/analise"],
    ondeFica: "Menu › Relatórios › Análise de OS",
    resumo: "Faturamento por mês (mão de obra e peças), ticket médio, serviços mais feitos, peças que mais faturaram e modelos mais atendidos. OS canceladas ficam de fora.",
    perguntas: ["ticket médio", "serviço mais feito", "peça que mais vende", "modelo mais atendido", "faturamento por mês"],
    relacionados: ["relatorio-os", "relatorio-financeiro"],
  },
  {
    id: "oportunidades", titulo: "Oportunidades de retorno", modulo: "Relatórios", rotas: ["/relatorios/oportunidades"],
    ondeFica: "Menu › Relatórios › Oportunidades de retorno",
    resumo: "Clientes para chamar de volta: serviço vencido (ex.: troca de óleo) e itens recusados em orçamentos.",
    perguntas: ["itens recusados", "serviço vencido", "oportunidade de venda", "quem chamar"],
    relacionados: ["retorno"],
  },
  {
    id: "relatorio-financeiro", titulo: "Relatório financeiro", modulo: "Relatórios", rotas: ["/relatorios/financeiro"],
    ondeFica: "Menu › Relatórios › Financeiro",
    resumo: "Faturamento, custos, despesas, resultado e fluxo de caixa previsto das próximas 12 semanas, mês a mês (mesma base do DRE). Exporte em CSV.",
    tarefas: [{ titulo: "Filtrar e exportar", passos: ["Escolha o período.", "Veja mês a mês, despesas por categoria e o fluxo previsto.", "Clique em CSV para levar para a planilha."] }],
    perguntas: ["fluxo de caixa", "despesas por categoria", "relatório financeiro", "exportar financeiro", "previsão de caixa"],
    relacionados: ["dre"],
  },
  {
    id: "produtividade", titulo: "Produtividade (por mecânico)", modulo: "Relatórios", rotas: ["/relatorios/produtividade"],
    ondeFica: "Menu › Relatórios › Produtividade",
    resumo: "Por mecânico: OS, serviços, mão de obra, horas previstas e reais e eficiência. Usa a equipe marcada em cada serviço da OS (com rateio) ou quem usou o cronômetro.",
    tarefas: [{ titulo: "Ver quem produziu mais", passos: ["Escolha o período.", "Veja o quadro Por mecânico.", "Eficiência = horas previstas ÷ horas reais (100% = no tempo); só conta onde houve tempo informado."] }],
    perguntas: ["produtividade do mecânico", "eficiência", "horas trabalhadas", "quem fez mais serviço", "desvio de tempo"],
    problemas: [{ problema: "Aparece tudo em 'Sem mecânico marcado'.", solucao: "Marque o mecânico de cada serviço no quadro de responsáveis da OS (opcional), ou use o cronômetro." }],
    relacionados: ["os-detalhe", "comissoes"],
  },
  {
    id: "relatorio-clientes", titulo: "Relatório de clientes", modulo: "Relatórios", rotas: ["/relatorios/clientes"],
    ondeFica: "Menu › Relatórios (atalho no relatório de OS)",
    resumo: "Frequência, ticket médio, ranking de clientes por faturamento e clientes inativos. Exporte em CSV.",
    perguntas: ["melhores clientes", "cliente inativo", "ranking de clientes"],
    relacionados: ["clientes", "clientes-novos"],
  },
  {
    id: "relatorio-veiculos", titulo: "Relatório de veículos", modulo: "Relatórios", rotas: ["/relatorios/veiculos"],
    ondeFica: "Menu › Relatórios",
    resumo: "Atendimentos e ticket médio por tipo de veículo (carro, picape, van, caminhão e ônibus, moto) e as marcas mais atendidas.",
    perguntas: ["ticket por tipo de veículo", "marcas atendidas", "van ou carro rende mais"],
    relacionados: ["veiculos"],
  },
  {
    id: "relatorio-estoque", titulo: "Estoque por grupo, área e marca", modulo: "Relatórios", rotas: ["/relatorios/estoque"],
    ondeFica: "Menu › Relatórios › Estoque",
    resumo: "Itens, saldo e valor a custo das peças ativas, por grupo, área ou marca, e os de maior valor. Estoque não informado é contado à parte.",
    perguntas: ["valor do estoque", "estoque por marca", "estoque por área"],
    relacionados: ["estoque-parado", "grupos-sem-area"],
  },
  {
    id: "comissoes", titulo: "Comissões", modulo: "Comissões", rotas: ["/comissoes/", "/comissoes/manual"],
    ondeFica: "Menu › Relatórios › Comissões (manual em Comissões: como funciona)",
    resumo: "Comissão de mecânicos (serviços), vendedores (peças) e consultor (OS), gerada quando a OS é faturada, com rateio quando mais de um mecânico faz o serviço. Cada empresa decide se usa e os percentuais.",
    tarefas: [
      { titulo: "Configurar", passos: ["Clique em Configurar (ou Configurações › Comissões).", "Cadastre a equipe e os percentuais da empresa (ou por pessoa)."] },
      { titulo: "Pagar as comissões do mês", passos: ["Escolha o mês com as setas.", "Confira por pessoa, marque como pagas e exporte em CSV se quiser."] },
    ],
    perguntas: ["comissão do mecânico", "pagar comissão", "rateio de comissão", "comissão do vendedor", "percentual de comissão", "dividir comissão"],
    relacionados: ["config-comissoes", "os-detalhe"],
  },
  {
    id: "relatorio-vendas", titulo: "Relatório de vendas (balcão)", modulo: "Relatórios", rotas: ["/relatorios/vendas"],
    ondeFica: "Menu › Vendas › Relatório de vendas (ou Relatórios › Vendas)",
    resumo: "Vendas do balcão no período: quantidade de vendas, faturamento, ticket médio, custo e margem, formas de pagamento, produtos mais vendidos, vendedores, clientes que mais compraram e as últimas vendas.",
    tarefas: [
      { titulo: "Ver os produtos mais vendidos", passos: ["Escolha o período (ou Hoje, 7 dias, Este mês, 90 dias).", "Veja a tabela Produtos mais vendidos.", "Marque \"Somar as peças vendidas nas OS\" para ver o total da oficina, balcão e OS juntos.", "Toque em CSV para exportar."] },
    ],
    perguntas: ["produto mais vendido", "relatório de vendas", "vendas do dia", "vendas por vendedor", "margem das vendas", "quanto vendi no balcão"],
    relacionados: ["venda-balcao", "relatorio-estoque", "dre"],
  },
];
