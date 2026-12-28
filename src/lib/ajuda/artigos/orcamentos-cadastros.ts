import type { ArtigoAjuda } from "../tipos";

export const ARTIGOS_ORC_CAD: ArtigoAjuda[] = [
  {
    id: "orcamentos-lista", titulo: "Lista de orçamentos", modulo: "Orçamentos", rotas: ["/orcamentos/"],
    ondeFica: "Menu › Oficina › Orçamentos",
    resumo: "Todos os orçamentos emitidos, aprovados e recusados, com filtros por status e período.",
    tarefas: [{ titulo: "Achar um orçamento", passos: ["Busque pelo número, cliente ou placa.", "Filtre pelo status (rascunho, enviado, aprovado, recusado).", "Clique no orçamento para abrir."] }],
    perguntas: ["ver orçamentos", "orçamentos recusados", "orçamentos aprovados", "procurar orçamento"],
    relacionados: ["orcamento-novo", "orcamento-detalhe"],
  },
  {
    id: "orcamento-novo", titulo: "Fazer um orçamento", modulo: "Orçamentos", rotas: ["/orcamentos/novo"],
    ondeFica: "Menu › Oficina › Orçamentos › Novo orçamento (ou, dentro da OS, Fazer orçamento do diagnóstico)",
    resumo: "Monte o orçamento com serviços e peças. Feito a partir da OS, ele já vem com cliente, veículo e o relato, e a OS fica Aguardando aprovação.",
    tarefas: [
      { titulo: "Orçamento avulso", passos: ["Clique em Novo orçamento.", "Escolha o cliente e o veículo (ou cadastre sem sair da tela).", "Adicione serviços e peças; os preços vêm do catálogo.", "Salve."] },
      { titulo: "Orçamento do diagnóstico (a partir da OS)", passos: ["Abra a OS.", "No quadro Orçamento para o cliente, clique em Fazer orçamento do diagnóstico.", "Adicione os itens e salve: a OS vai para Aguardando aprovação no pátio."] },
    ],
    perguntas: ["criar orçamento", "novo orçamento", "orçamento a partir da os", "orçamento do diagnóstico", "cadastrar cliente no orçamento"],
    relacionados: ["orcamento-detalhe", "os-detalhe"],
  },
  {
    id: "orcamento-detalhe", titulo: "Dentro do orçamento: enviar, aprovar e virar OS", modulo: "Orçamentos", rotas: ["/orcamentos/$id"],
    ondeFica: "Abra o orçamento pela lista",
    resumo: "Envie ao cliente (PDF ou link de aprovação), marque o que ele aprovou ou recusou item por item, e lance os aprovados na OS (ou converta em OS nova).",
    tarefas: [
      { titulo: "Mandar o link de aprovação ao cliente", passos: ["Clique em Link de aprovação.", "Copie o link ou clique em Enviar pelo WhatsApp (a mensagem vai pronta).", "O cliente aprova ou recusa cada item no celular, sem login.", "A resposta aparece em Resposta do cliente, com nome e recado."] },
      { titulo: "Enviar o orçamento em PDF ou imagem", passos: ["Use o botão de enviar documento: sai no formato da impressão.", "No celular abre o compartilhar; no computador o arquivo baixa e o WhatsApp abre."] },
      { titulo: "Marcar a resposta você mesmo", passos: ["Em cada item, use ✓ (aprovado) ou ✕ (recusado).", "Ou use Aprovar pendentes / Recusar pendentes."] },
      { titulo: "Lançar na OS", passos: ["Orçamento da OS: clique em Lançar aprovados na OS.", "Orçamento avulso: clique em Converter em OS (Só converter ou Converter e iniciar).", "Os recusados ficam de fora e viram oportunidade de retorno."] },
    ],
    perguntas: ["enviar orçamento pelo whatsapp", "link de aprovação", "cliente aprovar pelo celular", "aprovar item do orçamento", "converter orçamento em os", "lançar orçamento na os", "imprimir orçamento", "orçamento em pdf", "cliente recusou"],
    problemas: [
      { problema: "O link venceu.", solucao: "Clique de novo em Link de aprovação: um link novo é gerado com nova validade." },
      { problema: "O botão de lançar não aparece.", solucao: "Orçamento já lançado ou convertido não lança de novo. Se a oficina só lança aprovados, marque ao menos um item como aprovado." },
    ],
    relacionados: ["os-detalhe", "oportunidades"],
    irPara: { rota: "/orcamentos", rotulo: "Escolher o orçamento" },
  },
  {
    id: "clientes", titulo: "Clientes: cadastro, histórico e veículos", modulo: "Clientes e veículos",
    rotas: ["/clientes/", "/clientes/novo", "/clientes/$id", "/clientes/$id/editar"],
    ondeFica: "Menu › Clientes e veículos › Clientes",
    resumo: "Cadastro de pessoa física ou jurídica, com veículos e histórico de OS. O CPF/CNPJ é conferido pelos dígitos; o CEP preenche o endereço; o CNPJ pode buscar os dados da empresa.",
    tarefas: [
      { titulo: "Cadastrar um cliente", passos: ["Clique em Novo cliente.", "Escolha PF ou PJ.", "Preencha nome e telefone (obrigatórios); CPF/CNPJ se tiver.", "Digite o CEP para preencher o endereço e salve."] },
      { titulo: "Ver o histórico de um cliente", passos: ["Abra o cliente na lista.", "Use as abas Veículos e Histórico de OS."] },
      { titulo: "Inativar um cliente", passos: ["Na lista, use a opção de inativar do cliente.", "Ele some das buscas, mas o histórico fica guardado (nada é apagado)."] },
    ],
    perguntas: ["cadastrar cliente", "editar cliente", "cpf inválido", "buscar cliente", "histórico do cliente", "apagar cliente", "cliente pessoa jurídica", "buscar cnpj"],
    problemas: [{ problema: "Aparece 'Número inválido' no CPF/CNPJ.", solucao: "Os dígitos não conferem: confira com o documento. Cliente antigo com número errado pode ser salvo sem mexer no número." }],
    relacionados: ["veiculos", "relatorio-clientes"],
  },
  {
    id: "veiculos", titulo: "Veículos: cadastro e tipos", modulo: "Clientes e veículos",
    rotas: ["/veiculos/", "/veiculos/novo", "/veiculos/$id", "/veiculos/$id/editar"],
    ondeFica: "Menu › Clientes e veículos › Veículos",
    resumo: "Frota atendida, ligada ao cliente. Cada veículo tem um tipo (carro, picape, van, caminhão e ônibus, moto), que ajusta o preço dos serviços.",
    tarefas: [
      { titulo: "Cadastrar um veículo", passos: ["Clique em Novo veículo (ou cadastre na Entrada rápida).", "Digite a placa, marca, modelo e ano.", "Escolha o tipo do veículo e o dono (cliente)."] },
      { titulo: "Trocar o tipo do veículo", passos: ["Abra o veículo e clique em Editar.", "Escolha o tipo correto e salve: o preço sugerido passa a usar o ajuste desse tipo."] },
    ],
    perguntas: ["cadastrar carro", "tipo de veículo", "van caminhão preço diferente", "trocar dono do veículo", "buscar placa", "editar veículo"],
    relacionados: ["clientes", "precificacao", "relatorio-veiculos"],
  },
];
