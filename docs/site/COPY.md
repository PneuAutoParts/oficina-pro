# UX Copy: site de apresentação do OficinaCalc Pro

Páginas: **`/site`** (landing page) e **`/site/app`** (apresentação do app). Ficam no mesmo repositório e na mesma Vercel do sistema,
como subpasta. Texto feito a partir de uma varredura das ~70 telas do sistema (25/12/2026). Revisar com o tempo: esta é a v1.

**Público:** dono ou gerente de oficina mecânica (carros, vans, utilitários e caminhões). Chega pelo celular, com pouco tempo, cansado de planilha,
caderno e sistema que não conversa com o WhatsApp. Quer saber: "serve para a minha oficina?", "é difícil?", "quanto tempo para começar?".

**Voz:** de oficina para oficina. Direta, concreta, sem jargão de TI. Fala do trabalho do dia (carro chegou, cliente aprovou, fechou o caixa),
não de "soluções" nem de "plataforma". Nada de números que não dá para provar ("economize 30%").

**Regra de honestidade:** só a transmissão das notas fiscais (depende do provedor) aparece como "em implantação".
Consulta de placa e de CPF/CNPJ entram como funcionalidade do plano Completo: as APIs já estão disponíveis e são ligadas
conforme o plano do cliente (decisão do dono, 25/12/2026). Não há mais seção "Em breve".

---

## Landing page (`/site`)

### Recommended Copy

**Título da aba (SEO)**: OficinaCalc Pro — sistema de gestão para oficinas mecânicas
**Descrição (SEO)**: OS pela placa, orçamento aprovado por item, estoque, financeiro, WhatsApp e notas fiscais. O sistema da oficina de carros, vans, utilitários e caminhões, no computador e no celular.

**Hero — título**: A oficina inteira num sistema só.
**Hero — subtítulo**: Da placa na entrada até o dinheiro no caixa: ordem de serviço, orçamento, estoque, financeiro e WhatsApp, com o custo real da sua hora técnica.
**Hero — selo**: Para oficinas de carros, vans, utilitários e caminhões
**CTA principal**: Agendar demonstração
**CTA secundário**: Ver o que o sistema faz
**Link no topo**: Entrar no sistema

**Faixa "do jeito que a oficina trabalha" (4 passos)**
1. **Chegou o carro** — Digite a placa e a OS abre em segundos.
2. **Cliente aprova** — Orçamento enviado pelo WhatsApp; ele aprova item por item.
3. **Mão na massa** — Pátio com o status de cada carro e quem está em cada serviço.
4. **Entrega e recebe** — Fatura em parcelas, baixa no caixa e nota fiscal da OS.

**Funcionalidades — título da seção**: Tudo o que a oficina usa no dia a dia
**Subtítulo**: Cada pessoa vê só o que precisa. O dono vê o lucro; o atendente vê o pátio; o mecânico vê os serviços dele.

Grupos e cartões (título — texto):

*Atendimento e OS*
- **Entrada rápida pela placa** — Digite a placa: o sistema acha o veículo e o cliente e abre a OS. Carro novo? Cadastre ali mesmo, sem sair da tela.
- **Ordem de serviço completa** — Serviços, peças com baixa no estoque, mecânico responsável, previsão de entrega e todo o histórico do veículo.
- **Orçamento aprovado por item** — O cliente aprova o que quer fazer agora. O que ele recusou vira lembrete para depois.
- **Pátio com status** — Arraste o carro de coluna em coluna. Os status e as cores são os da sua oficina.
- **Checklist de entrada** — Luzes do painel, avarias no desenho do carro, fotos e a assinatura do cliente. Menos discussão na entrega.
- **Documento com a sua marca** — OS e orçamento impressos ou enviados em PDF pelo WhatsApp, com o seu logo.

*Preço e serviços*
- **Custo real da hora técnica** — Some aluguel, salários e contas, informe as horas produtivas e veja quanto custa e por quanto vender a hora.
- **Catálogo de serviços** — Tempo padrão e preço por serviço, com ajuste automático por tipo de veículo: carro, picape, van, caminhão e moto.

*Peças e estoque*
- **Busca de peça que funciona** — Por código, referência do fabricante, código de barras ou descrição.
- **Estoque sob controle** — Histórico de cada movimento, inventário, peças em falta e paradas.
- **Sugestão de compra** — O que comprar e quando, considerando o prazo de entrega de cada marca.
- **Entrada pelo XML da nota** — Envie o XML do fornecedor: o sistema confere a nota, dá entrada no estoque e lança as contas a pagar. Ele aprende o código de cada fornecedor.
- **Etiquetas** — Etiquetas de prateleira e de peça, nos modelos Pimaco, com o seu logo.

*Financeiro*
- **Contas a receber e a pagar** — Faturamento da OS em parcelas, com a forma de pagamento de cada uma.
- **Caixa do dia** — Entradas, saídas e fechamento com conferência do dinheiro na gaveta.
- **Conciliação bancária** — Importe o extrato (OFX ou CSV) e confira com o que foi lançado.
- **DRE e previsão de caixa** — Lucro e margem do mês e o que entra e sai nas próximas semanas.

