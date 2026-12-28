# OficinaCalc Pro — mapa mental

Visão do app inteiro em um mapa: tema central, 10 ramos (nível 1) e subtópicos (níveis 2 e 3). Depois vêm as
ligações entre ideias de ramos diferentes. Os nomes seguem o menu do app. Atualizado em 28/12/2026.

Os blocos Mermaid abrem no GitHub, no Notion (bloco de código "Mermaid") e no mermaid.live.

## Mapa (Mermaid mindmap)

```mermaid
mindmap
  root((OficinaCalc Pro))
    Atendimento e OS
      Entrada rápida pela placa
        Histórico, KM e últimas visitas
      Nova OS
        Cliente e veículo sem sair da tela
      Pátio
        Status configuráveis
      Checklist de entrada
        Fotos e avarias
      Orçamento da OS
        Aprovação por item
      Controle de alterações
      Impressão e envio em PDF
    Orçamentos
      Novo e editar
      Link de aprovação ao cliente
      Kits de serviço sugeridos
      Recusados viram retorno
    Venda balcão PDV
      Busca e leitor de código
      Consumidor final ou cliente
      Cupom 80 mm
      NFC-e com QR Code
      Devolução e cancelamento
    Cadastros
      Clientes
        Preenche pelo CNPJ
      Veículos
        Placa e KM
      Serviços
        Hora técnica e preço certo
      Peças
        Busca por código e aplicação
    Estoque
      Kardex e ajuste
      Inventário
      Etiquetas Pimaco
      Ruptura e parado
      Sugestão de compra
    Financeiro
      Contas a receber
        Parcelas e formas de pagamento
      Contas a pagar
      Entrada de notas
        XML, chave ou certificado
      Caixa e fechamento
      Conciliação bancária
      Notas fiscais
        NFS-e, NF-e e NFC-e
      DRE
    CRM e Marketing
      WhatsApp
        WAHA ou API oficial da Meta
      Origem dos contatos
      Clientes novos
      Campanhas de retorno
        Revisão, KM, inativo e recusado
      Serviços que voltam
      Pesquisas NPS e CES
    Relatórios
      OS e análise de OS
      Oportunidades de retorno
      Produtividade por mecânico
      Vendas e mais vendidos
      Estoque por grupo e marca
      Comissões
        Rateio da mão de obra
    Configurações
      Dados e identidade da oficina
      Usuários e permissões
      Painel por perfil
      Impressão e fiscal
      Meu plano
    Plataforma e Ajuda
      Multiempresa e filiais
      Planos e liberação de módulos
      Ajuda com botão ?
        Perguntar à IA
          Claude, ChatGPT ou Gemini
      Site e landing pages
        Leads com origem do anúncio
```

## Ligações entre ideias

```mermaid
flowchart LR
  placa[Entrada pela placa] -->|abre| os[OS]
  placa -->|mostra| hist[Histórico e KM]
  hist -->|alimenta| km[Lembrete por KM]
  orc[Orçamento da OS] -->|aprovado vira| os
  orc -->|recusado vira| ret[Campanhas de retorno]
  os -->|baixa| est[Estoque e kardex]
  pdv[Venda balcão] -->|baixa| est
  est -->|consumo gera| comp[Sugestão de compra]
  nfe_in[Entrada de notas] -->|repõe| est
  nfe_in -->|gera| cp[Contas a pagar]
  os -->|faturar gera| cr[Contas a receber e caixa]
  pdv -->|recebe em| cr
  cr --> dre[DRE]
  cp --> dre
  os -->|mão de obra| com[Comissões]
  pdv -->|vendedor| com
  os -->|emite| nf[Notas fiscais]
  pdv -->|emite NFC-e| nf
  pdv -->|devolução: estorno e perda| dre
  os -->|concluída envia| pesq[Pesquisa NPS]
  sv[Serviços que voltam] -->|cria regra| ret
  km --> ret
  ret -->|envia por| wpp[WhatsApp]
  lp[Landing pages] -->|lead com UTM| orig[Origem dos contatos]
  wpp -->|cataloga| orig
  art[Artigos da ajuda] -->|única fonte da| ia[Perguntar à IA]
  plano[Planos] -. libera .-> pdv
  plano -. libera .-> ia
```

