# UX Copy: landing pages por especialidade (SITE-003)

As páginas são feitas para tráfego pago: cada anúncio leva para a página da dor que ele promete resolver.
- **Componente:** `src/components/site/LandingEspecialidade.tsx`.
- **Rotas:** `src/routes/site.<página>.tsx`.
- **Telas:** `public/site/telas/lp/`.

O formulário de cada página grava uma **origem** própria. Em Plataforma → Contatos do site dá para ver quantos contatos cada campanha trouxe.

| Página | Endereço | Origem no contato | Para qual anúncio |
|---|---|---|---|
| Marketing e WhatsApp | `/site/marketing` | `lp-marketing` | "cliente que não volta", "revisão vencida", "WhatsApp para oficina" |
| OS rápida e consultas | `/site/os-rapida` | `lp-os-rapida` | "ordem de serviço pelo celular", "sistema para oficina rápido" |
| Financeiro e DRE | `/site/financeiro` | `lp-financeiro` | "lucro da oficina", "controle financeiro oficina", "comissão mecânico" |
| Estoque parado | `/site/estoque` | `lp-estoque` | "estoque de autopeças parado", "controle de estoque oficina" |
| Diesel, vans e frotas | `/site/diesel-frotas` | `lp-diesel-frotas` | "sistema oficina diesel", "oficina de vans", "manutenção de frota" |
| Venda balcão e NFC-e | `/site/balcao` | `lp-balcao` | "pdv para oficina", "venda de peças no balcão", "nfc-e para autopeças", "cupom fiscal oficina" |
| Preço certo (já existia) | `/site/precificacao` | `precificacao` | "quanto cobrar hora técnica", "preço de serviço oficina" |

## De qual anúncio veio cada contato (SITE-004)
Use links com UTM nos anúncios. Exemplo:

`/site/marketing?utm_source=google&utm_medium=cpc&utm_campaign=revisao-vencida&utm_content=titulo-443`

- **O que o site guarda:** ao chegar, guarda na sessão do navegador `utm_source`, `utm_medium`, `utm_campaign`, `utm_term` e `utm_content`. Também guarda a plataforma do clique (gclid ou gbraid = Google Ads, fbclid = Meta, msclkid = Microsoft, ttclid = TikTok), a página de chegada e o site de onde a pessoa veio.
- **Vale o primeiro anúncio da visita:** se a pessoa navega para outra página antes de preencher, a origem continua a mesma.
- **O que não guarda:** o código do clique em si, só de qual plataforma ele veio.
- **Onde ver:** em Plataforma › Contatos do site, com o resumo "por página, fonte e campanha" e a coluna Origem. Passe o mouse para ver o meio, a palavra-chave e o anúncio.
- **Google Ads:** com a marcação automática ligada, o gclid já chega sozinho. Mesmo assim, coloque `utm_campaign` para ver o nome da campanha.
- **Meta:** em "Parâmetros de URL" do anúncio, use `utm_source=meta&utm_medium=pago&utm_campaign={{campaign.name}}&utm_content={{ad.name}}`.
- **Banco:** migration 109, aplicada em 27/12/2026. Se a função antiga voltar por algum motivo, o formulário envia o contato sem a origem, e nenhum contato se perde.

## Por que essas seis (80/20)
São as perguntas que todo dono de oficina faz e que pesam no bolso:
1. Quanto cobrar.
2. Como fazer o cliente voltar.
3. Como atender rápido.
4. Quanto sobra no fim do mês.
5. Quanto dinheiro está parado na prateleira.
6. Oficina de diesel e vans: o sistema entende van, caminhão e frota (a oficina real atende mais vans que carros).

O resto do sistema (checklist, pátio, etiquetas, NF) aparece dentro dessas páginas como apoio, não como página própria.

## Regras de honestidade (as mesmas do site)
- **Em implantação:** transmissão das notas fiscais.
- **Em breve:** "Ajuda com IA". O recurso está pronto, mas falta ligar a chave.
- **Em desenvolvimento:** "Publicar no Mercado Livre". Não prometer prazo.
- **Plano Completo:** consulta de placa e de CNPJ.
- **Marketplace de autopeças:** liberado por oficina.
- **Envio pelo WhatsApp:** é um a um, com a mensagem pronta. O sistema não dispara sozinho.
- **Números citados nas legendas** (443, 365, 1.000, R$ 189 mil, 12 meses de faturamento): vêm de uma oficina real e aparecem como "uma oficina real", sem nome.

## Telas (prints)
- **Fonte:** oficina real, com nomes, placas, telefones, CPF/CNPJ e e-mails borrados por script antes do print; os valores ficam.
- **Telas da oficina de demonstração:** DRE, painel e Nova OS, onde a oficina real ainda não tem movimento.
- **Reprodução:** o script fica no scratchpad da sessão, não no repositório. Para refazer, é preciso conferir cada imagem antes de publicar.

