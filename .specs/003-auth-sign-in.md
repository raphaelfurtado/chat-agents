# Auth — Sign-in, sessão única e sign-out

- **Spec:** `003-auth-sign-in`
- **Status:** pronta para implementação
- **Data:** 2026-12-18
- **Depende de:** `002-auth-confirm-account`

## Contexto

Esta spec faz parte da quebra do pedido "fluxo de autenticação completo" (specs irmãs: `001-auth-sign-up`, `002-auth-confirm-account`, `004-auth-forgot-password`, `005-auth-reset-password`).

Após a `002`, existem: Drizzle ORM configurado (desde a `001`), contas confirmadas, tabela `sessions`, cookie de sessão `httpOnly`, guard de autenticação, `GET /api/v1/auth/session`, área privada `/app/*` (que redireciona para `/auth/sign-in`) e a home `/app`. A página `/auth/sign-in` ainda não existe.

O pedido exige: login com e-mail + senha, e-mail de nova sessão a cada sessão, redirecionamento para a home e **apenas uma sessão válida por pessoa** (a última vence). O sign-out foi incluído por decisão do usuário durante a quebra.

## Necessidade de negócio

Pessoas que já confirmaram a conta precisam voltar à plataforma. A sessão única reduz risco de acesso indevido por sessões esquecidas, e o e-mail de nova sessão avisa a pessoa sobre cada acesso. O sign-out permite encerrar a sessão em máquinas compartilhadas.

## Escopo

### Dentro do escopo

- Endpoint `POST /api/v1/auth/sign-in` e página `/auth/sign-in`.
- Regra de sessão única: criar uma sessão revoga todas as sessões ativas anteriores da pessoa.
- E-mail de nova sessão enviado a cada sign-in bem-sucedido.
- Endpoint `POST /api/v1/auth/sign-out` e ação de sign-out na área privada.
- Redirecionamento de pessoas autenticadas que acessam `/auth/*` para `/app`.

### Fora do escopo

- Esqueci a senha (o link "Forgot password?" na página aponta para a rota entregue em `004-auth-forgot-password`).
- Redefinição de senha → `005-auth-reset-password`.
- Lembrar-me, bloqueio por tentativas, rate limiting, captcha e MFA.
- Detalhes de geolocalização no e-mail de nova sessão.

## O que fazer

- `POST /api/v1/auth/sign-in` recebe `{ email, password }`:
  - e-mail normalizado (trim + lowercase); campos obrigatórios → `400` se ausentes;
  - e-mail inexistente ou senha incorreta → `401` com mensagem genérica en-US ("Invalid email or password"), sem distinguir os casos;
  - conta não confirmada com credenciais corretas → `403` com mensagem en-US orientando a confirmar o e-mail, sem criar sessão;
  - sucesso → revoga sessões ativas anteriores da pessoa, cria nova sessão (mecanismo da `002`), define o cookie, envia o e-mail de nova sessão e responde `200` com os dados públicos da pessoa.
- A regra de sessão única vale para toda criação de sessão (inclusive a da confirmação de conta da `002`).
- E-mail de nova sessão em en-US com data/hora e user agent da requisição; falha no envio é logada e não impede o sign-in.
- `POST /api/v1/auth/sign-out` (autenticado): revoga a sessão atual, limpa o cookie e responde `204`.
- Página `/auth/sign-in` com campos Email e Password, labels acessíveis, erros da API, links para `/auth/sign-up` e `/auth/forgot-password`; em sucesso, navega para `/app`.
- Ação "Sign out" acessível na área privada; após sair, navega para `/auth/sign-in`.
- Pessoa com sessão válida que acessa `/auth/*` é redirecionada para `/app`, exceto `/auth/confirm-account` e `/auth/reset-password` (que funcionam via token).
- Logs estruturados de sign-in (sucesso/falha), revogação de sessão e sign-out, sem senhas ou tokens.

## O que não fazer

- Não revelar se um e-mail existe na resposta de credenciais inválidas.
- Não manter mais de uma sessão ativa por pessoa.
- Não bloquear o sign-in por falha de envio de e-mail.
- Não implementar páginas de forgot/reset password.

