# Site de apresentação (SITE-001)

Páginas públicas do OficinaCalc Pro, publicadas com o próprio sistema (mesma Vercel), como subpasta:

- `/site` — landing page (código: `src/routes/site.index.tsx`)
- `/site/app` — apresentação do app (código: `src/routes/site.app.tsx`)
- landing pages por especialidade (`/site/marketing`, `/site/os-rapida`, `/site/financeiro`, `/site/estoque`): `src/components/site/LandingEspecialidade.tsx`, copy em `docs/site/LANDING-PAGES.md`, telas em `telas/lp/` (oficina real com dados pessoais borrados)
- layout e formulário de contato: `src/components/site/SiteLayout.tsx`
- copy (fonte dos textos): `docs/site/COPY.md`

Esta pasta guarda os arquivos estáticos: `logo.png`, `icone.png` e `telas/` (capturas da oficina de demonstração, dados fictícios).
Contatos do formulário vão para a tabela `site_leads` (migration 083) e aparecem em Plataforma → Contatos do site.

## Nome e domínio (SITE-002)
Ficam em `src/lib/marca.ts`. Hoje: nome "OficinaCalc Pro" e domínio fictício `oficinacalc.example` (`.example` é reservado e nunca existe).
Enquanto `DOMINIO_DEFINITIVO = false`, o domínio não aparece no site. Quando comprar o domínio:
1. Vercel → projeto → Settings → Domains: adicionar o domínio e configurar o DNS que a Vercel indicar.
2. Em `src/lib/marca.ts`: trocar `NOME` e `DOMINIO` e pôr `DOMINIO_DEFINITIVO: true` (o site passa a publicar canonical e og:url).
3. Opcional: fazer a raiz do domínio abrir o site (/site) para visitantes sem login.
