# OficinaCalc Pro — mapa mental

O app inteiro em um mapa. Tema central; ramos de nível 1 = itens do **menu lateral**, na mesma ordem e com os
mesmos nomes; nível 2 = itens de cada menu; nível 3 = recursos dentro dessas telas. Depois vêm as ligações entre
ramos. Fora do menu existe ainda o botão **?** do topo (ajuda, com o Perguntar à IA), que aparece em todas as telas.

Quando o menu mudar (`src/components/layout/nav-items.ts`), atualize este mapa. Atualizado em 28/12/2026.

Os blocos Mermaid abrem no GitHub, no Notion (bloco de código "Mermaid") e no mermaid.live.

## Mapa (Mermaid mindmap)

```mermaid
mindmap
  root((OficinaCalc Pro))
    Painel
      Resumo do dia
        Pátio, atrasadas e faturamento
      Blocos por perfil
    Atendimento
      Atalhos da recepção
        Abrir OS pela placa
        Fazer orçamento
      Lista do que está em andamento
    OS
      Entrada rápida
        Histórico, KM e últimas visitas
      Pátio
        Status configuráveis
      Lista
      Nova OS
        Cliente e veículo sem sair da tela
      Dentro da OS
        Checklist de entrada com fotos
        Orçamento com aprovação por item
        Controle de alterações
        Impressão e envio em PDF
    Vendas
      Venda balcão
        Cupom 80 mm e NFC-e
        Devolução e cancelamento
      Relatório de vendas
        Mais vendidos e margem
    Orçamentos
      Link de aprovação ao cliente
      Kits de serviço sugeridos
    Clientes
      Preenche pelo CNPJ
      Histórico do cliente
    Veículos
      Placa e KM
    Catálogo
      Serviços
        Hora técnica e preço
      Peças
        Busca por código e aplicação
    Estoque
      Peças
      Inventário
      Etiquetas
      Ruptura e parado
      Sugestão de compra
      Grupos sem área
    Financeiro
      Contas a receber
      Contas a pagar
      Entrada de notas
        XML, chave ou certificado
      Caixa
      Fechamento de caixa
      Conciliação bancária
      Notas fiscais
        NFS-e, NF-e e NFC-e
      DRE
    CRM
      Conversas WhatsApp
        WAHA ou API oficial da Meta
      Origem dos contatos
      Manual de uso e conexão
    Marketing
      Painel
      Clientes novos
      Campanhas e retorno
        Revisão, KM, inativo e recusado
      Serviços que voltam
      Pesquisas de satisfação
      Satisfação NPS e CES
      Como funciona
    Relatórios
      OS
      Análise de OS
      Oportunidades de retorno
      Financeiro
      Produtividade
      Vendas balcão
      Comissões
        Como funciona
      Estoque por grupo, área e marca
    Configurações
      Central de configurações
      Dados da oficina
      Logo e identidade
      Usuários e permissões
      Status e pátio
      Impressão
      Meu plano
      Plataforma
        Oficinas, planos e IA da ajuda
```

## Ligações entre ramos

```mermaid
flowchart LR
  placa[OS: Entrada rápida] -->|mostra| hist[Veículos: placa e KM]
  placa -->|abre| os[OS]
  hist -->|alimenta| ret[Marketing: Campanhas e retorno]
  orc[Orçamentos] -->|aprovado vira| os
  orc -->|recusado vira| ret
  os -->|baixa| est[Estoque]
  pdv[Vendas: Venda balcão] -->|baixa| est
  est -->|consumo gera| comp[Estoque: Sugestão de compra]
  ent[Financeiro: Entrada de notas] -->|repõe| est
  ent -->|gera| cp[Financeiro: Contas a pagar]
  os -->|faturar gera| cr[Financeiro: Contas a receber e Caixa]
  pdv -->|recebe em| cr
  cr --> dre[Financeiro: DRE]
  cp --> dre
  pdv -->|devolução: estorno e perda| dre
  os -->|mão de obra| com[Relatórios: Comissões]
  pdv -->|vendedor| com
  os -->|emite| nf[Financeiro: Notas fiscais]
  pdv -->|emite NFC-e| nf
  os -->|concluída envia| pesq[Marketing: Pesquisas de satisfação]
  sv[Marketing: Serviços que voltam] -->|cria regra| ret
  ret -->|envia por| wpp[CRM: Conversas WhatsApp]
  wpp -->|cataloga| orig[CRM: Origem dos contatos]
  cli[Clientes] -->|histórico| os
  plano[Configurações: Meu plano] -. libera .-> pdv
```

## Árvore em tópicos

- **OficinaCalc Pro**
  - **Painel**
    - Resumo do dia
      - Pátio, atrasadas e faturamento
    - Blocos por perfil
  - **Atendimento**
    - Atalhos da recepção
      - Abrir OS pela placa
      - Fazer orçamento
    - Lista do que está em andamento
  - **OS**
    - Entrada rápida
      - Histórico, KM e últimas visitas
    - Pátio
      - Status configuráveis
    - Lista
    - Nova OS
      - Cliente e veículo sem sair da tela
    - Dentro da OS
      - Checklist de entrada com fotos
      - Orçamento com aprovação por item
      - Controle de alterações
      - Impressão e envio em PDF
  - **Vendas**
    - Venda balcão
      - Cupom 80 mm e NFC-e
      - Devolução e cancelamento
    - Relatório de vendas
      - Mais vendidos e margem
  - **Orçamentos**
    - Link de aprovação ao cliente
    - Kits de serviço sugeridos
  - **Clientes**
    - Preenche pelo CNPJ
    - Histórico do cliente
  - **Veículos**
    - Placa e KM
  - **Catálogo**
    - Serviços
      - Hora técnica e preço
    - Peças
      - Busca por código e aplicação
  - **Estoque**
    - Peças
    - Inventário
    - Etiquetas
    - Ruptura e parado
    - Sugestão de compra
    - Grupos sem área
  - **Financeiro**
    - Contas a receber
    - Contas a pagar
    - Entrada de notas
      - XML, chave ou certificado
    - Caixa
    - Fechamento de caixa
    - Conciliação bancária
    - Notas fiscais
      - NFS-e, NF-e e NFC-e
    - DRE
  - **CRM**
    - Conversas WhatsApp
      - WAHA ou API oficial da Meta
    - Origem dos contatos
    - Manual de uso e conexão
  - **Marketing**
    - Painel
    - Clientes novos
    - Campanhas e retorno
      - Revisão, KM, inativo e recusado
    - Serviços que voltam
    - Pesquisas de satisfação
    - Satisfação NPS e CES
    - Como funciona
  - **Relatórios**
    - OS
    - Análise de OS
    - Oportunidades de retorno
    - Financeiro
    - Produtividade
    - Vendas balcão
    - Comissões
      - Como funciona
    - Estoque por grupo, área e marca
  - **Configurações**
    - Central de configurações
    - Dados da oficina
    - Logo e identidade
    - Usuários e permissões
    - Status e pátio
    - Impressão
    - Meu plano
    - Plataforma
      - Oficinas, planos e IA da ajuda
