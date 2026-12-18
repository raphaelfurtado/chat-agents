# ADR 0002 — Commitlint com Conventional Commits

- **Data:** 2026-12-17
- **Status:** aceito
- **Spec relacionada:** N/A (solicitação direta)

## Contexto

O repositório já possuía hooks de Git via Lefthook (`pre-commit` com lint-staged), mas nenhuma validação nas mensagens de commit. Mensagens fora de um padrão dificultam leitura do histórico e automações futuras (changelog, versionamento semântico, rastreabilidade de mudanças). A equipe pediu a adoção de **Conventional Commits** com validação automática via **commitlint**.

## Decisão

1. Instalar `@commitlint/cli` e `@commitlint/config-conventional` `21.3.0` como `devDependencies` da raiz.
2. Criar `commitlint.config.mjs` na raiz estendendo `@commitlint/config-conventional` (tipos padrão: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`; header/body/footer limitados a 100 caracteres e demais regras convencionais).
3. Adicionar o hook `commit-msg` ao `lefthook.yml` executando `bunx commitlint --edit {1}`, mantendo o hook `pre-commit` (`bunx lint-staged`) inalterado.
4. Documentar o padrão e os comandos de validação manual em `README.md`, `.docs/DEVELOPMENT.md`, `.docs/QA.md`, `.docs/ARCHITECTURE.md` e `.docs/AGENTS.md`.

## Alternativas consideradas

- **Husky + commitlint:** descartado; Lefthook já é o gerenciador de hooks adotado no projeto e suporta `commit-msg` nativamente.
- **Plugin/shell script próprio validando regex:** descartado; commitlint + config-conventional é padrão consolidado, cobre escopos, breaking changes, corpo e rodapé, e traz mensagens de erro precisas.
- **Validar apenas em CI:** descartado; a fundação não possui CI e o objetivo é feedback imediato no momento do commit. A configuração pode ser reaproveitada em CI futura.
- **Config em `.js` CommonJS:** descartado em favor de `commitlint.config.mjs` (ESM explícito), compatível com o ecossistema atual sem depender de `"type": "module"` na raiz.

## Consequências

- **Positivas:** histórico padronizado e legível; validação local imediata; base pronta para changelog/versionamento semântico no futuro; mensagens de erro didáticas do commitlint.
- **Negativas/riscos:** commits com mensagens fora do padrão passam a ser bloqueados; a instalação dos hooks depende de `bun install` (script `prepare` → `lefthook install`), e quem clonar sem instalar dependências não terá o hook ativo.
- **Impacto em documentação, código, testes e operação:** apenas configuração e documentação; não altera runtime dos apps. Validação verificada com o hook instalado (`git hook run commit-msg -- <arquivo>`): mensagem válida retorna 0 e inválida retorna 1 com `subject-empty`/`type-empty`.