---

## Recommended Copy

### Marketing (`/site/marketing`)
- **Título:** O cliente que já confia em você é o mais fácil de trazer de volta.
- **Subtítulo:** O sistema olha o histórico da sua oficina e mostra quem está com a revisão vencida, quem recusou orçamento e quem não aparece há meses. Você chama cada um pelo WhatsApp, com a mensagem pronta, e vê quem voltou.
- **CTA:** Quero ver com os meus clientes

### OS rápida (`/site/os-rapida`)
- **Título:** O carro chegou. Digite a placa e a OS está aberta.
- **Subtítulo:** Sem fila no balcão e sem digitar tudo de novo. A placa traz o veículo e o cliente; o CNPJ traz os dados da empresa; o CEP traz o endereço.
- **CTA:** Quero ver a OS abrindo em segundos

### Financeiro (`/site/financeiro`)
- **Título:** Movimento você já tem. Agora saiba quanto sobra.
- **CTA:** Quero ver o lucro da minha oficina

### Estoque (`/site/estoque`)
- **Título:** Quanto dinheiro está parado na sua prateleira?
- **CTA:** Quero ver o meu estoque parado

### Alternatives (títulos para teste A/B nos anúncios)
| Página | Opção | Copy | Tom | Melhor para |
|---|---|---|---|---|
| Marketing | A | O cliente que já confia em você é o mais fácil de trazer de volta. | Consultivo | Página (atual) |
| Marketing | B | 443 clientes com a troca de óleo vencida. Quantos são os seus? | Número concreto | Anúncio Meta/Instagram |
| Marketing | C | Seu próximo serviço está na sua lista de clientes. | Curto | Google Ads (título 30 caracteres) |
| OS rápida | A | O carro chegou. Digite a placa e a OS está aberta. | Prático | Página (atual) |
| OS rápida | B | OS aberta em segundos, no celular, do lado do carro. | Mobilidade | Anúncio para oficina pequena |
| Financeiro | A | Movimento você já tem. Agora saiba quanto sobra. | Direto | Página (atual) |
| Financeiro | B | Mês cheio e dinheiro sumido? Veja onde ele foi. | Dor | Anúncio Meta |
| Estoque | A | Quanto dinheiro está parado na sua prateleira? | Pergunta | Página (atual) |
| Estoque | B | R$ 189 mil parados na prateleira de uma oficina. E na sua? | Número concreto | Anúncio Meta |

### Rationale
- Cada título nomeia a dor com as palavras do dono da oficina (revisão vencida, prateleira, quanto sobra), não com o nome da funcionalidade.
- Os botões dizem o que acontece: ver com os dados da própria oficina, o que é a demonstração.
- As provas embaixo do título são curtas e verificáveis.
- As perguntas frequentes respondem a objeção de cada página: spam no WhatsApp, contador, Mercado Livre.

### Localization Notes
- Português do Brasil, de oficina para oficina.
- Evitar "solução", "plataforma" e "otimizar".
- "OS" é entendido por todo o público e não precisa ser explicado.
- Nos anúncios do Google, títulos de até 30 caracteres: use a opção C ou encurte.

## Próximos passos sugeridos
- **UTM:** guardar `utm_source` e `utm_campaign` junto com a origem do contato, para separar Google de Instagram.
- **Novas páginas:** checklist e entrega sem discussão; oficina de diesel e frotas (vans, caminhões); quando o Mercado Livre sair, uma página só dele.
- **Prints:** refazer quando a oficina real tiver comissões e DRE do mês lançados.

## Venda balcão (`/site/balcao`, SITE-006)
- **Título:** Vendeu no balcão? O estoque baixa e o dinheiro cai no caixa na hora.
- **Subtítulo:** Venda de peças sem abrir OS: busque pelo código, ponha no carrinho, receba e imprima o cupom. A venda entra no estoque, no caixa, no histórico do cliente e no relatório de produtos mais vendidos, no mesmo sistema da oficina.
- **CTA:** Quero ver uma venda no balcão
- **Honestidade:** NFC-e com "transmissão em implantação", como as outras notas. A DANFE do print é da oficina de demonstração, em homologação e sem valor fiscal.
- **Plano:** a venda balcão é do plano Gestão; a NFC-e, do plano Fiscal.

| Opção | Título | Tom | Melhor para |
|---|---|---|---|
| A | Vendeu no balcão? O estoque baixa e o dinheiro cai no caixa na hora. | Prático | Página (atual) |
| B | Peça vendida no balcão que não sai do estoque é dinheiro perdido. | Dor | Anúncio Meta |
| C | PDV da oficina: cupom, NFC-e e estoque juntos. | Curto | Google Ads |
