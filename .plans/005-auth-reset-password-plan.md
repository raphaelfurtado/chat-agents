# Plano de Implementação — Auth: redefinir senha

- **Spec:** `./.specs/005-auth-reset-password.md`
- **Data:** 2026-12-18
- **Status:** concluído

## Resumo

Fecha o fluxo de recuperação de acesso: `POST /api/v1/auth/reset-password` troca a senha a partir do token de reset da `004` (consumindo o token e revogando todas as sessões numa única transação Drizzle), envia o e-mail de sucesso e a página `/auth/reset-password` leva a pessoa a `/auth/sign-in` com a confirmação de senha alterada.

## Contexto e premissas

- Premissas herdadas da spec: revoga todas as sessões; sem sign-in automático; falha no e-mail de sucesso não desfaz a troca; CA-06 no Playwright com a API interceptada por `page.route`; regras de token/senha/sessão por Supertest + PGlite.
- Estado atual: porta `PasswordResetTokenRepository` (004) com `findValidByHash`/`markAsUsed` fora de transação; helper `revokeActiveSessions(tx, userId, now)` (003); `PasswordHasher` bcrypt; regra de senha da 001 = mínimo 8 caracteres e máximo 72 bytes (`password-policy.ts`).
- Premissas assumidas nesta execução (sem consultar o usuário, opção mais conservadora):
  - **Limite superior da senha:** a nova senha segue a regra completa da 001 (8 caracteres a 72 bytes, limite do bcrypt), não os 1024 do sign-in, para que toda senha gravada seja inteiramente considerada pelo bcrypt.
  - **Token ausente ou não-string** responde `400` de validação (`errors.token`), como a confirmação de conta; token desconhecido/expirado/usado responde `400 { message: "This password reset link is invalid or has expired." }`.
  - **Pré-checagem barata:** o caso de uso consulta `findValidByHash` antes do bcrypt (evita gastar hash com links inválidos); a transação revalida e consome o token de forma atômica (`UPDATE ... WHERE used_at IS NULL AND expires_at > now RETURNING`).
  - **E-mail de sucesso aguardado** (com `catch`) antes do `200`, como diz a spec ("depois envia o e-mail de sucesso e responde 200"); não há risco de enumeração aqui.
  - **Confirmação no sign-in** via `state` do `navigate` (`{ passwordReset: true }`), exibida num `<output>` (status). Ao recarregar a página a mensagem pode sumir ou persistir conforme o histórico do navegador; aceitável.
  - **Cache de sessão:** ao concluir o reset, o app remove a query `["session"]` (as sessões foram revogadas), para o `AuthLayout` do sign-in não redirecionar com dado velho.

## Decisões arquiteturais

| ID    | Decisão                                                                                                                                                              | Alternativas consideradas                                                   | Consequências                                                       | ADR                                       |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------- |
| DA-01 | Novo método `resetPassword({ tokenHash, passwordHash, now })` na porta `PasswordResetTokenRepository`: consome o token, troca o hash e revoga sessões numa transação | `findValidByHash` + `markAsUsed` + `revokeAllForUser` em chamadas separadas | Atomicidade exigida pela spec; uso único garantido sob concorrência | `./.adrs/0008-005-auth-reset-password.md` |
| DA-02 | Endpoint no `PasswordResetController` existente                                                                                                                      | Novo controller                                                             | Agrupa forgot/reset                                                 | idem                                      |
| DA-03 | Schema zod de senha nova compartilhado (`interface/new-password.schema.ts` na API, `newPasswordSchema` no app)                                                       | Duplicar as regras                                                          | Sign-up e reset seguem a mesma regra                                | idem                                      |

## Estratégia de testes

- API (Vitest + Supertest + PGlite): `apps/api/src/modules/auth/reset-password.spec.ts` (CA-01 a CA-05) e teste do template do e-mail.
- App (Vitest + Testing Library): `reset-password-page.test.tsx`, caso novo em `sign-in-page.test.tsx`.
- E2E (Playwright, API via `page.route`): `apps/app/e2e/reset-password.spec.ts` (forgot → link → reset → sign-in; senhas diferentes; token inválido; mobile).
- Nenhuma ferramenta nova.

## Tarefas (fatias verticais)

- [x] **T1 — API: validação do corpo** (CA-02) — `reset-password.request.ts`, `new-password.schema.ts`; sign-up passa a reutilizar o schema.
- [x] **T2 — API: troca atômica** (CA-01, CA-03, CA-04) — `resetPassword` na porta e na implementação Drizzle; `ResetPasswordUseCase`; rota no controller; logs.
- [x] **T3 — API: e-mail de sucesso** (CA-05) — `password-changed-email.ts`, falha logada.
- [x] **T4 — App: página `/auth/reset-password`** (CA-06) — schema, página, rota, testes.
- [x] **T5 — App: confirmação no sign-in** (CA-06) — `state` do navigate + `<output>`.
- [x] **T6 — E2E Playwright** (CA-06).
- [x] **T7 — Docs, QA, ADR, commit** (CA-07).

## Rastreabilidade dos critérios de aceite

| Critério | Tarefa(s) | Verificação                                                                           |
| -------- | --------- | ------------------------------------------------------------------------------------- |
| CA-01    | T2        | `reset-password.spec.ts` (200, sign-in só com a nova senha, token usado)              |
| CA-02    | T1        | `reset-password.spec.ts` (`it.each` de 400) + testes da página                        |
| CA-03    | T2        | `reset-password.spec.ts` (inexistente, expirado, usado)                               |
| CA-04    | T2        | `reset-password.spec.ts` (sessão anterior → 401)                                      |
| CA-05    | T3        | `reset-password.spec.ts` com `EmailService` falso + Mailtrap manual                   |
| CA-06    | T4–T6     | `reset-password-page.test.tsx`, `sign-in-page.test.tsx`, `e2e/reset-password.spec.ts` |
| CA-07    | T7        | Gate de `.docs/QA.md`                                                                 |

## Bibliotecas a instalar

- Nenhuma.

## QA e verificação manual

- Automático: `bun run codes:fix`, `bun run lint`, `bun run types:check`, `bun run build`, `bun run test`, `APP_PORT=5184 PORT=3014 bun run test:e2e`.
- Manual: pedir reset em `/auth/forgot-password`, abrir o link da inbox do Mailtrap, trocar a senha, conferir o e-mail de sucesso, o redirecionamento com a mensagem, o sign-in com a nova senha (e falha com a antiga), reabrir o link (erro com link para forgot-password) e uma sessão aberta em outro navegador caindo.

## Riscos e pontos em aberto

- Corrida residual: um sign-in que verificou a senha antiga antes do commit do reset pode criar sessão logo depois. Janela de milissegundos; registrada no ADR.
- Sem rate limiting (fora de escopo).
