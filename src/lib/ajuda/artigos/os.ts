import type { ArtigoAjuda } from "../tipos";

export const ARTIGOS_OS: ArtigoAjuda[] = [
  {
    id: "painel", titulo: "Painel (tela inicial)", modulo: "Primeiros passos", rotas: ["/dashboard"],
    ondeFica: "Menu › Painel",
    resumo: "Resumo do dia da oficina: carros no pátio, OS atrasadas, faturamento e avisos. Cada perfil vê os blocos que a empresa escolheu.",
    tarefas: [
      { titulo: "Atualizar os números", passos: ["Clique no botão de atualizar no topo do Painel.", "Os blocos também atualizam sozinhos ao voltar para a tela."] },
      { titulo: "Escolher o que aparece no Painel", passos: ["Clique em Configurar (ou vá em Configurações › Painel).", "Ligue ou desligue os blocos de cada perfil e mude a ordem com as setas.", "Blocos com valores financeiros só podem ser ligados para gestão e financeiro."] },
    ],
    perguntas: ["o que aparece na tela inicial", "como mudar o painel", "onde vejo o faturamento do dia", "painel do mecânico", "meta de faturamento"],
    relacionados: ["config-painel"],
  },
  {
    id: "atendimento", titulo: "Painel de Atendimento (recepção)", modulo: "Primeiros passos", rotas: ["/atendimento"],
    ondeFica: "Menu › Atendimento",
    resumo: "Tela da recepção: atalhos para abrir OS pela placa, fazer orçamento e ver o pátio, com a lista do que está em andamento.",
    tarefas: [
      { titulo: "Atender um cliente que chegou", passos: ["Clique em Entrada pela placa.", "Digite a placa: se o veículo já existe, cliente e veículo vêm preenchidos.", "Escreva o que o cliente pediu e confirme: a OS é aberta e vai para o pátio."] },
      { titulo: "Fazer só um orçamento", passos: ["Clique em Novo orçamento.", "Escolha o cliente e o veículo (ou cadastre ali mesmo).", "Adicione serviços e peças e salve."] },
    ],
    perguntas: ["tela da recepção", "cliente chegou o que faço", "atalho para abrir os", "onde começo o atendimento"],
    relacionados: ["entrada-rapida", "orcamento-novo", "patio"],
  },
  {
    id: "entrada-rapida", titulo: "Entrada rápida pela placa", modulo: "OS e pátio", rotas: ["/os/entrada"],
    ondeFica: "Menu › OS › Entrada rápida",
    resumo: "O carro chegou: digite a placa e abra a OS em segundos. Serviços, peças e o resto você completa depois, na própria OS.",
    tarefas: [
      { titulo: "Abrir a OS pela placa", passos: ["Digite a placa do veículo.", "Se o veículo já está cadastrado, o cliente aparece; para outro dono, clique em Trocar.", "Se é novo, preencha marca, modelo e ano.", "Informe o KM de entrada, a previsão de entrega e o que o cliente relatou.", "Confirme: a OS aparece no pátio como Aberta."] },
    ],
    perguntas: ["abrir os rápido", "abrir os pela placa", "carro chegou", "cadastrar veículo na entrada", "como abro uma ordem de serviço", "km de entrada"],
    problemas: [{ problema: "A placa não encontrou o veículo.", solucao: "Confira se digitou certo (formato antigo ou Mercosul). Se for veículo novo, preencha marca e modelo ali mesmo: ele é cadastrado junto com a OS." }],
    relacionados: ["os-detalhe", "patio", "nova-os"],
  },
  {
    id: "nova-os", titulo: "Nova OS (completa)", modulo: "OS e pátio", rotas: ["/os/nova"],
    ondeFica: "Menu › OS › Nova OS",
    resumo: "Abre a OS já com tudo: cliente, veículo, entrada (KM, previsão, prioridade, relato), responsáveis e os serviços e peças.",
    tarefas: [
      { titulo: "Criar a OS completa", passos: ["Escolha o cliente e o veículo (dá para cadastrar ali sem sair da tela).", "Em Entrada do veículo, informe KM, previsão de entrega, prioridade e o que o cliente pediu.", "Em Responsáveis, escolha o consultor e os mecânicos (opcional).", "Em Serviços e peças, clique em Serviço ou Peça para adicionar.", "Use Desconto (R$) se houver e salve."] },
    ],
    perguntas: ["criar os completa", "nova ordem de serviço", "colocar mecânico na os", "prioridade da os", "observações internas"],
    relacionados: ["entrada-rapida", "os-detalhe", "comissoes"],
  },
  {
    id: "patio", titulo: "Pátio (carros por status)", modulo: "OS e pátio", rotas: ["/os/", "/os/kanban"],
    ondeFica: "Menu › OS › Pátio",
    resumo: "Mostra os carros na oficina em colunas por status. Arraste o cartão para mudar o status; clique para abrir a OS. Cada cartão mostra quanto tempo está naquele status.",
    tarefas: [
      { titulo: "Mudar o status de um carro", passos: ["Arraste o cartão para a coluna do novo status.", "No celular, abra o cartão e use Mover para."] },
      { titulo: "Criar ou renomear status", passos: ["Vá em Configurações › Status e pátio.", "Crie quantos status precisar; cada um fica dentro de uma fase fixa (aberta, em execução, concluída...)."] },
    ],
    perguntas: ["mudar status da os", "kanban", "carros na oficina", "quanto tempo o carro está parado", "aguardando peça", "aguardando aprovação"],
    problemas: [{ problema: "Não acho uma OS no pátio.", solucao: "OS faturadas e canceladas saem do pátio. Procure em OS › Lista (consulta de OS)." }],
    relacionados: ["config-status", "lista-os", "os-detalhe"],
  },
  {
    id: "lista-os", titulo: "Consulta de OS (lista e filtros)", modulo: "OS e pátio", rotas: ["/os/lista"],
    ondeFica: "Menu › OS › Lista",
    resumo: "Procura qualquer OS, inclusive as antigas: por número, placa, cliente, veículo ou data, e por serviço ou peça usada.",
    tarefas: [
      { titulo: "Achar uma OS", passos: ["Digite o número, a placa, o nome do cliente ou o veículo na busca.", "Use De e Até para o período.", "Clique em Ver para abrir."] },
      { titulo: "Filtrar por serviço ou peça executada", passos: ["Clique em Mais filtros.", "Escolha o produto/serviço executado, o tipo de item, o grupo ou a área da peça usada.", "Para começar de novo, clique em Limpar filtros."] },
    ],
    perguntas: ["procurar os antiga", "buscar os pela placa", "os de um cliente", "quais os usaram tal peça", "filtrar os por data", "histórico de os"],
    relacionados: ["os-detalhe", "patio"],
  },
  {
    id: "os-detalhe", titulo: "Dentro da OS: serviços, peças, equipe, faturar", modulo: "OS e pátio", rotas: ["/os/$id"],
    ondeFica: "Abra a OS pelo pátio ou pela lista",
    resumo: "A OS reúne tudo do atendimento: serviços (com cronômetro), peças (com baixa no estoque), equipe, checklist, orçamento para o cliente, pesquisa e histórico de alterações. O botão principal muda conforme a fase (iniciar, concluir, faturar).",
    tarefas: [
      { titulo: "Adicionar serviço", passos: ["Clique em adicionar serviço.", "Escolha do catálogo (opcional) ou escreva o nome.", "Confira tempo, quantidade e valor e salve."] },
      { titulo: "Adicionar peça", passos: ["Clique em adicionar peça.", "Busque no estoque pelo código ou nome: a peça do estoque tem baixa automática.", "Peça que não existe: cadastre na hora (aba de nova peça) ou lance como avulsa."] },
      { titulo: "Marcar quem fez o serviço (opcional)", passos: ["No quadro de responsáveis, escolha o mecânico de cada serviço.", "Mais de um mecânico: divida o rateio (a comissão segue essa divisão)."] },
      { titulo: "Concluir e faturar", passos: ["Use o botão principal no topo (no celular, os outros ficam em Mais).", "Ao faturar, escolha a forma de pagamento e as parcelas: o contas a receber é gerado."] },
      { titulo: "Corrigir um valor", passos: ["Edite o serviço ou a peça enquanto a OS não está faturada.", "Toda mudança fica registrada em Histórico de alterações (no fim da OS): quem mudou, quando e quanto."] },
    ],
    perguntas: ["adicionar serviço na os", "adicionar peça na os", "como faturar a os", "concluir os", "corrigir valor da os", "dar desconto na os", "cronômetro do serviço", "quanto tempo levou", "quem alterou a os", "quem mexeu na os", "histórico da os", "dividir serviço entre mecânicos", "campos da os", "onde fica cada campo da os"],
    palavras: "historico alteracoes alterou mudou mexeu campo campos auditoria",
    problemas: [
      { problema: "A peça não deu baixa no estoque.", solucao: "Só peças escolhidas do estoque dão baixa. Peça avulsa não mexe no estoque." },
      { problema: "Não consigo editar a OS.", solucao: "OS faturada ou cancelada não aceita mais itens. Se precisar corrigir, fale com a gestão." },
      { problema: "Mecânico não vê a OS.", solucao: "Depende da configuração da oficina (todas as OS ou só as dele). A tela mostra o motivo e quem executa." },
    ],
    relacionados: ["checklist", "orcamento-detalhe", "contas-receber", "comissoes", "pesquisas"],
    irPara: { rota: "/os/lista", rotulo: "Escolher a OS" },
  },
  {
    id: "checklist", titulo: "Checklist de entrada (vistoria)", modulo: "OS e pátio", rotas: ["/os/$id/checklist"],
    ondeFica: "Dentro da OS › Checklist de entrada",
    resumo: "Vistoria na chegada, pelo celular: combustível, KM, luzes do painel, avarias com fotos, objetos no veículo e a ciência do cliente.",
    tarefas: [
      { titulo: "Fazer a vistoria", passos: ["Na OS, abra Checklist de entrada.", "Marque combustível, KM e as luzes acesas no painel.", "Registre avarias e tire as fotos pedidas.", "O cliente lê o texto de ciência e confirma; depois imprima ou envie."] },
      { titulo: "Corrigir um checklist concluído", passos: ["Clique em Reabrir para editar.", "Ajuste e conclua de novo."] },
    ],
    perguntas: ["vistoria do carro", "tirar foto da avaria", "checklist na chegada", "assinatura do cliente", "imprimir checklist"],
    relacionados: ["config-checklist", "os-detalhe"],
    irPara: { rota: "/os/lista", rotulo: "Escolher a OS" },
  },
  {
    id: "venda-balcao", titulo: "Venda balcão (PDV)", modulo: "Vendas no balcão", rotas: ["/vendas/balcao"],
    ondeFica: "Menu › Vendas › Venda balcão (ou o atalho no Atendimento)",
    resumo: "Venda direta de peças e produtos, sem abrir OS de serviço. Ao finalizar, o estoque baixa, o pagamento entra no caixa ou no contas a receber, a venda aparece no histórico do cliente, no DRE e no relatório de vendas. Cliente é opcional (consumidor final).",
    tarefas: [
      { titulo: "Fazer uma venda", passos: ["Busque o produto pelo código, código de barras, nome ou aplicação e toque nele para pôr no carrinho.", "Ajuste a quantidade e, se precisar, o preço.", "Identifique o cliente (opcional) e escolha o vendedor.", "Informe o desconto, a forma de pagamento e as parcelas.", "Toque em Finalizar venda."] },
      { titulo: "Vender algo sem cadastro", passos: ["Toque em Item avulso.", "Escreva a descrição e o preço.", "O item avulso não baixa estoque."] },
      { titulo: "Imprimir o cupom e gerar a NFC-e", passos: ["Depois de finalizar, toque em Imprimir cupom (80 mm): é o comprovante não fiscal, para impressora térmica.", "Para a nota do consumidor, informe o CPF/CNPJ se o cliente quiser e toque em Gerar NFC-e.", "Toque em Transmitir NFC-e (precisa do provedor de notas configurado em Configurações › Fiscal).", "Com a nota autorizada, toque em Imprimir DANFE NFC-e: sai na bobina de 80 mm com a chave de acesso e o QR Code de consulta."] },
      { titulo: "Cancelar uma venda", passos: ["Logo depois de finalizar, toque em Cancelar esta venda; ou abra Relatório de vendas › Últimas vendas › Cancelar.", "Escreva o motivo e escolha se as peças voltam ao estoque.", "O que foi recebido sai do caixa como estorno e os títulos e a comissão são cancelados.", "Se a NFC-e já foi autorizada, cancele a nota antes em Notas fiscais."] },
      { titulo: "Calcular o troco", passos: ["Com pagamento em dinheiro em uma parcela, informe o Valor recebido.", "O troco aparece embaixo e no cupom."] },
    ],
    perguntas: ["vender peça no balcão", "pdv", "venda direta", "venda sem os", "cupom fiscal", "imprimir cupom", "nfc-e", "nota do consumidor", "cpf na nota", "troco", "consumidor final", "vender sem estoque", "cancelar venda", "devolução", "estornar venda", "danfe nfc-e", "qr code da nota"],
    problemas: [
      { problema: "Aparece \"Estoque insuficiente\" ao finalizar.", solucao: "O estoque registrado é menor que a quantidade. Ajuste a quantidade ou toque em \"Vender sem baixar o estoque\" no item, e depois confira o estoque no inventário." },
      { problema: "O cupom não abriu.", solucao: "O navegador bloqueou a janela. Permita pop-ups para o sistema e toque de novo em Imprimir cupom." },
      { problema: "Não aparece o botão Cancelar esta venda.", solucao: "Só a gestão cancela vendas. Peça ao gerente ou ao dono." },
      { problema: "A NFC-e ficou como rascunho.", solucao: "Falta algo no cadastro, como NCM da peça ou dados fiscais da empresa. A lista aparece logo abaixo; a gestão corrige em Notas fiscais." },
    ],
    relacionados: ["relatorio-vendas", "pecas", "caixa", "notas-fiscais"],
  },
];