## Critérios de aceite

| ID    | Critério verificável                                                                                                                                                           | Como verificar                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| CA-01 | Dado conta confirmada e credenciais válidas, quando `POST /api/v1/auth/sign-in`, então responde `200`, define cookie de sessão e o cookie autentica `GET /api/v1/auth/session` | Teste Supertest                                                                   |
| CA-02 | E-mail inexistente ou senha errada retornam `401` com a mesma mensagem; conta não confirmada retorna `403`; em ambos os casos nenhuma sessão é criada                          | Testes Vitest/Supertest                                                           |
| CA-03 | Dado que a pessoa fez sign-in na sessão A, quando faz sign-in de novo (sessão B), então a sessão A passa a receber `401` e a sessão B continua válida                          | Teste Supertest com dois agentes                                                  |
| CA-04 | A cada sign-in bem-sucedido um e-mail de nova sessão é enviado para a pessoa                                                                                                   | Teste com `EmailService` mockado + validação manual na inbox de teste do Mailtrap |
| CA-05 | `POST /api/v1/auth/sign-out` revoga a sessão, limpa o cookie e responde `204`; chamadas seguintes recebem `401`                                                                | Teste Supertest                                                                   |
| CA-06 | Na página `/auth/sign-in`, credenciais válidas levam a `/app`; erros aparecem de forma acessível; "Sign out" na área privada leva a `/auth/sign-in`                            | Playwright + Testing Library                                                      |
| CA-07 | Pessoa autenticada que acessa `/auth/sign-in` ou `/auth/sign-up` é redirecionada para `/app`                                                                                   | Playwright / Testing Library                                                      |
| CA-08 | Gate de QA completo passa                                                                                                                                                      | Checklist de [QA.md](../.docs/QA.md)                                              |

## Decisões e premissas

- **A última sessão é a válida: nova sessão revoga as anteriores (incluindo a criada na confirmação de conta).**
  - **Motivo:** requisito explícito do pedido.
  - **Impacto se mudar:** permitir múltiplas sessões removeria a revogação.
- **Conta não confirmada não consegue fazer sign-in (`403`).**
  - **Motivo:** a confirmação existe para validar o e-mail antes do acesso.
  - **Impacto se mudar:** sign-in liberaria acesso sem e-mail verificado.
- **Sign-out incluído nesta spec.**
  - **Motivo:** confirmado pelo usuário na quebra; fecha o ciclo da sessão.
  - **Impacto se mudar:** nenhuma outra spec cobre sign-out.
- **Envio do e-mail de nova sessão não bloqueia o login.**
  - **Motivo:** indisponibilidade do provedor de e-mail (Mailtrap/Resend, via `EmailService`) não deve impedir acesso.
  - **Impacto se mudar:** sign-in falharia junto com o provedor de e-mail.

- **Premissas da auditoria (orquestração 2026-12-18):**
  - O link "Forgot password?" aponta para `/auth/forgot-password` (entregue pela `004`, já integrada quando esta spec rodar).
  - CA-06/CA-07 no Playwright com a API interceptada por `page.route`; regras de sessão cobertas por Supertest.
- **Premissas da implementação (subagent, sem consulta ao usuário):**
  - `403` usa a mensagem "Confirm your email address before signing in. Check your inbox for the confirmation link."; a senha é verificada antes da confirmação (senha errada em conta não confirmada → `401`).
  - E-mail inexistente também executa a comparação bcrypt contra um hash fixo, para não revelar contas pelo tempo de resposta.
  - Sessão única é serializada por `SELECT ... FOR UPDATE` na linha do usuário, na mesma transação que revoga e insere.
  - O sign-in não valida o formato do e-mail (só obrigatório); um e-mail malformado resulta em `401`.
  - A página de sign-up ganha o link "Already have an account? Sign in".

## Pontos em aberto

- [ ] Nenhum bloqueante.

## Resultado esperado

A pessoa com conta confirmada entra por `/auth/sign-in` com e-mail e senha, chega à home `/app` e recebe um e-mail de nova sessão. Um novo login em outra máquina invalida a sessão anterior. A pessoa pode sair pela área privada e volta para `/auth/sign-in`.
