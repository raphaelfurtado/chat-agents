# ADR 0008 — Redefinição de senha: troca atômica, revogação de sessões e confirmação no sign-in

- **Data:** 2026-12-18
- **Status:** aceito
- **Spec relacionada:** `./.specs/005-auth-reset-password.md`

## Contexto

A spec `005-auth-reset-password` fecha o fluxo de recuperação de acesso. O link enviado pela `004` (`/auth/reset-password?token=<token>`) precisa levar a uma página que troque a senha. A spec exige que a troca da senha, o consumo do token e a revogação de todas as sessões da pessoa aconteçam numa única transação do Drizzle. A porta `PasswordResetTokenRepository` da `004` só oferecia `findValidByHash` e `markAsUsed` fora de transação (ADR 0007), e a revogação de sessões existe como `revokeActiveSessions(tx, …)` (ADR 0006).

## Decisão

1. **Novo método na porta:** `PasswordResetTokenRepository.resetPassword({ tokenHash, passwordHash, now })`. A implementação Drizzle roda numa transação:
   - `UPDATE password_reset_tokens SET used_at = now WHERE token_hash = ? AND used_at IS NULL AND expires_at > now RETURNING user_id` (uso único mesmo com pedidos simultâneos, o mesmo padrão da confirmação de conta);
   - `UPDATE users SET password_hash, updated_at`;
   - `revokeActiveSessions(tx, userId, now)`.

   Devolve `{ userId, email, firstName, revokedSessions }`, ou `null` sem mudar nada. Sem migração nova.

2. **`ResetPasswordUseCase`:** consulta `findValidByHash` antes do bcrypt, para que links inválidos não custem um hash (a transação revalida o token). Depois grava o novo hash e envia o e-mail de sucesso (`password-changed-email.ts`, categoria `password-changed`, com links para sign-in e para forgot-password). O envio é aguardado antes do `200`, e uma falha só gera log. Não cria sessão.
3. **`POST /api/v1/auth/reset-password`** no `PasswordResetController` existente. O corpo `{ token, password, passwordConfirmation }` passa pelo zod: token obrigatório (trim, até 512); senha com a regra da `001` (8 caracteres a 72 bytes); confirmação igual à senha. Erros de validação respondem `400 "Validation failed"`. Token inexistente, expirado ou usado responde `400 { message: "This password reset link is invalid or has expired." }`. Sucesso responde `200 { message }`.
4. **Regra de senha nova compartilhada:** `interface/new-password.schema.ts` na API e `newPasswordSchema` em `sign-up-schema.ts` no app. O sign-up e o reset usam as mesmas mensagens e limites.
5. **Logs:** `auth.reset_password.succeeded`, `auth.reset_password.invalid_token`, `auth.session.revoked` (`reason: "password_reset"`, `count`) e `auth.reset_password.success_email_failed`. Senha e token nunca entram nos logs.
6. **App:** a página `/auth/reset-password` (isenta do redirecionamento de sessão) mostra New password e Confirm new password e valida no cliente. Sem token, ou com o token recusado pela API, mostra "This link can't be used" com o link "Request a new link" para `/auth/forgot-password`. No sucesso, remove a query `["session"]` do cache e navega para `/auth/sign-in` com `state: { passwordReset: true }`. A página de sign-in mostra a confirmação num `<output>` (status). Essa foi a única mudança no sign-in.

## Alternativas consideradas

- **Encadear `findValidByHash` + `markAsUsed` + `revokeAllForUser` em chamadas separadas:** viola a atomicidade pedida pela spec. Uma falha no meio deixaria o token usado sem a senha trocada, ou sessões vivas após a troca. Descartado.
- **Fazer `markAsUsed` aceitar uma transação externa:** vazaria o tipo de transação do Drizzle para a porta de domínio. Descartado em favor de uma operação de negócio completa na porta.
- **Limitar a senha a 1024 caracteres, como no sign-in:** o bcrypt ignora o que passa de 72 bytes. A regra de escolha de senha da `001` é a coerente. Descartado.
- **Confirmação no sign-in por query param (`?reset=1`):** sobreviveria a recarregamentos e a links compartilhados, exibindo uma confirmação falsa. Descartado em favor do `state` da navegação.
- **Enviar o e-mail de sucesso sem `await`, como no forgot-password:** aqui não há risco de enumeração, e a spec diz "envia o e-mail e responde 200". Descartado.

## Consequências

- **Positivas:**
  - troca de senha, token e sessões são atômicos;
  - nenhuma biblioteca nova e nenhuma migração;
  - a regra de senha nova fica num ponto só por app.
- **Negativas/riscos:**
  - corrida residual: um sign-in que verificou a senha antiga pouco antes do commit do reset ainda pode criar uma sessão logo depois (janela de milissegundos). Fechá-la exigiria checar o hash dentro do `startExclusiveSession`;
  - a resposta espera o provedor de e-mail (falhas não derrubam a requisição, mas lentidão atrasa o `200`);
  - sem rate limiting (fora do escopo).
- **Impacto em documentação, código, testes ou operação:**
  - `.docs/AGENTS.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md` e `QA.md` atualizados;
  - testes: `reset-password.spec.ts` (Supertest + PGlite), `reset-password-page.test.tsx`, caso novo em `sign-in-page.test.tsx` e `e2e/reset-password.spec.ts`.
