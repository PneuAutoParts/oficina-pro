<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Base de conhecimento (Ajuda do app)

- Cada tela do app tem um artigo de ajuda em `src/lib/ajuda/artigos/` (botão "?" no topo).
- Ao criar, mudar ou remover uma tela, atualize o artigo dela no mesmo commit.
- `npm run ajuda:cobertura` acusa tela sem artigo e artigo apontando para tela que não existe.
- Conteúdo: só "como usar". Nada sobre segurança interna, acessos ou como contornar regras do sistema.
- Depois de mudar artigos: `npm run ajuda:exportar` (atualiza `supabase/functions/ajuda-ia/hashes.json`) e publique a função `ajuda-ia` de novo; senão a IA descarta os artigos alterados.

## IA da ajuda

- Regras de uso (o que vai para a IA, chaves, provedores, testes antes de ligar): `docs/ia/REGRAS-DE-USO.md`.
- Nunca envie dados da oficina para a IA: só artigos da ajuda conferidos e a pergunta.