*Equipe*
- **Comissão opcional** — Por mão de obra, peças ou consultor, com rateio entre quem fez o serviço.
- **Painel por perfil** — Cada perfil vê os números que importam para ele. Valores financeiros só para quem pode.

*Clientes e WhatsApp*
- **WhatsApp no sistema** — Conversas da oficina no sistema e de onde vem cada cliente novo.
- **Cliente que volta** — Lembretes de revisão por tempo ou por quilometragem, orçamento recusado e cliente sumido.
- **Pesquisa de satisfação** — Nota do cliente depois do serviço e convite para avaliar no Google.

*Notas fiscais*
- **Notas da OS** — NFS-e da mão de obra e NF-e das peças geradas da OS, conferidas antes de emitir. *(transmissão em implantação)*

*Consultas automáticas* (selo "plano Completo")
- **Consulta de placa** — Digite a placa e o veículo vem preenchido: marca, modelo e ano. É só confirmar e abrir a OS.
- **Consulta de CPF/CNPJ** — Digite o documento e o cadastro do cliente se completa com nome e endereço.

**Cartão "Cadastro que se preenche sozinho"** (no lugar do antigo "Em breve"): Digite a placa e o sistema traz marca, modelo e ano. Digite o CPF ou CNPJ e ele preenche nome e endereço do cliente. Menos digitação no balcão, menos erro no cadastro.

**Confiança / segurança**: Seus dados são só seus. Cada oficina tem os dados separados, cada pessoa entra com o próprio usuário e permissões, e certificado digital e chaves ficam num cofre criptografado.

**FAQ**
- *Precisa instalar alguma coisa?* — Não. Funciona no navegador do computador, do tablet e do celular.
- *Consigo trazer os dados do sistema que uso hoje?* — Sim. Ajudamos a importar clientes, veículos, peças e o histórico de OS.
- *Emite nota fiscal?* — As notas já saem prontas e conferidas da OS. A transmissão para a prefeitura e a SEFAZ está em implantação.
- *Funciona com o meu WhatsApp?* — Sim, com o número da oficina.
- *Quantas pessoas podem usar?* — A equipe toda, cada um com o seu perfil: dono, gerente, atendente, mecânico e financeiro.

**Contato — título**: Quer ver o sistema funcionando com a sua oficina?
**Contato — texto**: Deixe seu contato e marcamos uma demonstração.
**Botão do formulário**: Quero uma demonstração
**Sucesso**: Recebemos seu contato. Em breve falamos com você.
**Erro**: Não foi possível enviar agora. Confira os dados e tente de novo.

### Alternatives

| Option | Copy | Tone | Best For |
|--------|------|------|----------|
| A | A oficina inteira num sistema só. | Direto, abrangente | Hero padrão (recomendado) |
| B | Chegou o carro? Digite a placa. O resto o sistema resolve. | Prático, de balcão | Anúncio/redes, hero alternativo |
| C | Pare de controlar a oficina no caderno e na planilha. | Provocativo | Campanha para quem ainda não tem sistema |

| Option | CTA | Tone | Best For |
|--------|-----|------|----------|
| A | Agendar demonstração | Profissional | Venda consultiva (recomendado agora) |
| B | Quero conhecer | Leve | Público que ainda está pesquisando |
| C | Testar com a minha oficina | Direto | Quando houver período de teste |

---

## Página do app (`/site/app`)

**Título**: O OficinaCalc Pro no balcão, no pátio e no escritório
**Subtítulo**: O mesmo sistema no computador, no tablet e no celular, sem instalar nada. Cada pessoa da oficina entra com o seu usuário e vê a tela do seu trabalho.

**Por perfil**
- **Atendente** — Recebe o carro pela placa, monta o orçamento, acompanha o pátio e avisa o cliente pelo WhatsApp.
- **Mecânico** — Vê os serviços dele, o que está em andamento e as observações de cada OS.
- **Dono e gerente** — Faturamento, lucro, contas, produtividade da equipe e o que precisa de atenção hoje.
- **Financeiro** — Contas a receber e a pagar, caixa do dia, conciliação e notas.

**Comece em 3 passos**
1. **Dados da oficina** — Nome, contato e o custo da sua hora técnica.
2. **Sua equipe** — Crie o acesso de cada um, com o perfil certo.
3. **Primeira OS** — Digite a placa do primeiro carro do dia.

**CTA**: Agendar demonstração · Entrar no sistema

### Rationale

- **Fala a língua do balcão.** "Chegou o carro", "cliente aprova", "fechou o caixa" descrevem o dia real; o leitor se reconhece antes de ler a lista de recursos.
- **Benefício antes do recurso.** Cada cartão diz o que muda para a oficina ("menos discussão na entrega"), não só o nome da função.
- **Mesmos termos do sistema.** "Entrada rápida", "Pátio", "OS", "Orçamento", "Caixa do dia", "Painel" são os nomes dos menus, então quem testar encontra o que leu.
- **Honestidade gera confiança.** O que depende de contratação aparece como "em implantação" ou "em breve", em vez de uma promessa.
- **Um CTA por intenção.** "Agendar demonstração" para quem quer comprar e "Entrar no sistema" para quem já é cliente.

