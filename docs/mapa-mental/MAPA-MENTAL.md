# OficinaCalc Pro — mapa mental

O app inteiro em um mapa. Tema central; ramos de nível 1 = grupos do **menu lateral** (MENU-001, 28/12/2026),
na mesma ordem e com os mesmos nomes, mais as **Configurações**, que abrem pela engrenagem do topo; nível 2 = itens
de cada grupo; nível 3 = recursos dentro dessas telas. Depois vêm as ligações entre ramos. O botão **?** do topo
(ajuda, com o Perguntar à IA) aparece em todas as telas.

Quando o menu mudar (`src/components/layout/nav-items.ts`), atualize este mapa.

Os blocos Mermaid abrem no GitHub, no Notion (bloco de código "Mermaid") e no mermaid.live.

## Mapa (Mermaid mindmap)

```mermaid
mindmap
  root((OficinaCalc Pro))
    Início
      Aba Painel
        Resumo do dia por perfil
      Aba Atendimento
        Atalhos da recepção
    Oficina
      Entrada rápida
        Histórico, KM e últimas visitas
      Pátio
        Status configuráveis
      Lista de OS
      Nova OS
        Cliente e veículo sem sair da tela
      Orçamentos
        Link de aprovação ao cliente
        Kits de serviço sugeridos
      Dentro da OS
        Checklist de entrada com fotos
        Orçamento com aprovação por item
        Controle de alterações
        Impressão e envio em PDF
    Venda balcão
      Cupom 80 mm e NFC-e
      Devolução e cancelamento
    Clientes e veículos
      Clientes
        Preenche pelo CNPJ
      Veículos
        Placa e KM
    Catálogo e estoque
      Peças
        Aviso de grupos sem área
      Serviços
        Hora técnica e preço
      Inventário
      Etiquetas
      Ruptura e parado
      Sugestão de compra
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
    Marketing
      Conversas do WhatsApp
        Manual de uso e conexão
      Origem dos contatos
      Resumo do marketing
        Como funciona
      Clientes novos
      Campanhas e retorno
        Revisão, KM, inativo e recusado
      Serviços que voltam
      Pesquisas de satisfação
        Aba Enviar
        Aba Resultados NPS e CES
    Relatórios
      OS
      Análise de OS
      Oportunidades de retorno
      Resultado financeiro
      Produtividade
      Vendas do balcão
      Comissões
        Como funciona
      Estoque por grupo e marca
    Configurações na engrenagem do topo
      Dados da oficina e logo
      Usuários e permissões
      Status, checklist e impressão
      Hora técnica e precificação
      Fiscal e integrações
      Meu plano
      Oficinas cadastradas
        IA da ajuda
```

## Ligações entre ramos

```mermaid
flowchart LR
  placa[Oficina: Entrada rápida] -->|mostra| hist[Clientes e veículos: Veículos]
  placa -->|abre| os[Oficina: OS]
  hist -->|KM alimenta| ret[Marketing: Campanhas e retorno]
  orc[Oficina: Orçamentos] -->|aprovado vira| os
  orc -->|recusado vira| ret
  os -->|baixa| est[Catálogo e estoque: Peças]
  pdv[Venda balcão] -->|baixa| est
  est -->|consumo gera| comp[Catálogo e estoque: Sugestão de compra]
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
  ret -->|envia por| wpp[Marketing: Conversas do WhatsApp]
  wpp -->|cataloga| orig[Marketing: Origem dos contatos]
  cli[Clientes e veículos: Clientes] -->|histórico| os
  plano[Configurações: Meu plano] -. libera .-> pdv
```

## Árvore em tópicos

- **OficinaCalc Pro**
  - **Início**
    - Aba Painel
      - Resumo do dia por perfil
    - Aba Atendimento
      - Atalhos da recepção
  - **Oficina**
    - Entrada rápida
      - Histórico, KM e últimas visitas
    - Pátio
      - Status configuráveis
    - Lista de OS
    - Nova OS
      - Cliente e veículo sem sair da tela
    - Orçamentos
      - Link de aprovação ao cliente
      - Kits de serviço sugeridos
    - Dentro da OS
      - Checklist de entrada com fotos
      - Orçamento com aprovação por item
      - Controle de alterações
      - Impressão e envio em PDF
  - **Venda balcão**
    - Cupom 80 mm e NFC-e
    - Devolução e cancelamento
  - **Clientes e veículos**
    - Clientes
      - Preenche pelo CNPJ
    - Veículos
      - Placa e KM
  - **Catálogo e estoque**
    - Peças
      - Aviso de grupos sem área
    - Serviços
      - Hora técnica e preço
    - Inventário
    - Etiquetas
    - Ruptura e parado
    - Sugestão de compra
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
  - **Marketing**
    - Conversas do WhatsApp
      - Manual de uso e conexão
    - Origem dos contatos
    - Resumo do marketing
      - Como funciona
    - Clientes novos
    - Campanhas e retorno
      - Revisão, KM, inativo e recusado
    - Serviços que voltam
    - Pesquisas de satisfação
      - Aba Enviar
      - Aba Resultados NPS e CES
  - **Relatórios**
    - OS
    - Análise de OS
    - Oportunidades de retorno
    - Resultado financeiro
    - Produtividade
    - Vendas do balcão
    - Comissões
      - Como funciona
    - Estoque por grupo e marca
  - **Configurações na engrenagem do topo**
    - Dados da oficina e logo
    - Usuários e permissões
    - Status, checklist e impressão
    - Hora técnica e precificação
    - Fiscal e integrações
    - Meu plano
    - Oficinas cadastradas
      - IA da ajuda
