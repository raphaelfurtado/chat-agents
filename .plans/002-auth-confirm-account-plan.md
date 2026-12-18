# Plano de Implementação — Confirmação de conta e sessão

- **Spec:** `./.specs/002-auth-confirm-account.md`
- **Data:** 2026-12-18
- **Status:** concluído

## Resumo

Fecha o ciclo do cadastro: o link do e-mail abre `/auth/confirm-account?token=...`, a página chama `POST /api/v1/auth/confirm-account`, a API confirma a conta, consome o token e cria uma sessão (cookie `httpOnly` com token opaco guardado como hash) numa única transação. Nasce a infraestrutura de sessão reutilizável (tabela `sessions`, `SessionRepository`, `SessionGuard`, `GET /api/v1/auth/session`) e a área privada `/app/*` com proteção de rota e home.

## Contexto e premissas

- Premissas herdadas da spec (auditoria do orquestrador): cookie same-origin via proxy do Vite, sem CORS; `Secure` com `NODE_ENV=production`; sessão de 7 dias sem sliding; CA-04 no Playwright com `page.route`; guard e repositório exportados pelo `AuthModule`.
- Auditoria `feature-concept` (sem perguntas ao usuário, rodando como subagent): spec validada, sem lacunas bloqueantes. Premissas não bloqueantes adotadas:
  - Resposta de `confirm-account` e de `session` é o objeto plano `{ id, firstName, lastName, email }`.
  - `400` de token inválido: `{ statusCode: 400, message: "This confirmation link is invalid or has expired." }`. Corpo sem `token` (ou vazio) também é `400` via `ZodValidationPipe`.
  - Cookie `session`, `Path=/`, `HttpOnly`, `SameSite=Lax`, `Max-Age` de 7 dias; lido do header `Cookie` sem nova dependência (sem `cookie-parser`).
  - Página sem `token` na URL mostra o erro direto, sem chamar a API. Falha que não seja `400` (rede/5xx) mostra mensagem de falha temporária com o mesmo link para `/auth/sign-up`.
  - A chamada de confirmação dispara uma única vez mesmo com o `StrictMode` (guarda por `ref`), senão a segunda chamada consumiria um token já usado.
  - Área privada: `401` → `<Navigate to="/auth/sign-in">`; outros erros → alerta com botão "Try again" (não manda a pessoa para o sign-in por falha de rede).
  - `/auth/sign-in` ainda não existe (spec 003): até lá o redirecionamento cai no 404.
- Restrições: para reduzir conflitos com a spec 004 (paralela), o schema `sessions` fica em arquivo próprio (`session.schema.ts`), e os endpoints em controllers próprios (`confirm-account.controller.ts`, `session.controller.ts`), em vez de editar `auth.schema.ts`/`auth.controller.ts`.

## Decisões arquiteturais

| ID    | Decisão                                                                                                                                  | Alternativas consideradas          | Consequências                                   | ADR                                        |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------- | ------------------------------------------ |
| DA-01 | Sessão opaca em cookie `httpOnly`, token SHA-256 em `sessions`, 7 dias, revogável por `revoked_at`                                       | JWT; `express-session`             | Revogação imediata; uma consulta por requisição | `./.adrs/0005-002-auth-confirm-account.md` |
| DA-02 | Confirmação atômica: `UPDATE ... WHERE used_at IS NULL AND expires_at > now RETURNING` + confirma usuário + insere sessão numa transação | Ler e depois atualizar             | Uso único mesmo com cliques concorrentes        | idem                                       |
| DA-03 | `SessionGuard` + `@CurrentUser()` exportados pelo `AuthModule`; cookie lido/escrito por helper próprio                                   | `cookie-parser` + `@types/express` | Nenhuma dependência nova                        | idem                                       |
| DA-04 | App: `RequireSession` (TanStack Query `["session"]`) no layout `/app/*`; `/` → `/app`                                                    | Loader do react-router             | Cache da sessão compartilhado com a home        | idem                                       |

## Estratégia de testes

- API (Vitest + Supertest + PGlite, `src/modules/auth/confirm-account.spec.ts`): CA-01, CA-02 (inexistente, expirado, usado, corpo inválido), CA-03 (cookie válido, sem cookie, cookie desconhecido, expirada, revogada). Unidade do helper de cookie.
- App (Vitest + Testing Library): página de confirmação (loading, sucesso → `/app`, `400`, sem token, falha genérica — CA-05), rotas privadas (sem sessão → `/auth/sign-in`, com sessão → home com saudação — CA-06), `/` → `/app`.
- Playwright (`e2e/confirm-account.spec.ts`, API via `page.route`): link → `/app` com saudação (CA-04); link inválido; `/app` sem sessão → `/auth/sign-in` (CA-06).

## Tarefas (fatias verticais)

- [x] **T1 — Schema e migração `sessions`** (CA-01, CA-03): `session.schema.ts`, `bun run db:generate`.
- [x] **T2 — `POST /api/v1/auth/confirm-account`** (CA-01, CA-02): domínio `session-token.ts`, porta `AccountConfirmationRepository`, `DrizzleAccountConfirmationRepository`, `ConfirmAccountUseCase`, controller, cookie, logs.
- [x] **T3 — Guard e `GET /api/v1/auth/session`** (CA-03): `SessionRepository`, `DrizzleSessionRepository`, `SessionGuard`, `@CurrentUser()`, exports do módulo.
- [x] **T4 — Página `/auth/confirm-account`** (CA-04, CA-05).
- [x] **T5 — Área privada `/app/*` + home + `/` → `/app`** (CA-04, CA-06).
- [x] **T6 — E2E Playwright** (CA-04, CA-06) e ajuste do E2E de sign-up (`/` não leva mais ao sign-up).
- [x] **T7 — Docs (`ARCHITECTURE`, `QA`, `AGENTS`), ADR 0005, QA completo** (CA-07).

## Rastreabilidade dos critérios de aceite

| Critério | Tarefa(s) | Verificação                                                     |
| -------- | --------- | --------------------------------------------------------------- |
| CA-01    | T1, T2    | `confirm-account.spec.ts` (Supertest + consulta PGlite)         |
| CA-02    | T2        | `confirm-account.spec.ts`                                       |
| CA-03    | T3        | `confirm-account.spec.ts` (bloco `GET /api/v1/auth/session`)    |
| CA-04    | T4–T6     | `e2e/confirm-account.spec.ts`                                   |
| CA-05    | T4        | `confirm-account-page.test.tsx`                                 |
| CA-06    | T5, T6    | `routes.test.tsx`, `e2e/confirm-account.spec.ts`                |
| CA-07    | T7        | `codes:fix`, `lint`, `types:check`, `build`, `test`, `test:e2e` |

## Bibliotecas a instalar

- Nenhuma.

## QA e verificação manual

- Comandos: `bun run codes:fix`, `bun run lint`, `bun run types:check`, `bun run build`, `bun run test`, `bun run test:e2e` (E2E do app com `APP_PORT=5181`).
- Manual: `bun run infra:up`, `bun run db:migrate`, `bun run dev`; cadastrar, abrir o link do Mailtrap, ver `/app` com saudação; conferir cookie `session` `HttpOnly` no DevTools; reabrir o link → erro; apagar o cookie e abrir `/app` → `/auth/sign-in`.

## Riscos e pontos em aberto

- Migração e `meta/_journal.json` gerados em paralelo com a spec 004: o orquestrador resolve o journal na integração.
- `/auth/sign-in` cai no 404 até a spec 003.
- `AuthModule`/`routes.tsx` recebem edições aditivas também feitas por outras specs.
