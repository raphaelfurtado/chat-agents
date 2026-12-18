# Auth — Confirmação de conta e sessão

- **Spec:** `002-auth-confirm-account`
- **Status:** pronta para implementação
- **Data:** 2026-12-18
- **Depende de:** `001-auth-sign-up`

## Contexto

Esta spec faz parte da quebra do pedido "fluxo de autenticação completo" (specs irmãs: `001-auth-sign-up`, `003-auth-sign-in`, `004-auth-forgot-password`, `005-auth-reset-password`).

Após a `001`, existem: Drizzle ORM configurado (schema em TypeScript, migrações geradas em `supabase/migrations/`), tabela `users` (contas não confirmadas), tokens de confirmação (hash, 24h, uso único), `EmailService` (Mailtrap fora de produção, Resend em produção), prefixo `/api/v1`, roteador com área pública `/auth/*` e o e-mail com link `<APP_URL>/auth/confirm-account?token=<token>`. Ainda não há sessão, área privada nem home.

O pedido define que, ao clicar no link, a conta é confirmada, uma nova sessão é criada e a pessoa é levada para a home.

## Necessidade de negócio

Sem confirmação a pessoa cadastrada não consegue entrar na plataforma. Esta fatia fecha o ciclo do cadastro, cria o mecanismo de sessão reutilizado pelo sign-in e protege as páginas privadas, garantindo que só pessoas autenticadas acessem `/app/*`.

## Escopo

### Dentro do escopo

- Tabela `sessions` (usuário, hash do token de sessão, criação, expiração, revogação) definida no schema Drizzle, com migração gerada pelo `drizzle-kit` e repositório usando Drizzle.
- Endpoint `POST /api/v1/auth/confirm-account` que valida o token, confirma a conta e cria sessão.
- Mecanismo de sessão: cookie `httpOnly` com token opaco; guard na API para endpoints autenticados.
- Endpoint `GET /api/v1/auth/session` que retorna a pessoa autenticada ou `401`.
- Página pública `/auth/confirm-account` que lê o `token` da URL, chama a API e trata sucesso/erro.
- Área privada `/app/*` no app com proteção de rota e a home em `/app`.
- Redirecionamento de `/` para `/app` (substituindo o destino provisório da `001`).

### Fora do escopo

- Página `/auth/sign-in`, sessão única por pessoa, e-mail de nova sessão e sign-out → `003-auth-sign-in`.
- Esqueci a senha → `004-auth-forgot-password`; redefinição de senha → `005-auth-reset-password`.
- Reenvio de e-mail de confirmação e renovação deslizante (sliding) de sessão.
- Conteúdo de produto na home além de uma saudação com o nome da pessoa.

## O que fazer

- `POST /api/v1/auth/confirm-account` recebe `{ token }`:
  - token inexistente, expirado ou já utilizado → `400` com mensagem en-US, sem criar sessão;
  - token válido → marca o usuário como confirmado (data de confirmação), marca o token como usado e cria a sessão numa única transação do Drizzle, define o cookie de sessão e responde `200` com os dados públicos da pessoa (id, firstName, lastName, email).
- Cookie de sessão: `httpOnly`, `SameSite=Lax`, `Secure` fora do ambiente local, `Path=/`, expiração alinhada à sessão; o token é aleatório e persistido apenas como hash.
- Guard de autenticação reutilizável na API: requisição sem cookie, com sessão inexistente, expirada ou revogada → `401`.
- `GET /api/v1/auth/session` protegido pelo guard, retornando os dados públicos da pessoa.
- Configurar a API e o app para que o cookie seja enviado nas chamadas (CORS com credenciais restrito a `APP_URL` ou proxy do Vite).
- Página `/auth/confirm-account`: estado de carregamento acessível; em sucesso, navega para `/app`; em erro, mostra mensagem en-US de link inválido/expirado e link para `/auth/sign-up`.
- Proteção de `/app/*`: consulta `GET /api/v1/auth/session`; sem sessão válida, redireciona para `/auth/sign-in`.
- Home `/app` exibindo saudação com o primeiro nome da pessoa.
- Logs estruturados de confirmação e criação de sessão (sem tokens).

## O que não fazer

