# Plano: skill e agent `code-reviewr`

## Objetivo

Revisar um PR do GitHub a partir do link, com comentários inline em Conventional Comments, um comentário geral e um veredito: request changes se houver um `issue` ou `blocking`; do contrário, approve.

## Premissas

- O nome segue o pedido: `code-reviewr`, na skill e no agent.
- Comentários em pt-BR, com rótulos em inglês.
- Chamar a skill autoriza publicar a revisão naquele PR, mas não merge nem push.
- O código do PR não é executado, porque pode vir de terceiros.

## Tarefas

- [x] Agent `.claude/agents/code-reviewr.md`: critérios e limites da análise.
- [x] Skill `.claude/skills/code-reviewr/SKILL.md` e `references/review-format.md`.
- [x] Script `scripts/review.mjs` (`prepare`, `publish`, `cleanup`) com testes em `review.test.mjs`.
- [x] ADR 0014 e atualização de `.docs/AGENTS.md` e `.docs/ARCHITECTURE.md`.
- [x] Ensaio com `--dry-run` no PR #1, sem publicar.
