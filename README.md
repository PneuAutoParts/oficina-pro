# Oficina Pro

Crie o projeto OficinaCalc Pro — um SaaS de gestão para oficinas mecânicas especializadas em diesel leve.

## Stack e Design
- React + TypeScript + Tailwind + shadcn/ui
- Dark theme como padrão (slate-900 #0f172a como fundo)
- Mobile-first (mecânicos usam celular na oficina)
- Fonte: Inter

## Paleta de cores (CSS variables no globals.css)
```
--bg-primary: #0f172a (slate-900)
--bg-card: #1e293b (slate-800)
--bg-input: #334155 (slate-700)
--text-primary: #f8fafc (slate-50)
--text-secondary: #94a3b8 (slate-400)
--primary: #3b82f6 (blue-500) — ações principais
--diesel: #f59e0b (amber-500) — diesel leve
--leve: #10b981 (emerald-500) — linha leve
--danger: #ef4444 (red-500)
--warning: #f59e0b (amber-500)
```

## Supabase
- Project URL: https://mdltfalemremexylbizc.supabase.co
- Anon Key: (será configurada via .env — criar arquivo .env.example com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY)
- Criar src/lib/supabase.ts com createClient

## Estrutura de páginas (React Router v6)
```
/ → redirect para /dashboard se logado, senão /login
/login → tela de login
/dashboard → painel gerencial
/atendimento → painel operacional do dia
/clientes → lista de clientes
/clientes/novo → novo cliente
/clientes/:id → detalhes
/veiculos → lista
/veiculos/novo → novo veículo (com busca de placa)
/catalogo/servicos → catálogo de serviços
/catalogo/pecas → estoque de peças
/orcamentos → lista de orçamentos
/orcamentos/novo → novo orçamento
/orcamentos/:id → visualizar
/os/kanban → kanban de OS
/os/nova → nova OS
/os/:id → detalhes da OS (com timer)
/financeiro/contas-receber
/financeiro/contas-pagar
/financeiro/caixa
/financeiro/notas-fiscais
/financeiro/dre
/relatorios/os
/relatorios/financeiro
/relatorios/produtividade
/configuracoes/oficina
/configuracoes/custos
/configuracoes/equipe
/configuracoes/precificacao
```

## Layout principal (após login)
- Sidebar fixa no desktop (240px), colapsável no mobile
- Header com: título da página, notificações (badge vermelho com qtd OS atrasadas), avatar do usuário
- Sidebar com logo "OficinaCalc Pro" + itens de menu agrupados:
  - 🏠 Dashboard
  - 📋 Atendimento
  - 🔧 OS (kanban + lista)
  - 📄 Orçamentos
  - 👥 Clientes
  - 🚗 Veículos
  - 📦 Catálogo (Serviços + Peças)
  - 💰 Financeiro (submenu)
  - 📊 Relatórios (submenu)
  - ⚙️ Configurações
- Bottom nav no mobile com: OS, Clientes, Financeiro, Config

## Tela de Login
- Fundo: bg-primary (#0f172a) com gradiente sutil
- Card centralizado com logo + título "OficinaCalc Pro"
- Subtítulo: "Gestão inteligente para oficinas diesel"
- Campos: Email + Senha
- Botão "Entrar" (azul, full width)
- Badge âmbar com "🚐 Especializado em Diesel Leve"
- Auth via Supabase (supabase.auth.signInWithPassword)
- Após login: redireciona para /dashboard
- Erro de login: toast vermelho

## Tela Dashboard (painel gerencial)
6 KPI cards no topo:
1. Faturamento do Mês (R$) — comparativo mês anterior com seta ↑↓
2. Ticket Médio por OS (R$)
3. Custo Hora Técnica Real (R$) — calculado pelo banco
4. Eficiência Produtiva (%)
5. OS no Mês (quantidade)
6. OS Atrasadas (badge vermelho se > 0)

Depois dos cards, 2 linhas de gráficos (Recharts):
- Linha 1: Pizza (Diesel Leve vs Linha Leve, âmbar vs esmeralda) + Barras (faturamento por categoria de serviço)
- Linha 2: Linha (evolução faturamento últimos 6 meses) + Barras horizontais (top 5 serviços mais executados)

Tabela "OS Recentes" no final (últimas 10 OS):
- Colunas: Nº OS, Cliente, Veículo (com badge 🚐/🚗), Status (badge colorido), Valor, Data

## Componentes compartilhados a criar:
- StatusBadge: renderiza badges de status com cores corretas
  - aberta: slate, em_execucao: blue, aguardando_peca: amber, concluida: emerald, faturada: purple, cancelada: red
- VeiculoBadge: 🚐 Diesel Leve (âmbar) vs 🚗 Linha Leve (esmeralda)
- DataTable: tabela com paginação, ordenação, busca
- PageHeader: título + breadcrumb + botão de ação
- LoadingSkeleton: skeleton para dashboards
- ToastProvider: wrapping do sonner ou radix toast
- ConfirmDialog: modal de confirmação genérico

## Context/Hooks a criar:
- AuthContext: session, user, role, loading, login(), logout()
- useConfigOficina(): fetch e cache da config, recalcula ao mudar
- useSupabaseQuery(): wrapper TanStack Query sobre Supabase

## Tipos TypeScript (src/types/database.ts)
Gerar tipos para todas as 20 tabelas do banco. As tabelas são:
config_oficina, clientes, veiculos, catalogo_servicos, pecas,
orcamentos, orcamento_itens, ordens_servico, os_servicos, os_pecas,
os_historico_alteracoes, os_aprovacoes_acrescimo, os_complementos,
os_complemento_servicos, os_complemento_pecas, contas_receber,
contas_pagar, movimentacoes_caixa, notas_fiscais, fechamento_caixa

## O que entregar nesta primeira versão:
1. Estrutura completa de pastas e arquivos
2. Configuração do Supabase client
3. AuthContext + proteção de rotas
4. Layout principal com sidebar + header
5. Tela de Login funcional (conectada ao Supabase Auth)
6. Tela Dashboard com KPI cards (dados mockados por enquanto, estrutura real)
7. Todos os tipos TypeScript das tabelas
8. Roteamento completo configurado (React Router v6)
9. Componentes compartilhados listados acima
10. Design system dark aplicado em todas as telas

Importante: código limpo, sem comentários excessivos, sem TODO genéricos. Cada componente em seu próprio arquivo. Usar shadcn/ui para todos os componentes base (Button, Input, Card, Dialog, Table, etc).

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/077cc1ae-ed27-407b-a052-131a81fd1f57).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
