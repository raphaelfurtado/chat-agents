# ADR 0005 — Confirmação de conta, sessão por cookie e área privada

- **Data:** 2026-12-18
- **Status:** aceito
- **Spec relacionada:** `./.specs/002-auth-confirm-account.md`

## Contexto

A spec `002-auth-confirm-account` fecha o cadastro: o link do e-mail (`/auth/confirm-account?token=...`) precisa confirmar a conta, criar uma sessão e levar a pessoa à home `/app`. É a primeira fatia com sessão, e as specs `003` (sign-in com sessão única) e `005` (reset de senha) vão reutilizá-la e precisam revogar sessões. O app usa o proxy do Vite para `/api` (ADR 0004), então app e API compartilham a origem no desenvolvimento.

## Decisão

1. **Sessão opaca em cookie.** Tabela `sessions` (`id`, `user_id` → `users` com `ON DELETE CASCADE`, `token_hash` único, `created_at`, `expires_at`, `revoked_at`; RLS ativo, sem políticas), em `modules/auth/infrastructure/session.schema.ts`. O token é `randomBytes(32)` em base64url, guardado só como SHA-256. Validade fixa de 7 dias, sem renovação deslizante.
2. **Cookie** `session=<token>; Path=/; Max-Age=604800; Expires=...; HttpOnly; SameSite=Lax`, com `Secure` quando `NODE_ENV=production`. Escrito e lido por `interface/session-cookie.ts` (sem `cookie-parser`). Same-origin pelo proxy do Vite; sem CORS com credenciais.
3. **Confirmação atômica.** `POST /api/v1/auth/confirm-account` (`{ token }`) roda numa transação Drizzle: `UPDATE account_confirmation_tokens SET used_at = now WHERE token_hash = ? AND used_at IS NULL AND expires_at > now RETURNING user_id`, depois `users.confirmed_at = coalesce(confirmed_at, now)` e a inserção da sessão. Sem linha atualizada → `400` com `"This confirmation link is invalid or has expired."` e nada muda. O `UPDATE` condicional garante uso único mesmo com dois cliques concorrentes. Respostas `200` trazem `{ id, firstName, lastName, email }`.
4. **Reuso pelas próximas specs.** O `AuthModule` exporta `SessionGuard` (`401` sem cookie, ou com sessão desconhecida, expirada ou revogada) e a porta `SessionRepository` (`findActive`). O decorator `@CurrentSession()` entrega a sessão resolvida. `insertSession(executor, ...)` permite criar sessão dentro da transação de outro repositório (uso previsto na `003`). `GET /api/v1/auth/session` é o primeiro endpoint protegido. Os endpoints novos ficam em controllers próprios (`ConfirmAccountController`, `SessionController`).
5. **App.** `/auth/confirm-account` chama a API uma única vez (guarda por `ref`, pois o `StrictMode` executa efeitos duas vezes e o token é de uso único), grava a pessoa no cache `["session"]` do TanStack Query e navega para `/app`. O `AppLayout` de `/app/*` consulta `GET /api/v1/auth/session`: `401` → `/auth/sign-in`; outras falhas → alerta com "Try again". `/` passa a levar a `/app`. O `QueryClient` padrão (`lib/query-client.ts`) não repete respostas 4xx.

## Alternativas consideradas

- **JWT em cookie:** dispensa consulta ao banco, mas não permite revogação imediata (necessária para a sessão única e o reset). Descartado.
- **`express-session`/`cookie-parser`:** dependências a mais para um cookie só, e o store do `express-session` não segue o padrão de repositórios Drizzle. Descartado.
- **`GET` direto na API com redirect:** pré-visualizadores de link de clientes de e-mail consumiriam o token. Mantido o `POST` disparado pela página.
- **Ler o token e depois atualizar (duas consultas):** abre corrida entre cliques concorrentes. Substituído pelo `UPDATE ... RETURNING` condicional.
- **CORS com credenciais:** desnecessário com o proxy same-origin; reavaliar no deploy.
- **Loader do react-router para proteger `/app/*`:** funcionaria, mas o TanStack Query já dá cache, retry e compartilhamento do dado com a home e com a página de confirmação.

## Consequências

- **Positivas:**
  - o token nunca é exposto ao JavaScript nem guardado em texto puro;
  - a revogação é imediata (`revoked_at`);
  - as specs `003` e `005` reutilizam guard, repositório e cookie sem nova decisão;
  - não entra nenhuma biblioteca nova.
- **Negativas/riscos:**
  - cada requisição autenticada faz uma consulta (`sessions` ⨝ `users`, pelo índice único de `token_hash`);
  - sessões expiradas ou revogadas ficam na tabela até existir uma limpeza (fora do escopo);
  - `/auth/sign-in` só existe a partir da `003`; até lá o redirecionamento cai no 404;
  - em produção, o app precisa servir `/api` na mesma origem (proxy reverso) para o cookie `SameSite=Lax` funcionar como no desenvolvimento.
- **Impacto em documentação, código, testes ou operação:**
  - nova migração `supabase/migrations/*_create_sessions.sql` (+ snapshot e `_journal.json`), aplicada com `bun run db:migrate`;
  - `.docs/ARCHITECTURE.md`, `AGENTS.md`, `DEVELOPMENT.md` e `QA.md` atualizados;
  - testes: `confirm-account.spec.ts` (Supertest + PGlite), `session-cookie.spec.ts`, testes de rotas e da página no app, e `e2e/confirm-account.spec.ts`.
