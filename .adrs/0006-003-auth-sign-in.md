# ADR 0006 — Sign-in, sessão única e sign-out

- **Data:** 2026-12-18
- **Status:** aceito
- **Spec relacionada:** `./.specs/003-auth-sign-in.md`

## Contexto

A spec `003-auth-sign-in` permite que pessoas com conta confirmada entrem com e-mail e senha, exige **uma única sessão válida por pessoa** (a última vence, inclusive a criada na confirmação de conta), um e-mail a cada nova sessão, o sign-out e o redirecionamento de quem já tem sessão para fora de `/auth/*`. Ela reaproveita a sessão opaca em cookie da `002` (ADR 0005), e a `005` (reset de senha) vai precisar revogar sessões.

## Decisão

1. **Sessão única serializada no banco.** `startExclusiveSession(tx, session, now)` (em `infrastructure/drizzle-session.repository.ts`) roda dentro de uma transação: `SELECT ... FOR UPDATE` na linha do usuário, `UPDATE sessions SET revoked_at = now WHERE user_id = ? AND revoked_at IS NULL` e a inserção da nova sessão. O lock impede que dois sign-ins concorrentes deixem duas sessões ativas. A confirmação de conta (`DrizzleAccountConfirmationRepository`) passou a usar o mesmo helper. Sem migração nova.
2. **Contrato de sessão para as próximas specs.** A porta `SessionRepository` ganhou `start(session, now)` → `{ sessionId, revokedCount }`, `revoke(sessionId, now)` e `revokeAllForUser(userId, now)` → quantidade revogada. Para revogar dentro da transação de outro repositório, há `revokeActiveSessions(tx, userId, now)` e `startExclusiveSession(tx, …)`.
3. **`POST /api/v1/auth/sign-in`** (`SignInController` + `SignInUseCase`): corpo `{ email, password }` validado por zod (obrigatórios; e-mail trim + lowercase, sem checagem de formato). E-mail inexistente ou senha errada → `401 { statusCode, message: "Invalid email or password" }`; conta não confirmada com senha certa → `403` com orientação para confirmar o e-mail; sucesso → `200` com `{ id, firstName, lastName, email }` e o cookie `session`. A senha é sempre verificada (`PasswordHasher.verify`), inclusive contra um hash bcrypt fixo quando o e-mail não existe, para o tempo de resposta não revelar contas.
4. **E-mail de nova sessão** (`application/new-session-email.ts`, categoria `new-session`): data/hora em UTC e user agent (truncado em 256 caracteres, escapado no HTML). Enviado fora do caminho da requisição; falha só gera log `auth.sign_in.new_session_email_failed`.
5. **`POST /api/v1/auth/sign-out`** (protegido pelo `SessionGuard`): revoga a sessão atual, responde `204` e expira o cookie com `clearSessionCookie()` (`Max-Age=0`, mesmos atributos do cookie original).
6. **App.** Página `/auth/sign-in` (grava a pessoa no cache `["session"]` e vai para `/app`; `401`/`403` mostram a mensagem da API em `role="alert"`). O `AuthLayout` consulta a sessão sem bloquear a renderização e manda quem tem sessão para `/app`, exceto em `SESSION_REDIRECT_EXEMPT_PATHS` (`/auth/confirm-account`, `/auth/reset-password`, em `features/auth/session/session.ts`). O botão "Sign out" do `AppLayout` remove a query `["session"]` antes de navegar para `/auth/sign-in` (senão o cache mandaria a pessoa de volta para `/app`); `401` no sign-out conta como saída.
7. **Logs:** `auth.sign_in.succeeded`, `auth.sign_in.failed` (`reason: invalid_credentials | unconfirmed`), `auth.session.created`, `auth.session.revoked` (`reason: new_session`, `count`), `auth.sign_out`; nunca senha ou token.

## Alternativas consideradas

- **Índice único parcial `sessions(user_id) WHERE revoked_at IS NULL`:** garantia no schema, mas sign-ins concorrentes falhariam com erro de violação (500) em vez de serializar, e exigiria migração. Descartado em favor do `FOR UPDATE`.
- **Só revogar e inserir, sem lock:** abre corrida entre sign-ins simultâneos.
- **Retornar cedo para e-mail inexistente:** mais rápido, mas permite enumerar contas pelo tempo.
- **Bloquear a renderização de `/auth/*` até a checagem de sessão:** evita um piscar para quem já tem sessão, mas atrasa todas as visitas sem sessão (o caso comum).
- **Guard por rota no react-router (loader):** mesma razão da ADR 0005; o TanStack Query já compartilha o cache da sessão.

## Consequências

- **Positivas:**
  - nenhuma biblioteca nova e nenhuma migração;
  - a `005` revoga sessões com `revokeAllForUser` (ou `revokeActiveSessions(tx, …)` na própria transação) e só precisa garantir que `/auth/reset-password` siga na lista de isentos;
  - a regra de sessão única fica num ponto só.
- **Negativas/riscos:**
  - cada sign-in custa um bcrypt (cost 12), inclusive para e-mails inexistentes; sem rate limiting (fora do escopo);
  - quem já tem sessão vê a página de `/auth/*` por um instante antes do redirecionamento;
  - os testes de páginas `/auth/*` precisam responder à checagem de sessão (`src/test/mock-api.ts`; nos E2E, `page.route` para `/api/v1/auth/session`).
- **Impacto em documentação, código, testes ou operação:**
  - `.docs/ARCHITECTURE.md`, `AGENTS.md`, `DEVELOPMENT.md` e `QA.md` atualizados;
  - testes: `sign-in.spec.ts` (Supertest + PGlite), `new-session-email.spec.ts`, `session-cookie.spec.ts`, `sign-in-page.test.tsx`, `routes.test.tsx`, `session-exempt-paths.test.ts` e `e2e/sign-in.spec.ts`.
