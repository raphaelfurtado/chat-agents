# Auth — Redefinir senha

- **Spec:** `005-auth-reset-password`
- **Status:** pronta para implementação
- **Data:** 2026-12-18
- **Depende de:** `003-auth-sign-in`, `004-auth-forgot-password`

## Contexto

Esta spec faz parte da quebra do pedido "fluxo de autenticação completo" (specs irmãs: `001-auth-sign-up`, `002-auth-confirm-account`, `003-auth-sign-in`, `004-auth-forgot-password`).

Desde a `001`, o acesso a dados é feito pelo Drizzle ORM. Após a `004`, existem tokens de reset (hash, 1h, uso único) e o e-mail com link `<APP_URL>/auth/reset-password?token=<token>`. Após a `003`, existem a página `/auth/sign-in`, a revogação de sessões e o redirecionamento de pessoas autenticadas para fora de `/auth/*` (com exceção de `/auth/reset-password`).

O pedido define: a página recebe o token, pede nova senha e confirmação (que devem bater), envia e-mail de sucesso e, em caso de sucesso, navega para sign-in.

## Necessidade de negócio

Fecha o fluxo de recuperação de acesso: sem esta fatia, o link enviado pela `004` não leva a lugar nenhum e a pessoa continua sem acesso.

## Escopo

### Dentro do escopo

- Endpoint `POST /api/v1/auth/reset-password`.
- Página pública `/auth/reset-password` que lê o `token` da URL.
- Troca da senha, consumo do token e revogação das sessões ativas da pessoa.
- E-mail de sucesso da redefinição.

### Fora do escopo

- Solicitação de reset → `004-auth-forgot-password`.
- Troca de senha autenticada (dentro de `/app`), histórico de senhas e regras de complexidade além do mínimo definido na `001`.
- Sign-in automático após o reset.

## O que fazer

- `POST /api/v1/auth/reset-password` recebe `{ token, password, passwordConfirmation }`:
  - campos obrigatórios; `password` com no mínimo 8 caracteres (mesma regra da `001`); `password` igual a `passwordConfirmation` → senão `400` com mensagens en-US;
  - token inexistente, expirado ou já usado → `400` com mensagem en-US de link inválido/expirado;
  - sucesso → atualiza o hash bcrypt da senha, marca o token como usado e revoga todas as sessões ativas da pessoa numa única transação do Drizzle; depois envia o e-mail de sucesso e responde `200`.
- E-mail de sucesso em en-US informando que a senha foi alterada; falha no envio é logada e não desfaz a troca.
- Página `/auth/reset-password` com campos New password e Confirm new password, labels acessíveis, validação no cliente (senhas iguais, mínimo 8); sem `token` na URL mostra erro com link para `/auth/forgot-password`.
- Em sucesso, navega para `/auth/sign-in` exibindo confirmação de que a senha foi alterada; em erro de token, mostra mensagem com link para `/auth/forgot-password`.
- Logs estruturados do reset (sem senha ou token).

## O que não fazer

- Não criar sessão após o reset (a pessoa faz sign-in).
- Não aceitar o mesmo token duas vezes.
- Não registrar senha ou token em logs.

## Critérios de aceite

| ID    | Critério verificável                                                                                                                                                                                             | Como verificar                                                                    |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| CA-01 | Dado token válido e senhas iguais com 8+ caracteres, quando `POST /api/v1/auth/reset-password`, então responde `200`, o sign-in passa a funcionar só com a nova senha e o token fica usado                       | Teste Supertest                                                                   |
| CA-02 | Dado senhas diferentes, senha curta ou campos ausentes, então responde `400` e a senha não muda                                                                                                                  | Testes Vitest/Supertest                                                           |
| CA-03 | Dado token inexistente, expirado ou já usado, então responde `400` e a senha não muda                                                                                                                            | Teste Supertest                                                                   |
| CA-04 | Após reset bem-sucedido, sessões ativas anteriores da pessoa recebem `401`                                                                                                                                       | Teste Supertest                                                                   |
| CA-05 | Após reset bem-sucedido, um e-mail de sucesso é enviado                                                                                                                                                          | Teste com `EmailService` mockado + validação manual na inbox de teste do Mailtrap |
| CA-06 | Na página `/auth/reset-password?token=...`, o envio válido leva a `/auth/sign-in` com mensagem de sucesso; senhas diferentes bloqueiam o envio; token inválido mostra erro com link para `/auth/forgot-password` | Playwright (fluxo forgot → link → reset → sign-in) + Testing Library              |
| CA-07 | Gate de QA completo passa                                                                                                                                                                                        | Checklist de [QA.md](../.docs/QA.md)                                              |

## Decisões e premissas

- **O reset revoga todas as sessões ativas da pessoa.**
  - **Motivo:** se a senha vazou, a sessão de um invasor também deve cair.
  - **Impacto se mudar:** sessões abertas sobreviveriam à troca de senha.
- **Sem sign-in automático após o reset.**
  - **Motivo:** o pedido define navegar para sign-in.
  - **Impacto se mudar:** criar sessão e redirecionar para `/app`.
- **Falha no envio do e-mail de sucesso não desfaz a troca.**
  - **Motivo:** a troca já é válida; e-mail é notificação.
  - **Impacto se mudar:** exigiria transação com o provedor de e-mail.

- **Premissas da auditoria (orquestração 2026-12-18):**
  - Reutiliza o repositório de sessões (`002`/`003`) para revogar sessões e o repositório de tokens de reset da `004`.
  - CA-06 no Playwright com a API interceptada por `page.route`; regras de token/senha/sessão cobertas por Supertest.
- **Premissas da implementação (sem consulta ao usuário, opção conservadora):**
  - A nova senha segue a regra completa da `001`: 8 caracteres a 72 bytes (limite do bcrypt).
  - Token ausente responde `400` de validação (`errors.token`); token inexistente, expirado ou usado responde `400` com "This password reset link is invalid or has expired.".
  - A confirmação no sign-in chega pelo `state` da navegação e aparece num `<output>` (status).
  - Ao concluir o reset, o app descarta a sessão em cache (as sessões foram revogadas).

## Pontos em aberto

- [ ] Nenhum bloqueante.

## Resultado esperado

Pelo link do e-mail de reset, a pessoa define nova senha (com confirmação), recebe e-mail de sucesso, tem sessões antigas encerradas e é levada para `/auth/sign-in`, onde entra com a nova senha.
