# ADR 0007 — Esqueci a senha: tokens de reset e resposta neutra

- **Data:** 2026-12-18
- **Status:** aceito
- **Spec relacionada:** `./.specs/004-auth-forgot-password.md`

## Contexto

A spec `004-auth-forgot-password` permite pedir um link de redefinição de senha informando o e-mail, sem revelar quais e-mails estão cadastrados. O link leva a `/auth/reset-password?token=<token>`, página e troca de senha da spec `005`, que vai reutilizar a persistência dos tokens. A spec roda em paralelo com a `002` (confirmação de conta), que também mexe no módulo `auth` e gera migração Drizzle. Por isso a implementação precisava de pouco atrito de merge.

## Decisão

1. **Tabela própria `password_reset_tokens`** (`apps/api/src/modules/auth/infrastructure/password-reset-token.schema.ts`): `user_id` (FK para `users`, `on delete cascade`, indexada), `token_hash` (SHA-256, índice único), `expires_at`, `used_at`, `created_at`, com RLS habilitado e sem políticas (mesma regra do ADR 0004). Migração `supabase/migrations/20261218175314_create_password_reset_tokens.sql` gerada por `bun run db:generate`.
2. **Token:** `randomBytes(32)` em base64url, guardado só como hash (reusa `hashToken` da 001), validade de 1h e uso único.
3. **Porta `PasswordResetTokenRepository`** com implementação Drizzle:
   - `issueForEmail(email, token)`: numa transação, busca a conta por `lower(email)`, **exclui** os tokens não usados dela e insere o novo. Retorna `null` se não houver conta.
   - `findValidByHash(hash, now?)`: devolve o token só se ainda não foi usado nem expirou.
   - `markAsUsed(id, usedAt?)`: `UPDATE ... WHERE used_at IS NULL`. Retorna `false` se o token já tinha sido usado, o que garante o uso único mesmo com pedidos simultâneos.

   Os dois últimos métodos existem para a 005.

4. **Anti-enumeração:** `POST /api/v1/auth/forgot-password` responde `202` com o mesmo corpo para e-mail cadastrado ou não. O token é gerado nos dois caminhos e a consulta à conta é sempre aguardada. O e-mail de reset é disparado sem `await`, e uma falha só é logada. A única diferença de tempo que sobra é a transação curta de troca de tokens quando a conta existe. E-mail inválido ou ausente responde `400` pelo `ZodValidationPipe`.
5. **Controller separado** (`PasswordResetController`, `@Controller("auth")`) em vez de um novo método no `AuthController`, para reduzir conflitos com a 002. A 005 pode pôr o `reset-password` no mesmo controller.
6. **`escapeHtml` compartilhado** em `modules/shared/email/escape-html.ts`, usado pelos templates de confirmação e de reset.
7. **App:** página pública `/auth/forgot-password` no `AuthLayout`. Ela valida o e-mail com zod, mostra a mensagem neutra num `<output>` (status) e move o foco para o título. O link "Back to sign in" aponta para `/auth/sign-in`, página da spec 003.

## Alternativas consideradas

- **Reaproveitar `account_confirmation_tokens` com uma coluna de tipo:** misturaria propósitos e validades e aumentaria o risco de conflito com a 002. Descartado.
- **Marcar os tokens anteriores como revogados em vez de excluí-los:** exigiria um estado a mais na validação da 005 e manteria hashes sem utilidade. Descartado. Tokens já usados são mantidos.
- **Adicionar `findByEmail` ao `UserRepository`:** acoplaria a 004 a um arquivo que a 002 também edita, e a busca e a troca de tokens deixariam de ser atômicas. Descartado.
- **Processar o pedido inteiro em background (resposta imediata):** iguala ainda mais o tempo de resposta, mas esconde falhas de banco e complica os testes. A premissa da auditoria só pede que o envio do e-mail não seja aguardado. Descartado.

## Consequências

- A 005 injeta `PasswordResetTokenRepository` e usa `findValidByHash` + `markAsUsed`. Se precisar consumir o token dentro da mesma transação da troca de senha e da revogação de sessões, terá de estender a porta, por exemplo com uma variante que receba a transação.
- Na integração com a 002, o `_journal.json` e os snapshots do drizzle-kit em `supabase/migrations/meta/` podem conflitar. Basta regenerar a migração.
- Ainda não há rate limiting nem captcha (fora de escopo), então pedidos repetidos geram e-mails repetidos.
