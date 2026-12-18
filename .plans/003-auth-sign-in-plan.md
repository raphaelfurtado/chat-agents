# Plano de Implementação — Sign-in, sessão única e sign-out

- **Spec:** `./.specs/003-auth-sign-in.md`
- **Data:** 2026-12-18
- **Status:** concluído

## Resumo

Adiciona `POST /api/v1/auth/sign-in` (e-mail + senha, `401` genérico, `403` para conta não confirmada), a regra de sessão única (criar sessão revoga as ativas anteriores, inclusive na confirmação de conta), o e-mail de nova sessão, `POST /api/v1/auth/sign-out`, a página `/auth/sign-in`, o botão "Sign out" na área privada e o redirecionamento de pessoas autenticadas de `/auth/*` para `/app`.

## Contexto e premissas

- Herdado da `002` (ADR 0005): `sessions`, `SessionRepository.findActive`, `insertSession(tx, …)`, `SessionGuard`, `@CurrentSession()`, cookie `session` (`interface/session-cookie.ts`).
- Premissas da auditoria do orquestrador (registradas na spec): link "Forgot password?" → `/auth/forgot-password`; CA-06/CA-07 no Playwright com `page.route`; sessão via Supertest + PGlite; exceções do redirecionamento: `/auth/confirm-account` e `/auth/reset-password`.
- Auditoria `feature-concept` (subagent, sem perguntas ao usuário): spec validada, sem lacunas bloqueantes. Premissas não bloqueantes adotadas:
  - Validação do corpo: `email` obrigatório (trim + lowercase, até 254) e `password` obrigatório (até 1024); sem checagem de formato de e-mail no sign-in (e-mail malformado só não encontra conta → `401`).
  - Mensagens: `401` → `"Invalid email or password"`; `403` → `"Confirm your email address before signing in. Check your inbox for the confirmation link."`.
  - Anti-enumeração por tempo: e-mail inexistente também roda `bcrypt.compare` contra um hash fixo.
  - A senha é verificada antes do estado de confirmação: conta não confirmada com senha errada → `401`.
  - Sessão única garantida com `SELECT ... FOR UPDATE` na linha do usuário antes de revogar + inserir, na mesma transação (dois sign-ins concorrentes não deixam duas sessões ativas). Sem migração nova.
  - Revogar = `revoked_at = now` em todas as sessões não revogadas da pessoa.
  - E-mail de nova sessão: assunto `"New sign-in to your chat-agents account"`, data/hora em UTC e user agent (truncado em 256 caracteres; `"Unknown device"` quando ausente); envio fora do caminho da requisição, falha só logada.
  - Sign-out: `204` com `Set-Cookie` que expira o cookie (`Max-Age=0`); no app, `401` no sign-out também conta como saído.
  - Redirecionamento de `/auth/*`: o `AuthLayout` consulta a sessão (mesma query `["session"]`) sem bloquear a renderização; se a sessão for válida, `<Navigate to="/app">`. Lista de isentos exportada (`SESSION_EXEMPT_AUTH_PATHS`).
  - A página de sign-up ganha o link "Already have an account? Sign in" (mudança mínima de navegação).

## Decisões arquiteturais

| ID    | Decisão                                                                                                           | Alternativas                           | Consequências                               | ADR                                |
| ----- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------- | ---------------------------------- |
| DA-01 | Sessão única: helper `startExclusiveSession(tx, …)` trava o usuário (`FOR UPDATE`), revoga ativas e insere a nova | Índice único parcial; só revogar       | Atômico e serializado sem migração          | `./.adrs/0006-003-auth-sign-in.md` |
| DA-02 | `SessionRepository` ganha `start`, `revoke` e `revokeAllForUser` (contrato para a `005`)                          | Repositório novo                       | Um ponto só para o ciclo de vida da sessão  | idem                               |
| DA-03 | `PasswordHasher.verify` + hash fixo para e-mail inexistente                                                       | Retornar cedo                          | Tempo de resposta semelhante nos dois casos | idem                               |
| DA-04 | App: redirecionamento de autenticados no `AuthLayout`, com lista de caminhos isentos                              | Loader do react-router; guard por rota | Reaproveita o cache `["session"]`           | idem                               |