- Não implementar a página de sign-in (o redirecionamento aponta para `/auth/sign-in`, entregue na `003`).
- Não armazenar token de sessão em `localStorage` nem expô-lo ao JavaScript.
- Não implementar a regra de sessão única nem e-mail de nova sessão (são da `003`).
- Não registrar tokens em logs.

## Critérios de aceite

| ID    | Critério verificável                                                                                                                                                                                         | Como verificar                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| CA-01 | Dado token de confirmação válido, quando `POST /api/v1/auth/confirm-account`, então responde `200`, o usuário fica confirmado, o token fica usado, uma sessão é criada e a resposta define cookie `httpOnly` | Teste Supertest + consulta ao banco      |
| CA-02 | Dado token inexistente, expirado ou já usado, então responde `400` e nenhuma sessão é criada                                                                                                                 | Testes Vitest/Supertest                  |
| CA-03 | `GET /api/v1/auth/session` retorna `200` com os dados públicos da pessoa usando o cookie criado e `401` sem cookie ou com sessão expirada/revogada                                                           | Teste Supertest                          |
| CA-04 | Ao abrir o link do e-mail (`/auth/confirm-account?token=...`), a pessoa é levada para `/app` e vê a saudação com seu primeiro nome                                                                           | Playwright (fluxo sign-up → link → home) |
| CA-05 | Com link inválido/expirado, a página mostra mensagem de erro acessível em en-US e link para `/auth/sign-up`                                                                                                  | Vitest + Testing Library                 |
| CA-06 | Acessar qualquer rota `/app/*` sem sessão válida redireciona para `/auth/sign-in`                                                                                                                            | Playwright / Testing Library             |
| CA-07 | Gate de QA completo passa                                                                                                                                                                                    | Checklist de [QA.md](../.docs/QA.md)     |

## Decisões e premissas

- **Tabela `sessions`, cookie de sessão e guard nascem nesta spec.**
  - **Motivo:** confirmação é a primeira fatia que cria sessão; `003` reutiliza.
  - **Impacto se mudar:** `003` teria de criar a infraestrutura de sessão.
- **Sessão por cookie `httpOnly` com token opaco persistido como hash (não JWT).**
  - **Motivo:** permite revogação imediata, necessária para a sessão única (`003`) e reset (`005`).
  - **Impacto se mudar:** revogação exigiria lista de bloqueio.
- **Validade da sessão de 7 dias, sem renovação deslizante.**
  - **Motivo:** o pedido não define duração; valor comum para apps web.
  - **Impacto se mudar:** apenas configuração.
- **Confirmar a conta via `POST` disparado pela página (não `GET` direto na API).**
  - **Motivo:** evita que pré-visualizadores de links de clientes de e-mail consumam o token; mantém o link apontando para o app.
  - **Impacto se mudar:** expor `GET` na API com redirect.
- **Home é `/app`.**
  - **Motivo:** área privada definida em `/app/*`.
  - **Impacto se mudar:** ajustar redirecionamentos de `002`, `003`.

- **Premissas da auditoria (orquestração 2026-12-18):**
  - Cookie same-origin via proxy do Vite (`/api` → API); sem CORS com credenciais. `Secure` quando `NODE_ENV=production`.
  - CA-04 no Playwright com a API interceptada por `page.route` (padrão do `e2e/sign-up.spec.ts`); o fluxo real com banco é coberto pelos testes Supertest.
  - O guard e o repositório de sessões ficam reutilizáveis (exportados pelo módulo `auth`) para a `003` e a `005`.
  - Auditoria do `implement-me` (subagent, sem perguntas ao usuário): spec validada sem lacunas bloqueantes. Premissas não bloqueantes adotadas: respostas `200` com o objeto plano `{ id, firstName, lastName, email }`; cookie `session` lido sem `cookie-parser`; página sem `token` mostra o erro sem chamar a API; falha que não seja `400` mostra mensagem de falha temporária; a área privada só redireciona em `401` (outras falhas oferecem "Try again"); `/app/*` desconhecido mostra 404 dentro da área privada.

## Pontos em aberto

- [ ] Nenhum bloqueante.

## Resultado esperado

Ao clicar no link do e-mail de confirmação, a pessoa tem a conta confirmada, recebe uma sessão por cookie e cai na home `/app` com saudação pelo nome. Rotas `/app/*` ficam inacessíveis sem sessão válida.
