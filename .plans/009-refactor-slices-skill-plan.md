# Plano de Implementação — Skill `refactor-slices`

- **Spec:** não há; pedido direto
- **Data:** 2026-12-22
- **Status:** concluído

## Resumo

Criar a skill que encontra slices da API fora do padrão (hexagonal, um use case por fluxo, um request handler por endpoint, relação 1:1) e as refatora com seis agentes em sequência: auditoria, plano, execução, QA, commit/push e PR.

## Premissas

- Vale para `apps/api/src/modules/*`, exceto `shared`. O app React fica de fora.
- A regra 1:1 não tem exceção, nem para `GET /health` e `GET /auth/session`.
- Rodar a skill autoriza commit, push e PR, nunca merge.

## Tarefas

1. `SKILL.md`, padrão arquitetural e prompts dos agentes.
2. `check-slices.mjs`, testado com uma slice conforme e com cada tipo de violação.
3. Padrão registrado em `.docs/DEVELOPMENT.md` e ADR 0012.

## Fora do escopo

- Executar a refatoração de `auth` e `health`.
