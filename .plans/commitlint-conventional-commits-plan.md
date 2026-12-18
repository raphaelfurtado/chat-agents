# Plano de Implementação — Commitlint + Conventional Commits

- **Data:** 2026-12-17
- **Origem:** solicitação direta (sem spec em `.specs/`)
- **Status:** concluído

## Resumo

Adicionar validação automática das mensagens de commit com **commitlint** usando a configuração **Conventional Commits** (`@commitlint/config-conventional`), executada no hook `commit-msg` do Lefthook. Toda mensagem deverá seguir o padrão `tipo(escopo opcional): descrição`.

## Decisões e premissas

- **Ferramenta:** `@commitlint/cli` + `@commitlint/config-conventional` na versão estável `21.3.0`, como `devDependencies` da raiz (compatível com Node `>=24` e Bun).
- **Config:** `commitlint.config.mjs` na raiz estendendo `@commitlint/config-conventional` (regras padrão: tipos `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`; header/body/footer com limite de 100 caracteres; sem ponto final no subject etc.).
- **Hook:** `commit-msg` no `lefthook.yml` executando `bunx commitlint --edit {1}`; o hook `pre-commit` existente (lint-staged) permanece inalterado.
- **Sem mudança no fluxo atual:** commitlint valida apenas a mensagem; não cria commit nem altera hooks de lint/format.
- **Mensagens em pt-BR** são aceitas como subject/body; apenas o prefixo convencional é obrigatório.

## Tarefas

- [x] **T1 — Instalar e configurar commitlint** (cobre mensagens de commit válidas/inválidas)
  - Ação: adicionar `@commitlint/cli` e `@commitlint/config-conventional` `21.3.0` em `devDependencies`; criar `commitlint.config.mjs`.
  - Teste/verificação: `bun install`; `bunx commitlint` aceitando `feat: ...` e rejeitando `mensagem sem padrão`.

- [x] **T2 — Integrar ao Lefthook**
  - Ação: adicionar hook `commit-msg` em `lefthook.yml` rodando `bunx commitlint --edit {1}`; reinstalar hooks com `bunx lefthook install`.
  - Teste/verificação: simular o hook com arquivo de mensagem válido (saída 0) e inválido (saída diferente de 0 e mensagem de erro do commitlint).

- [x] **T3 — Atualizar documentação**
  - Ação: refletir commitlint/Conventional Commits em `.docs/DEVELOPMENT.md`, `.docs/QA.md`, `.docs/ARCHITECTURE.md`, `.docs/AGENTS.md` e `README.md`.
  - Teste/verificação: revisão e `rg` por referências ao hook.

- [x] **T4 — QA final e ADR**
  - Ação: rodar gate (`codes:fix`, `lint`, `types:check`, `build`, `test`); registrar decisão em `.adrs/0002-commitlint.md`; concluir checklist.
  - Teste/verificação: comandos com saída 0 e testes de mensagens válidas/inválidas repetidos.

## QA e verificação manual

- `bun install`
- `bunx lefthook install`
- Teste válido: `feat: adiciona validação de commits` → commitlint e hook `commit-msg` saem com 0.
- Teste inválido: `mensagem invalida` → commitlint e hook `commit-msg` falham com erro de `subject`/`type`.
- `bun run codes:fix`, `bun run lint`, `bun run types:check`, `bun run build`, `bun run test`.

## Resultado

- `@commitlint/cli@21.3.0` e `@commitlint/config-conventional@21.3.0` instalados; `bun install` sincronizou os hooks `pre-commit` e `commit-msg`.
- `commitlint.config.mjs` criado e `commitlint` validado por stdin: `feat: adiciona validação de commits` → exit 0; `mensagem invalida` → exit 1 (`subject-empty`, `type-empty`).
- Hook instalado validado com `git hook run commit-msg -- <arquivo>`: mensagem válida → exit 0; inválida → exit 1.
- Documentação e ADR `.adrs/0002-commitlint.md` atualizados.

## Riscos

- Falta de config na raiz ou caminho errado do hook pode fazer o commitlint ignorar regras; validar com `bunx commitlint --print-config` ou testes de mensagens.
- No Windows, `{1}` do Lefthook deve ser repassado corretamente pelo hook gerado; validar executando o hook instalado (`.git/hooks/commit-msg <arquivo>`).
- Mensagens existentes com padrão antigo passam a ser rejeitadas em commits novos (comportamento esperado).