### Localization Notes

- Português do Brasil, segunda pessoa ("sua oficina"), sem gírias regionais.
- Termos fiscais (NFS-e, NF-e, SEFAZ, XML, OFX) ficam como estão: o público conhece.
- Não usar "linha leve" / "diesel leve" (decisão do dono, 25/12/2026: o cliente final não entende). Usar os 5 tipos: Carro · Picape e utilitário · Van e furgão · Caminhão e ônibus · Moto.
- Evitar estrangeirismos ("dashboard", "kanban"): usar "painel" e "pátio", como no sistema.


---

## Planos e preços (`/site/planos` + seção resumida na landing) — SITE-003

Proposta v1 para o dono validar. Dados e preços num arquivo só: `src/lib/planos.ts` (o site lê de lá).
Lógica pedida pelo dono: quem quer só orçamento e OS paga o básico; nota fiscal é um plano acima; consulta de placa
fica no plano mais completo.

| Plano | Mensal | Anual (por mês) | Usuários | O que acrescenta |
|---|---|---|---|---|
| **Oficina** | R$ 149 | R$ 124 | até 3 | Entrada pela placa, OS, orçamento por item, pátio, checklist, clientes/veículos, catálogo de serviços, hora técnica, documentos com logo |
| **Gestão** (mais escolhido) | R$ 249 | R$ 207 | até 8 | Peças e estoque, XML do fornecedor, etiquetas, financeiro (contas, caixa, conciliação, DRE), comissões, painel por perfil, relatórios |
| **Fiscal** | R$ 349 | R$ 290 | até 10 | NFS-e e NF-e geradas da OS, conferência antes de emitir, certificado em cofre, 100 notas/mês |
| **Completo** | R$ 479 | R$ 399 | ilimitados | Consulta de placa e de CPF/CNPJ, WhatsApp, lembretes de retorno, pesquisa de satisfação, 300 notas e 300 consultas/mês, suporte prioritário |

- **Anual:** 2 meses grátis (paga 10, usa 12). **Mensal:** sem fidelidade.
- **Implantação:** sem taxa; importação de dados grátis no anual, à parte no mensal.
- **Excedente** de notas/consultas: cobrado por unidade no mês seguinte, com aviso antes do limite (valor por unidade a definir).
- **Por que esses preços:** sistemas de gestão para oficina no Brasil costumam ficar entre R$ 100 e R$ 500/mês. O básico
  em R$ 149 fica acessível para oficina pequena. O Gestão é o plano-âncora ("mais escolhido"), porque estoque e
  financeiro são onde a oficina mais perde dinheiro. O Fiscal soma o custo do provedor de notas (~R$ 50–100/mês por
  CNPJ). O Completo cobre o custo das consultas de placa/CPF, pagas por uso.

**Copy da página**
- Título: **Pague pelo que a sua oficina usa**
- Subtítulo: Comece com orçamento e OS e suba de plano quando precisar de estoque, financeiro, nota fiscal ou consulta de placa. Sem fidelidade no mensal.
- Botão de cada cartão: **Quero o [plano]** → leva ao formulário já com o plano ("Quero o plano Fiscal"); o contato chega na Plataforma com a origem `site-plano:fiscal`.
- Contato: "Vamos começar com o plano [X]?" / sem plano: "Ficou em dúvida entre dois planos?"
- Dúvidas: trocar de plano, fidelidade, implantação, excedente, nota fiscal, certificado digital.

| Opção | Título da página de planos | Tom | Melhor para |
|---|---|---|---|
| A | Pague pelo que a sua oficina usa | Direto, justo | Padrão (recomendado) |
| B | Um plano para cada tamanho de oficina | Neutro | Se os planos passarem a ser por porte |
| C | Comece pequeno, cresça com o sistema | Aspiracional | Campanhas para oficina pequena |

**Próximo passo técnico (PLANO-GATE):** cada plano já lista os grupos do menu (`modulos`) que libera. Falta gravar o
plano de cada oficina e esconder/bloquear as telas fora do plano. Hoje toda oficina vê tudo.

## /site/precificacao — Preço certo pelo custo (PRECO-001)
Diferencial do OficinaCalc: o "Calc". Título "Pare de chutar o preço do serviço."; fórmula
"preço sugerido = tempo do serviço × valor da sua hora × complexidade × tipo de veículo";
catálogo com preço cobrado × sugerido (abaixo / igual / acima); identificação do tipo pela placa ou modelo;
as duas escolhas de preço fixo (igual para todos / do carro + ajuste). Exemplos de valores são ilustrativos.
Destaque também na home (seção "O diferencial do OficinaCalc") e no menu ("Preço certo").
