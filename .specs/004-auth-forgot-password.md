# Auth — Esqueci a senha

- **Spec:** `004-auth-forgot-password`
- **Status:** implementada
- **Data:** 2026-12-18
- **Depende de:** `001-auth-sign-up`

## Contexto

Esta spec faz parte da quebra do pedido "fluxo de autenticação completo" (specs irmãs: `001-auth-sign-up`, `002-auth-confirm-account`, `003-auth-sign-in`, `005-auth-reset-password`).

Depende apenas da `001` (Drizzle ORM configurado, tabela `users`, `EmailService`, prefixo `/api/v1`, área pública `/auth/*`). A página `/auth/sign-in` da `003` já contém o link "Forgot password?" apontando para `/auth/forgot-password`; se a `004` for implementada antes da `003`, o link é adicionado quando a `003` for entregue.

O pedido define: a pessoa pede o reset informando o e-mail; caso o e-mail exista, envia-se um e-mail cujo link leva à página de reset.

## Necessidade de negócio

Pessoas que esqueceram a senha ficam sem acesso à plataforma. Esta fatia permite recuperar o acesso sem suporte manual, sem expor quais e-mails estão cadastrados.

## Escopo

### Dentro do escopo

- Tabela de tokens de reset de senha (usuário, hash do token, expiração, data de uso) definida no schema Drizzle, com migração gerada pelo `drizzle-kit` e repositório usando Drizzle.
- Endpoint `POST /api/v1/auth/forgot-password`.
- E-mail de reset com link `<APP_URL>/auth/reset-password?token=<token>`.
- Página pública `/auth/forgot-password`.

### Fora do escopo

- Página `/auth/reset-password`, validação do token e troca de senha → `005-auth-reset-password`.
- Rate limiting e captcha.
- Link "Forgot password?" na página de sign-in → `003-auth-sign-in`.

## O que fazer

- `POST /api/v1/auth/forgot-password` recebe `{ email }`:
  - e-mail ausente ou inválido → `400` com mensagem en-US;
  - e-mail válido → sempre responde `202` com a mesma mensagem genérica, exista ou não a conta;
  - se a conta existir: invalida tokens de reset anteriores não usados, gera novo token (aleatório, armazenado como hash, validade de 1h, uso único) e envia o e-mail de reset;
  - se não existir: nenhum e-mail é enviado.
- E-mail de reset em en-US com o link e a informação de validade de 1 hora.
- Página `/auth/forgot-password` com campo Email, label acessível e, após envio, mensagem neutra en-US ("If an account exists for this email, you will receive a reset link"); link de volta para `/auth/sign-in`.
- Logs estruturados da solicitação (sem token e sem indicar na resposta se o e-mail existe).

## O que não fazer

- Não revelar, na resposta ou no tempo de resposta perceptível, se o e-mail está cadastrado.
- Não alterar a senha nem revogar sessões nesta spec.
- Não implementar a página de reset.

## Critérios de aceite

| ID    | Critério verificável                                                                                                                                                                                   | Como verificar                                                                              |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| CA-01 | Dado e-mail cadastrado, quando `POST /api/v1/auth/forgot-password`, então responde `202`, cria token de reset com validade de 1h e envia e-mail com link `<APP_URL>/auth/reset-password?token=<token>` | Teste Supertest com `EmailService` mockado + validação manual na inbox de teste do Mailtrap |
| CA-02 | Dado e-mail não cadastrado, então responde `202` com corpo idêntico ao do CA-01 e nenhum e-mail é enviado                                                                                              | Teste Supertest                                                                             |
| CA-03 | Dado e-mail ausente ou inválido, então responde `400`                                                                                                                                                  | Teste Vitest/Supertest                                                                      |
| CA-04 | Uma nova solicitação invalida tokens de reset anteriores não usados da mesma pessoa                                                                                                                    | Teste de integração + consulta ao banco                                                     |
| CA-05 | A página `/auth/forgot-password` envia o e-mail e mostra a mensagem neutra de forma acessível                                                                                                          | Vitest + Testing Library e Playwright                                                       |
| CA-06 | Gate de QA completo passa                                                                                                                                                                              | Checklist de [QA.md](../.docs/QA.md)                                                        |

## Decisões e premissas

- **Resposta neutra (`202`) independentemente de o e-mail existir.**
  - **Motivo:** evita enumeração de contas; o pedido só envia e-mail "caso o email exista".
  - **Impacto se mudar:** UX mais explícita, porém expõe quais e-mails estão cadastrados.
- **Token de reset com validade de 1h, uso único, armazenado como hash; novo pedido invalida os anteriores.**
  - **Motivo:** limita janela de uso de links vazados.
  - **Impacto se mudar:** ajustar validação na `005`.
- **Contas não confirmadas também podem solicitar reset.**
  - **Motivo:** o pedido condiciona apenas à existência do e-mail.
  - **Impacto se mudar:** filtrar por contas confirmadas.
- **Depende só da `001`, podendo ser implementada em paralelo à `002`/`003`.**
  - **Motivo:** não usa sessão.
  - **Impacto se mudar:** nenhum.

- **Premissas da auditoria (orquestração 2026-12-18):**
  - Para não revelar a existência do e-mail pelo tempo de resposta, o envio do e-mail de reset não é aguardado pela resposta (falha logada); a resposta `202` sai após o mesmo caminho de validação nos dois casos.
  - Roda em paralelo com a `002`: as duas geram migração Drizzle; o orquestrador regenera a migração na integração se o journal conflitar.
- **Premissas da implementação (subagent, 2026-12-18):**
  - "Invalidar tokens anteriores não usados" = excluí-los na mesma transação que cria o novo token.
  - O e-mail é procurado por `lower(email)`, normalizado (`trim` + minúsculas) como no sign-up; logs não incluem e-mail nem token.

## Pontos em aberto

- [ ] Nenhum bloqueante.

## Resultado esperado

Em `/auth/forgot-password`, a pessoa informa o e-mail e vê uma mensagem neutra. Se a conta existir, recebe um e-mail em en-US com link para `/auth/reset-password?token=...`, válido por 1 hora.
