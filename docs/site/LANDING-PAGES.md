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
| Preço certo (já existia) | `/site/precificacao` | `precificacao` | "quanto cobrar hora técnica", "preço de serviço oficina" |

## Por que essas cinco (80/20)
São as perguntas que todo dono de oficina faz e que pesam no bolso:
1. Quanto cobrar.
2. Como fazer o cliente voltar.
3. Como atender rápido.
4. Quanto sobra no fim do mês.
5. Quanto dinheiro está parado na prateleira.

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
