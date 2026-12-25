# Site de apresentação (SITE-001)

Páginas públicas do OficinaCalc Pro, publicadas com o próprio sistema (mesma Vercel), como subpasta:

- `/site` — landing page (código: `src/routes/site.index.tsx`)
- `/site/app` — apresentação do app (código: `src/routes/site.app.tsx`)
- layout e formulário de contato: `src/components/site/SiteLayout.tsx`
- copy (fonte dos textos): `docs/site/COPY.md`

Esta pasta guarda os arquivos estáticos: `logo.png`, `icone.png` e `telas/` (capturas da oficina de demonstração, dados fictícios).
Contatos do formulário vão para a tabela `site_leads` (migration 083) e aparecem em Plataforma → Contatos do site.
