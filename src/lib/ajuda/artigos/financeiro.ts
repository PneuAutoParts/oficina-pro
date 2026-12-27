import type { ArtigoAjuda } from "../tipos";

export const ARTIGOS_FINANCEIRO: ArtigoAjuda[] = [
  {
    id: "contas-receber", titulo: "Contas a receber", modulo: "Financeiro", rotas: ["/financeiro/contas-receber"],
    ondeFica: "Menu › Financeiro › Contas a receber",
    resumo: "Títulos a receber: os da OS faturada (com as parcelas escolhidas) e os avulsos. Dar baixa registra o recebimento no caixa.",
    tarefas: [
      { titulo: "Dar baixa num recebimento", passos: ["Ache o título (filtre por período, cliente ou situação).", "Clique em dar baixa.", "Informe data, forma de pagamento e valor recebido e confirme."] },
      { titulo: "Lançar um título avulso", passos: ["Use o botão de novo título.", "Informe cliente, descrição, valor e vencimento."] },
    ],
    perguntas: ["receber pagamento", "dar baixa", "cliente pagou", "títulos vencidos", "parcelas da os", "quem está devendo"],
    problemas: [{ problema: "Não consigo lançar num dia.", solucao: "O dia pode estar com o caixa fechado. Veja em Fechamento de caixa e, se precisar, reabra informando o motivo." }],
    relacionados: ["os-detalhe", "caixa", "fechamento"],
  },
  {
    id: "contas-pagar", titulo: "Contas a pagar", modulo: "Financeiro", rotas: ["/financeiro/contas-pagar"],
    ondeFica: "Menu › Financeiro › Contas a pagar",
    resumo: "Despesas e compromissos: lançados à mão (com periodicidade para contas fixas) ou gerados pela entrada de notas. Dar baixa registra o pagamento.",
    tarefas: [
      { titulo: "Lançar uma despesa", passos: ["Clique no botão de nova conta.", "Preencha favorecido, categoria, descrição, valor e vencimento.", "Para conta que se repete (aluguel, internet), escolha a periodicidade."] },
      { titulo: "Pagar uma conta", passos: ["Clique em dar baixa na conta.", "Informe data do pagamento, forma e valor pago."] },
    ],
    perguntas: ["lançar despesa", "pagar conta", "conta fixa", "aluguel todo mês", "contas vencidas", "fornecedor"],
    relacionados: ["entrada-notas", "caixa", "dre"],
  },
  {
    id: "entrada-notas", titulo: "Entrada de notas (compras de autopeças)", modulo: "Financeiro", rotas: ["/financeiro/entrada-notas"],
    ondeFica: "Menu › Financeiro › Entrada de notas",
    resumo: "Notas e cupons de compra: importe o XML da NF-e ou lance à mão. Cada nota gera as contas a pagar e pode dar entrada das peças no estoque.",
    tarefas: [
      { titulo: "Importar pelo XML", passos: ["Clique em importar e escolha o arquivo XML da nota.", "Confira fornecedor, itens e vencimentos e confirme."] },
      { titulo: "Lançar à mão", passos: ["Clique em nova nota.", "Preencha fornecedor, número da NF/cupom, data e vencimento.", "Os itens são opcionais."] },
    ],
    perguntas: ["lançar nota de compra", "importar xml", "nota do fornecedor", "entrada de peças", "cupom de compra", "cancelar nota"],
    relacionados: ["contas-pagar", "pecas"],
  },
  {
    id: "caixa", titulo: "Caixa e banco (extrato)", modulo: "Financeiro", rotas: ["/financeiro/caixa"],
    ondeFica: "Menu › Financeiro › Caixa",
    resumo: "Extrato de entradas e saídas: recebimentos, pagamentos e lançamentos avulsos (sangria, suprimento, despesa pequena).",
    tarefas: [{ titulo: "Lançar uma movimentação", passos: ["Clique em nova movimentação.", "Informe descrição, valor, categoria, data e origem e salve."] }],
    perguntas: ["extrato do caixa", "lançar no caixa", "sangria", "movimentação do dia", "saldo do caixa"],
    relacionados: ["fechamento", "conciliacao"],
  },
  {
    id: "fechamento", titulo: "Fechamento de caixa", modulo: "Financeiro", rotas: ["/financeiro/fechamento"],
    ondeFica: "Menu › Financeiro › Fechamento de caixa",
    resumo: "Confira o dia, conte o dinheiro da gaveta e feche. Dia fechado não aceita lançamentos; para corrigir, reabra informando o motivo.",
    tarefas: [
      { titulo: "Fechar o dia", passos: ["Confira os totais do sistema.", "Informe o dinheiro contado na gaveta: a diferença aparece na hora.", "Escreva uma observação se houver diferença e feche."] },
      { titulo: "Reabrir um dia", passos: ["Em Últimos fechamentos, escolha o dia.", "Informe o motivo da reabertura."] },
    ],
    perguntas: ["fechar caixa", "contar gaveta", "diferença no caixa", "reabrir caixa", "dia fechado"],
    relacionados: ["caixa"],
  },
  {
    id: "conciliacao", titulo: "Conciliação bancária", modulo: "Financeiro", rotas: ["/financeiro/conciliacao"],
    ondeFica: "Menu › Financeiro › Conciliação bancária",
    resumo: "Importe o extrato do banco e confira com os lançamentos do sistema. O sistema sugere os pares; o que faltar pode ser lançado dali.",
    tarefas: [{ titulo: "Conciliar o extrato", passos: ["Importe o arquivo do extrato do banco (OFX ou CSV).", "Confira a prévia e confirme.", "Aceite as sugestões ou crie o lançamento que falta."] }],
    perguntas: ["conciliar banco", "importar extrato", "ofx", "conferir banco"],
    relacionados: ["caixa"],
  },
  {
    id: "dre", titulo: "DRE (resultado da oficina)", modulo: "Financeiro", rotas: ["/financeiro/dre"],
    ondeFica: "Menu › Financeiro › DRE",
    resumo: "Demonstração do resultado gerencial: faturamento, custos, despesas e lucro do período, por competência.",
    tarefas: [{ titulo: "Ver o resultado do mês", passos: ["Escolha o período no filtro.", "Leia de cima para baixo: receita, custos, margem, despesas e resultado.", "Para ver mês a mês e despesas por categoria, use Relatórios › Financeiro (mesma base)."] }],
    perguntas: ["lucro do mês", "dre", "resultado da oficina", "margem", "filtrar dre por mês", "deu lucro ou prejuízo"],
    palavras: "demonstrativo resultado exercicio lucro prejuizo margem",
    relacionados: ["relatorio-financeiro", "contas-pagar"],
  },
  {
    id: "notas-fiscais", titulo: "Notas fiscais da OS (NFS-e e NF-e)", modulo: "Notas fiscais", rotas: ["/financeiro/notas-fiscais"],
    ondeFica: "Menu › Financeiro › Notas fiscais",
    resumo: "Gere as notas da OS: nota de serviço (NFS-e) para a mão de obra e nota de peças (NF-e). A NFC-e das vendas balcão também fica aqui. Confira o que falta, veja o espelho e transmita. Precisa do plano Fiscal ou acima e do provedor configurado.",
    tarefas: [
      { titulo: "Emitir a nota de uma OS", passos: ["Em OS concluídas ou faturadas sem nota, escolha a OS.", "Confira as pendências apontadas (dados do cliente, NCM das peças...).", "Veja o espelho e transmita.", "Depois, baixe o PDF ou o XML."] },
      { titulo: "NFC-e da venda balcão", passos: ["A NFC-e é gerada na própria Venda balcão e aparece aqui com o selo NFC-e · balcão.", "Toque em Transmitir quando estiver pronta.", "Toque em DANFE NFC-e para imprimir na bobina de 80 mm (com a chave de acesso e o QR Code)."] },
    ],
    perguntas: ["emitir nota fiscal", "nota de serviço", "nfse", "nfe de peças", "espelho da nota", "baixar xml da nota", "cancelar nota fiscal"],
    problemas: [{ problema: "Não aparece o botão de transmitir.", solucao: "A emissão depende do plano Fiscal ou Completo e do provedor e certificado A1 cadastrados em Configurações › Fiscal." }],
    relacionados: ["config-fiscal"],
  },
];
