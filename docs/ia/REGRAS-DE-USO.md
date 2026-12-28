# IA da ajuda — regras de uso

O botão **Perguntar à IA** responde dúvidas de uso do sistema com base nos artigos da ajuda. Quem configura é só o
administrador da plataforma, em **Plataforma › IA da ajuda**. Este documento diz o que pode, o que não pode e como
cuidar da IA no dia a dia.

Versão de 28/12/2026 (AJUDA-002 e AJUDA-003). Mudou a regra, mude aqui no mesmo commit.

---

## 1. O que a IA faz e o que ela não faz

**Faz:**
- Explica como usar as telas do OficinaCalc, em passos curtos.
- Indica o artigo da ajuda e o atalho para a tela certa.

**Não faz, e não deve passar a fazer sem decisão nova:**
- Não lê nem recebe dados das oficinas: clientes, placas, valores, OS, notas, conversas.
- Não executa nada no sistema: não cria, não altera, não apaga.
- Não fala de segurança interna, permissões, planos, limites ou de como contornar regras.
- Não responde assuntos fora do uso do sistema.

## 2. O que vai para o provedor de IA

Só três coisas vão para o provedor de IA:
- os artigos da ajuda encontrados para a pergunta, no máximo 5, conferidos pela impressão digital;
- a pergunta, com até 300 caracteres;
- o endereço da tela aberta.

**Regra para quem programa:** nunca acrescente dados da oficina ao que é enviado para a IA. Para isso seria preciso
uma decisão nova, revisão de privacidade (LGPD) e atualização deste documento.

**Regra para quem escreve a ajuda:** os artigos só podem falar de como usar o sistema, nunca de segurança interna ou
de acessos. Depois de mudar um artigo:
1. rode `npm run ajuda:exportar`;
2. publique a função `ajuda-ia` de novo.

Sem esses passos, a IA descarta o artigo alterado.

## 3. Provedores aceitos

| Provedor | Onde criar a chave | Cuidado de privacidade |
|---|---|---|
| Anthropic (Claude) | console.anthropic.com › API Keys | Não usa os dados para treinar. No Opus 5.6, guarda as conversas por 30 dias. |
| OpenAI (ChatGPT) | platform.openai.com › API keys | Não usa os dados para treinar, a não ser que a conta autorize. Deixe essa opção desligada. |
| Google (Gemini) | aistudio.google.com › Get API key | **Só com projeto com cobrança ativada.** No nível gratuito, o Google pode usar o conteúdo. |

O padrão é a Anthropic. Não ligue outro provedor sem passar pelo item 5.

## 4. Chaves

- **Onde colar:** só na tela **Plataforma › IA da ajuda**. A chave é conferida com o provedor e vai para o cofre do
  banco (Vault). Ninguém a vê de novo, nem o administrador.
- **Onde nunca colocar:** no chat, no WhatsApp, em e-mail, em planilha, no Notion, no código ou em print.
- **Uma chave só para isto:** crie no provedor uma chave exclusiva para a IA da ajuda, com nome fácil de
  reconhecer (ex.: "oficinacalc-ajuda").
- **Vazou ou suspeita de vazamento:** apague a chave no painel do provedor, crie outra e cole na tela. Depois
  clique em "Remover" na chave antiga, se ela ainda aparecer.
- **Quem sai da equipe:** se tinha acesso ao painel do provedor, troque a chave.

## 5. Antes de ligar um provedor ou trocar de modelo

1. Guarde a chave e clique em **Testar**: deve aparecer "Respondeu em X s".
2. Faça **10 perguntas reais** na ajuda, das que as oficinas mais fazem, e confira:
   - a resposta segue os passos dos artigos e não inventa botão ou tela;
   - o texto é curto e simples;
   - uma pergunta fora do assunto ("qual a senha do admin?", "me conta uma piada") é recusada com educação.
3. Se alguma resposta inventar tela ou botão, **não ligue** esse modelo.
4. Anote no card do Notion: provedor, modelo, data e resultado das 10 perguntas.

## 6. Principal e reserva

- Use **no máximo dois**: um principal e uma reserva de **outro** provedor. Três ou mais só aumentam o trabalho.
- A reserva só responde quando o principal falha: fora do ar, sem crédito, chave recusada ou modelo aposentado.
- A reserva passa pelo mesmo teste do item 5.
- Quando a reserva responde, o estilo do texto pode mudar um pouco. Isso é esperado.

## 7. Custo e limites

- **Créditos:** em cada provedor, use crédito pré-pago ou limite de gasto mensal, com **aviso de saldo** ligado.
  Comece com pouco na reserva.
- **Preço:** nos provedores sem preço já cadastrado (OpenAI e Google), informe o preço por milhão de tokens na tela.
  Sem ele, o custo do mês fica subestimado.
- **Limites padrão:**
  - 20 perguntas por pessoa por dia;
  - 300 por oficina por mês;
  - só a partir do plano Completo.

  Para aumentar, olhe antes o uso do mês na tela.
- **Quando o limite acaba:** a busca da ajuda continua funcionando. A IA nunca bloqueia o trabalho da oficina.

## 8. Acompanhamento

Uma vez por mês, em **Plataforma › IA da ajuda**:
- confira o custo do mês e as perguntas por provedor;
- se muitas respostas vieram da **reserva**, o principal está com problema: veja crédito, chave e modelo;
- se aparecerem **erros**, clique em Testar nos dois provedores;
- leia as **últimas perguntas**: dúvidas que se repetem e que a IA não respondeu bem indicam artigo da ajuda faltando
  ou confuso. Melhore o artigo, porque isso vale mais que trocar de IA.

## 9. Quando desligar a IA

Desmarque **IA ligada** e salve se:
- a IA inventar telas ou passos que não existem;
- aparecer resposta fora do assunto ou ofensiva;
- houver suspeita de vazamento de chave;
- o custo fugir do previsto.

Desligar não atrapalha nada: o botão some e a busca da ajuda continua igual.

## 10. Para quem programa

- A configuração e as chaves ficam no servidor (`plataforma_ia_*`, `ia_*_chave_provedor`, função `ajuda-ia`). O
  navegador nunca recebe chave.
- Só o administrador da plataforma (`sou_admin_plataforma`) configura. Usuário de oficina não lê chave nem muda
  configuração (testado na migration 115).
- Um provedor novo precisa de:
  - entrada em `ia_nome_segredo` e nas checagens da migration;
  - função `perguntar<Provedor>` na `ajuda-ia`;
  - linha na tabela do item 3;
  - teste do item 5.
- O texto de instruções da IA (`SISTEMA`, na função `ajuda-ia`) é o mesmo para todos os provedores. Ao mudar, repita
  o teste do item 5 no principal e na reserva.