## Árvore em tópicos

- **OficinaCalc Pro**
  - **Atendimento e OS**
    - Entrada rápida pela placa: histórico, KM e últimas visitas
    - Nova OS: cliente e veículo sem sair da tela
    - Pátio: status configuráveis
    - Checklist de entrada: fotos e avarias
    - Orçamento da OS: aprovação por item
    - Controle de alterações
    - Impressão e envio em PDF
  - **Orçamentos**
    - Novo e editar
    - Link de aprovação ao cliente
    - Kits de serviço sugeridos
    - Recusados viram retorno
  - **Venda balcão (PDV)**
    - Busca e leitor de código
    - Consumidor final ou cliente
    - Cupom 80 mm
    - NFC-e com QR Code
    - Devolução e cancelamento
  - **Cadastros**
    - Clientes: preenche pelo CNPJ
    - Veículos: placa e KM
    - Serviços: hora técnica e preço certo
    - Peças: busca por código e aplicação
  - **Estoque**
    - Kardex e ajuste
    - Inventário
    - Etiquetas Pimaco
    - Ruptura e parado
    - Sugestão de compra
  - **Financeiro**
    - Contas a receber: parcelas e formas de pagamento
    - Contas a pagar
    - Entrada de notas: XML, chave ou certificado
    - Caixa e fechamento
    - Conciliação bancária
    - Notas fiscais: NFS-e, NF-e e NFC-e
    - DRE
  - **CRM e Marketing**
    - WhatsApp: WAHA ou API oficial da Meta
    - Origem dos contatos
    - Clientes novos
    - Campanhas de retorno: revisão, KM, inativo e recusado
    - Serviços que voltam
    - Pesquisas NPS e CES
  - **Relatórios**
    - OS e análise de OS
    - Oportunidades de retorno
    - Produtividade por mecânico
    - Vendas e mais vendidos
    - Estoque por grupo e marca
    - Comissões: rateio da mão de obra
  - **Configurações**
    - Dados e identidade da oficina
    - Usuários e permissões
    - Painel por perfil
    - Impressão e fiscal
    - Meu plano
  - **Plataforma e Ajuda**
    - Multiempresa e filiais
    - Planos e liberação de módulos
    - Ajuda com botão ?: Perguntar à IA (Claude, ChatGPT ou Gemini)
    - Site e landing pages: leads com origem do anúncio

### Ligações principais

- **Placa:** abre a OS e mostra o histórico e o KM do veículo. O histórico alimenta o lembrete por KM.
- **Orçamento:** quando aprovado, vira OS; quando recusado, vira campanha de retorno.
- **Estoque:** a OS e a venda balcão baixam o estoque; o consumo gera a sugestão de compra; a entrada de notas repõe o estoque e gera conta a pagar.
- **Dinheiro:** ao faturar, a OS e a venda geram contas a receber e caixa, que vão para o DRE junto com as contas a pagar.
- **Comissões:** saem da mão de obra da OS e do vendedor da venda balcão.
- **Notas fiscais:** a OS emite NFS-e e NF-e; a venda balcão emite NFC-e.
- **Devolução:** gera estorno no caixa e registra a perda no DRE.
- **Retorno:** serviços que voltam e o KM criam regras de campanha, enviadas pelo WhatsApp.
- **Pesquisa:** a OS concluída envia a pesquisa NPS.
- **Origem dos contatos:** recebe os leads das landing pages (com UTM) e os contatos do WhatsApp.
- **IA da ajuda:** responde só com os artigos da ajuda.
- **Planos:** liberam módulos como a venda balcão e a IA.