## Estratégia de testes

- API (`src/modules/auth/sign-in.spec.ts`, Supertest + PGlite + `EmailService` falso): CA-01..CA-05, confirmação de conta revogando sessão anterior, validação 400, falha de e-mail não bloqueia; `session-cookie.spec.ts` para o cookie de limpeza; unidade do e-mail de nova sessão.
- App (Vitest + Testing Library): página de sign-in (campos, validação, 401/403 em alerta, sucesso → `/app`, links), sign-out no `AppLayout`, redirecionamento de autenticados em `/auth/sign-in` e `/auth/sign-up`, isenção de `/auth/confirm-account`.
- Playwright (`e2e/sign-in.spec.ts`, `page.route`): sign-in → `/app`; erro acessível; sign-out → `/auth/sign-in`; autenticado em `/auth/sign-in`/`/auth/sign-up` → `/app`; mobile sem scroll horizontal.

## Tarefas (fatias verticais)

- [x] **T1 — Sessão única no repositório** (CA-03): `startExclusiveSession`, `revokeActiveSessions`, `SessionRepository.start/revoke/revokeAllForUser`; confirmação de conta passa a usar a sessão exclusiva.
- [x] **T2 — `POST /api/v1/auth/sign-in`** (CA-01, CA-02, CA-04): `PasswordHasher.verify`, `UserRepository.findCredentialsByEmail`, `SignInUseCase`, e-mail de nova sessão, controller, logs.
- [x] **T3 — `POST /api/v1/auth/sign-out`** (CA-05): `clearSessionCookie`, handler protegido.
- [x] **T4 — Página `/auth/sign-in`** (CA-06).
- [x] **T5 — Sign out na área privada** (CA-06).
- [x] **T6 — Redirecionamento de autenticados em `/auth/*`** (CA-07) + ajuste dos testes existentes de páginas `/auth/*` (mock de fetch por URL).
- [x] **T7 — E2E Playwright** (CA-06, CA-07).
- [x] **T8 — Docs, ADR 0006, QA completo** (CA-08).

## Rastreabilidade

| Critério | Tarefas | Verificação                                                       |
| -------- | ------- | ----------------------------------------------------------------- |
| CA-01    | T2      | `sign-in.spec.ts`                                                 |
| CA-02    | T2      | `sign-in.spec.ts`                                                 |
| CA-03    | T1, T2  | `sign-in.spec.ts` (dois cookies) + confirmação                    |
| CA-04    | T2      | `sign-in.spec.ts` (EmailService falso) + Mailtrap manual          |
| CA-05    | T3      | `sign-in.spec.ts`                                                 |
| CA-06    | T4, T5  | `sign-in-page.test.tsx`, `routes.test.tsx`, `e2e/sign-in.spec.ts` |
| CA-07    | T6      | `routes.test.tsx`, `e2e/sign-in.spec.ts`                          |
| CA-08    | T8      | gate de `QA.md`                                                   |

## Bibliotecas a instalar

- Nenhuma.

## QA e verificação manual

- `bun run codes:fix`, `bun run lint`, `bun run types:check`, `bun run build`, `bun run test`, `APP_PORT=5182 PORT=3012 bun run test:e2e`.
- Manual: com infra e `bun run dev`, entrar em `/auth/sign-in`, ver o e-mail de nova sessão no Mailtrap, entrar de novo em outro navegador e ver o primeiro cair em `/auth/sign-in` ao recarregar; "Sign out" → `/auth/sign-in`.

## Riscos

- `AuthModule`, `routes.tsx`, `AuthLayout`, `AppLayout` e os testes de páginas `/auth/*` são compartilhados com a `005`.
