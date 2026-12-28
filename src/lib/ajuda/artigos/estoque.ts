import type { ArtigoAjuda } from "../tipos";

export const ARTIGOS_ESTOQUE: ArtigoAjuda[] = [
  {
    id: "catalogo-servicos", titulo: "Catálogo de serviços, preço e tempo sugeridos", modulo: "Catálogo e estoque", rotas: ["/catalogo/servicos"],
    ondeFica: "Menu › Catálogo e estoque › Serviços",
    resumo: "Serviços da oficina com tempo padrão, complexidade e o valor cobrado. O sistema mostra o preço sugerido pelo custo da sua oficina e o tempo sugerido (pelo preço ou pelo que foi medido nas OS).",
    tarefas: [
      { titulo: "Cadastrar ou editar um serviço", passos: ["Clique em novo serviço ou no lápis do serviço.", "Preencha nome, categoria, tempo padrão (h), complexidade e o valor de venda (o que é cobrado)."] },
      { titulo: "Aplicar o preço sugerido", passos: ["Use o botão Aplicar o preço sugerido.", "Confira a lista e confirme; dá para desfazer pelo histórico."] },
      { titulo: "Preencher os tempos que faltam", passos: ["Use Aplicar o tempo sugerido (N).", "Confirme: o desfazer fica disponível por 24 horas, na filial atual."] },
    ],
    perguntas: ["cadastrar serviço", "preço do serviço", "preço sugerido", "tempo padrão do serviço", "serviço sem tempo", "complexidade", "desfazer preço"],
    relacionados: ["precificacao", "hora-tecnica"],
  },
  {
    id: "pecas", titulo: "Peças e estoque", modulo: "Catálogo e estoque", rotas: ["/catalogo/pecas"],
    ondeFica: "Menu › Catálogo e estoque › Peças",
    resumo: "Cadastro de peças com código, marca, referência, aplicações, grupo, localização, saldo e preços. A busca acha por código (com ou sem pontuação), nome, marca, referência ou aplicação.",
    tarefas: [
      { titulo: "Procurar uma peça", passos: ["Digite parte do código, nome, marca ou do carro em que serve.", "Use as abas Ativas, Zeradas ou Todas.", "Exporte com CSV se precisar."] },
      { titulo: "Ajustar o estoque ou ver o histórico", passos: ["Na peça, abra Estoque: ajustar / histórico.", "Ajuste informando o motivo; o histórico (kardex) mostra cada entrada e saída."] },
    ],
    perguntas: ["procurar peça", "onde está a peça", "cadastrar peça", "ajustar estoque", "peça zerada", "histórico da peça", "kardex", "localização da peça", "código da peça", "onde acho a peça", "achar peça pelo nome"],
    palavras: "procurar buscar achar encontrar filtro oleo pastilha correia vela amortecedor referencia aplicacao",
    relacionados: ["inventario", "estoque-parado", "compras", "etiquetas"],
  },
  {
    id: "inventario", titulo: "Inventário (contagem do estoque)", modulo: "Catálogo e estoque",
    rotas: ["/estoque/inventario/", "/estoque/inventario/$id"],
    ondeFica: "Menu › Catálogo e estoque › Inventário",
    resumo: "Contagem física: o saldo do sistema é congelado ao criar; a equipe conta; o gestor aprova e só então os ajustes entram no estoque.",
    tarefas: [
      { titulo: "Fazer um inventário", passos: ["Crie o inventário escolhendo o que contar (categoria, localização ou peças).", "Marque Contagem cega se não quiser mostrar o saldo a quem conta.", "Lance as contagens; divergências aparecem destacadas.", "O gestor confere e clica em Aprovar e finalizar inventário."] },
    ],
    perguntas: ["contar estoque", "inventário", "balanço do estoque", "divergência de estoque", "contagem cega"],
    relacionados: ["pecas"],
  },
  {
    id: "etiquetas", titulo: "Etiquetas de peças (Pimaco)", modulo: "Catálogo e estoque", rotas: ["/estoque/etiquetas"],
    ondeFica: "Menu › Catálogo e estoque › Etiquetas",
    resumo: "Imprime etiquetas Pimaco com código, descrição e localização. Dá para colar uma lista de códigos, começar numa folha já usada e salvar modelos.",
    tarefas: [
      { titulo: "Imprimir etiquetas", passos: ["Escolha as peças (Buscar e filtrar ou Colar códigos).", "Escolha o modelo da etiqueta e a quantidade.", "Se a folha já foi usada, informe em que etiqueta começar.", "Clique em imprimir."] },
    ],
    perguntas: ["imprimir etiqueta", "etiqueta pimaco", "etiqueta de prateleira", "modelo de etiqueta", "folha de etiqueta usada"],
    relacionados: ["pecas", "identidade"],
  },
  {
    id: "estoque-parado", titulo: "Ruptura e estoque parado", modulo: "Catálogo e estoque", rotas: ["/estoque/inteligencia"],
    ondeFica: "Menu › Catálogo e estoque › Ruptura e parado",
    resumo: "Onde falta peça que vende (ruptura) e onde há dinheiro parado (peças sem venda há muito tempo), pelas datas de última venda e compra.",
    tarefas: [
      { titulo: "Ver o estoque parado", passos: ["Ajuste 'Parado: sem venda há mais de (dias)' e clique em Aplicar.", "Use as abas (estoque parado, nunca vendida, por grupo, por marca).", "Salvar como padrão grava as janelas para a oficina."] },
      { titulo: "Levar uma peça para a compra", passos: ["Na aba de ruptura, use o carrinho da peça: ela entra na sugestão de compra."] },
    ],
    perguntas: ["estoque parado", "peças sem venda", "dinheiro parado no estoque", "ruptura", "peça que falta", "capital parado", "marketplace"],
    relacionados: ["compras", "pecas", "relatorio-estoque"],
  },
  {
    id: "compras", titulo: "Sugestão de compra", modulo: "Catálogo e estoque", rotas: ["/estoque/compras"],
    ondeFica: "Menu › Catálogo e estoque › Sugestão de compra",
    resumo: "Lista do que comprar: peças com ruptura (vendem e estão zeradas) e peças abaixo do mínimo. Sem mínimo cadastrado, a quantidade fica em branco.",
    tarefas: [{ titulo: "Montar o pedido", passos: ["Revise a lista e ajuste as quantidades.", "Aprove os itens (um a um ou os selecionados)."] }],
    perguntas: ["o que comprar", "pedido de compra", "estoque mínimo", "repor estoque"],
    relacionados: ["estoque-parado", "entrada-notas"],
  },
  {
    id: "grupos-sem-area", titulo: "Grupos de peças sem área", modulo: "Catálogo e estoque", rotas: ["/estoque/grupos-sem-area"],
    ondeFica: "Aviso na tela de Peças, ou Engrenagem (Configurações) › Áreas dos grupos de peças",
    resumo: "Grupos de peças que ainda não têm área (motor, freio, suspensão...). Escolha a área de cada grupo; o nome do grupo não muda. As áreas organizam relatórios e filtros.",
    perguntas: ["área da peça", "grupo de peça", "organizar peças por área"],
    relacionados: ["relatorio-estoque"],
  },
];
