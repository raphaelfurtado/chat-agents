# Plano de Implementação — Auth: Esqueci a senha

- **Spec:** `./.specs/004-auth-forgot-password.md`
- **Data:** 2026-12-18
- **Status:** concluído

## Resumo

Permitir que a pessoa peça um link de redefinição de senha informando o e-mail, sem revelar se o e-mail está cadastrado: endpoint `POST /api/v1/auth/forgot-password` (sempre `202` com corpo neutro para e-mail válido), tabela `password_reset_tokens` (hash SHA-256, 1h, uso único, novo pedido invalida os anteriores), e-mail en-US com link `<APP_URL>/auth/reset-password?token=<token>` e página pública `/auth/forgot-password`.

## Contexto e premissas

- Herdadas da spec e da auditoria do orquestrador:
  - Resposta `202` neutra; e-mail de reset disparado sem `await` (falha só logada); a resposta sai após o mesmo caminho de validação + consulta nos dois casos.
  - Contas não confirmadas também podem pedir reset.
  - `/auth/sign-in` ainda não existe (spec 003): o link "Back to sign in" aponta para `/auth/sign-in` mesmo assim.
  - Roda em paralelo com a 002, que também gera migração Drizzle; o orquestrador resolve o journal na integração.
  - A 005 reutilizará o repositório de tokens de reset (buscar por hash válido, marcar como usado).
- Premissas assumidas nesta execução (sem consulta ao usuário, conservadoras):
  - **Invalidação = exclusão** dos tokens anteriores não usados da pessoa, na mesma transação da criação do novo token (menos dados sensíveis retidos; nenhum estado "revogado" extra para a 005 tratar).
  - A consulta do e-mail usa `lower(email)` (índice único `users_email_lower_key`), com o e-mail normalizado (`trim` + minúsculas) pelo schema zod, igual ao sign-up.
  - Mensagem da API: `"If an account exists for this email, you will receive a password reset link shortly."`; mensagem da página: `"If an account exists for this email, you will receive a reset link."` (texto da spec).
  - Logs não incluem e-mail nem token (só `userId` quando existe).
- Estado atual: módulo `auth` com sign-up (001), `EmailService`, `ZodValidationPipe`, PGlite nos testes.

## Decisões arquiteturais

| ID    | Decisão                                                                                                                                                                                                    | Alternativas consideradas                                     | Consequências                                                                                        | ADR                                        |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| DA-01 | Tabela `password_reset_tokens` em `password-reset-token.schema.ts` (arquivo próprio), FK `users` com `on delete cascade`, `token_hash` único, índice em `user_id`, RLS sem políticas                       | Reaproveitar `account_confirmation_tokens` com coluna de tipo | Tokens de propósitos diferentes isolados; menos conflito com a 002                                   | `./.adrs/0007-004-auth-forgot-password.md` |
| DA-02 | Porta `PasswordResetTokenRepository` (`issueForEmail`, `findValidByHash`, `markAsUsed`) com implementação Drizzle; `issueForEmail` busca o usuário, apaga tokens não usados e insere o novo numa transação | Adicionar `findByEmail` ao `UserRepository`                   | Não toca no `UserRepository` (editado pela 002); a 005 reutiliza a busca/consumo                     | idem                                       |
| DA-03 | Controller separado `PasswordResetController` (`@Controller("auth")`)                                                                                                                                      | Novo método no `AuthController`                               | Menos conflito de merge; a 005 pode adicionar `reset-password` ali                                   | idem                                       |
| DA-04 | Anti-enumeração: corpo e status idênticos; e-mail sem `await`                                                                                                                                              | Processar tudo em background                                  | Diferença de tempo restante = uma transação curta (imperceptível); falhas de banco ainda viram `500` | idem                                       |
| DA-05 | `escapeHtml` movido para `modules/shared/email/escape-html.ts` e reutilizado pelos dois templates                                                                                                          | Duplicar                                                      | Mudança mínima no template da 001                                                                    | idem                                       |

## Estratégia de testes

- Seams (TDD):
  1. **HTTP `POST /api/v1/auth/forgot-password`** via Supertest num app Nest real com PGlite (migração gerada aplicada) e `EmailService` fake. Cobre CA-01 a CA-04.
  2. **Repositório** `DrizzlePasswordResetTokenRepository.findValidByHash`/`markAsUsed` (integração PGlite) — contrato para a 005.
  3. **Página `/auth/forgot-password`** (Testing Library, `fetch` mockado). Cobre CA-05.
  4. **Playwright** com a API interceptada (`page.route`). Cobre CA-05 em browser real, incluindo mobile sem scroll horizontal.
- Ferramentas já instaladas; nada novo.

## Tarefas (fatias verticais)

- [x] **T1 — Schema + migração + repositório** (CA-01, CA-04)
  - Ação: `password-reset-token.schema.ts`, `bun run db:generate --name create_password_reset_tokens`, porta + `DrizzlePasswordResetTokenRepository`, `issuePasswordResetToken` (1h).
  - Arquivos: `apps/api/src/modules/auth/{domain,infrastructure}/*`, `supabase/migrations/*`.
- [x] **T2 — Endpoint + e-mail** (CA-01, CA-02, CA-03, CA-04)
  - Ação: `forgot-password.request.ts`, `RequestPasswordResetUseCase`, `password-reset-email.ts`, `PasswordResetController`, registro no `AuthModule`, `escapeHtml` compartilhado.
  - Teste: `apps/api/src/modules/auth/forgot-password.spec.ts`, `password-reset-token.repository.spec.ts`.
- [x] **T3 — Página `/auth/forgot-password`** (CA-05)
  - Ação: carregar skills `frontend-design` e `web-design-guidelines`; `ForgotPasswordPage`, schema zod, rota em `routes.tsx`.
  - Teste: `forgot-password-page.test.tsx`, `e2e/forgot-password.spec.ts`.
- [x] **T4 — Docs** (`.docs/ARCHITECTURE.md`, `AGENTS.md`, `QA.md`).
- [x] **T5 — QA completo, ADR 0007, commit** (CA-06)

## Rastreabilidade dos critérios de aceite

| Critério | Tarefa(s) | Verificação                                                               |
| -------- | --------- | ------------------------------------------------------------------------- |
| CA-01    | T1, T2    | Supertest + PGlite (`forgot-password.spec.ts`); manual no Mailtrap        |
| CA-02    | T2        | Supertest comparando corpos + fake de e-mail sem chamadas                 |
| CA-03    | T2        | Supertest (`400` para ausente/inválido)                                   |
| CA-04    | T1, T2    | Supertest + consulta à tabela (`password_reset_tokens`) após dois pedidos |
| CA-05    | T3        | Testing Library + Playwright                                              |
| CA-06    | T5        | Gate de `QA.md`                                                           |

## Bibliotecas a instalar

- Nenhuma.

## QA e verificação manual

- Automáticos: `bun run codes:fix`, `bun run lint`, `bun run types:check`, `bun run build`, `bun run test`, `bun run test:e2e` (app com `APP_PORT=5183`).
- Manuais: com Supabase local + `.env` (Mailtrap), `bun run db:migrate`, pedir reset em `/auth/forgot-password` para um e-mail cadastrado e conferir a inbox do Mailtrap (link `/auth/reset-password?token=...`, validade de 1h); repetir com e-mail não cadastrado e conferir que nada chega.

## Riscos e pontos em aberto

- Conflito do `_journal.json`/snapshot do drizzle-kit com a migração da 002 (resolvido pelo orquestrador regenerando).
- `routes.tsx`, `auth.module.ts` e `.docs/*` editados também pela 002 (mudanças aditivas).
