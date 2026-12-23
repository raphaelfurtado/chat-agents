# Plano de Implementação — Refatoração das slices `auth` e `health`

- **Spec:** não há; execução da skill `refactor-slices` (auditoria com 18 pontos, PF-01 a PF-18)
- **Data:** 2026-12-22
- **Status:** concluído

## Resumo

Levar `auth` e `health` ao padrão do ADR 0012: um request handler por endpoint, um use case por fluxo e relação 1:1 entre eles. Os 6 controllers viram 8 handlers, e nascem 2 use cases triviais. Só a estrutura muda: rotas, status, payloads, cookies, logs e métricas ficam iguais.

Caminhos relativos a `apps/api/src/modules/`, salvo indicação.

## Conferência da auditoria

Os 18 pontos foram conferidos no código e procedem; não há falso positivo. PF-09 a PF-14 são reflexo dos controllers: os use cases já têm a forma certa e não mudam, só passam a ser injetados por um handler.

## Decisões

| ID    | Decisão                                                                                               | Motivo                                                                   |
| ----- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| DA-01 | O fluxo de `POST /auth/forgot-password` se chama `request-password-reset` também em `interface`       | O nome do use case vai para o `context` dos logs e não pode mudar (D-02) |
| DA-02 | Rota, eventos `auth.forgot_password.*`, métrica e mensagens mantêm o nome atual                       | São contrato externo                                                     |
| DA-03 | `GetSessionUseCase.execute(session)` devolve `session.user`; `CheckHealthUseCase.execute()`, o status | 1:1 sem exceção (ADR 0012); são síncronos e não emitem logs nem métricas |
| DA-04 | O `SessionGuard` continua autenticando; `GetSessionUseCase` não consulta o banco                      | Evita query nova e mantém o `401` onde está                              |
| DA-05 | Cada constante de mensagem vai para o handler que a usa, com o mesmo texto                            | Nenhuma é usada por dois endpoints                                       |

## Mapa de endpoints

Rotas sob `/api/v1`.

| Endpoint                     | Handler                       | Use case                      |
| ---------------------------- | ----------------------------- | ----------------------------- |
| `POST /auth/sign-up`         | `SignUpHandler`               | `SignUpUseCase`               |
| `POST /auth/confirm-account` | `ConfirmAccountHandler`       | `ConfirmAccountUseCase`       |
| `GET /auth/session`          | `GetSessionHandler`           | `GetSessionUseCase` (novo)    |
| `POST /auth/sign-in`         | `SignInHandler`               | `SignInUseCase`               |
| `POST /auth/sign-out`        | `SignOutHandler`              | `SignOutUseCase`              |
| `POST /auth/forgot-password` | `RequestPasswordResetHandler` | `RequestPasswordResetUseCase` |
| `POST /auth/reset-password`  | `ResetPasswordHandler`        | `ResetPasswordUseCase`        |
| `GET /health`                | `CheckHealthHandler`          | `CheckHealthUseCase` (novo)   |

## Mapa de arquivos

Todos os arquivos "de" deixam de existir. Nos controllers com duas rotas, o `git mv` fica com a rota de maior conteúdo, e a outra ganha arquivo novo.

| De                                             | Para                                               | Como     |
| ---------------------------------------------- | -------------------------------------------------- | -------- |
| `health/health.controller.ts`                  | `health/interface/check-health.handler.ts`         | `git mv` |
| —                                              | `health/application/check-health.use-case.ts`      | novo     |
| `auth/interface/auth.controller.ts`            | `auth/interface/sign-up.handler.ts`                | `git mv` |
| `auth/interface/confirm-account.controller.ts` | `auth/interface/confirm-account.handler.ts`        | `git mv` |
| `auth/interface/session.controller.ts`         | `auth/interface/get-session.handler.ts`            | `git mv` |
| —                                              | `auth/application/get-session.use-case.ts`         | novo     |
| `auth/interface/sign-in.controller.ts`         | `auth/interface/sign-in.handler.ts`                | `git mv` |
| `auth/interface/sign-in.controller.ts`         | `auth/interface/sign-out.handler.ts`               | novo     |
| `auth/interface/password-reset.controller.ts`  | `auth/interface/reset-password.handler.ts`         | `git mv` |
| `auth/interface/password-reset.controller.ts`  | `auth/interface/request-password-reset.handler.ts` | novo     |
| `auth/interface/forgot-password.request.ts`    | `auth/interface/request-password-reset.request.ts` | `git mv` |

- **Editados no lugar:** `auth/auth.module.ts` e `health/health.module.ts`.
- **Não mudam:** `domain/`, `infrastructure/`, os 6 use cases existentes, os outros `*.request.ts`, guard, decorator, cookie e todos os `*.spec.ts`. `forgot-password.spec.ts` descreve a rota e mantém o nome.

## Testes de caracterização

Nenhum a escrever. Os testes HTTP já verificam o que mover um endpoint pode quebrar:

- **Status e corpo:** os 8 endpoints, com as mensagens de sucesso e de erro comparadas por inteiro.
- **Cookies:** presença e atributos em `confirm-account`, `sign-in` e `sign-out`; ausência nas falhas e em `reset-password`.
- **Guard:** `401` em `GET /auth/session` e em `sign-out`.
- **Entrada:** `400` de validação e o user agent repassado ao e-mail de nova sessão.
- **Observabilidade:** contagem exata de `auth.events` e o `context` dos logs, em `auth-observability.spec.ts`.

As lacunas listadas na auditoria (`APP_URL` ausente, limites máximos dos campos, outros eventos de log) ficam em schemas e use cases cujo conteúdo não muda; só o arquivo do schema de `forgot-password` e seus identificadores são renomeados.

## Tarefas

Ao fim de cada tarefa, em `apps/api`: `bun run types:check` e `bun run test` verdes (base: 123 testes). Nenhum `*.spec.ts` pode ser alterado para passar. Troque a classe em `controllers` do módulo na mesma tarefa, sem deixar uma rota registrada duas vezes.

- [x] **T1 — `GET /health`** (PF-15, PF-16, PF-17): `CheckHealthUseCase` e `CheckHealthHandler`; registrar o use case em `providers` do `HealthModule`.
- [x] **T2 — `POST /auth/sign-up`** (PF-01, PF-14): `AuthController` vira `SignUpHandler`.
- [x] **T3 — `POST /auth/confirm-account`** (PF-02, PF-09): `ConfirmAccountController` vira `ConfirmAccountHandler`.
- [x] **T4 — `GET /auth/session`** (PF-04, PF-08): `GetSessionUseCase`, registrado em `providers`, e `GetSessionHandler`, com o `SessionGuard`.
- [x] **T5 — `sign-in` e `sign-out`** (PF-05, PF-07, PF-12, PF-13): `SignInController` vira `SignInHandler`; criar `SignOutHandler`, com o `SessionGuard`. O cookie só é limpo depois do `execute()`.
- [x] **T6 — `forgot-password` e `reset-password`** (PF-03, PF-06, PF-10, PF-11, PF-18):
  - `PasswordResetController` vira `ResetPasswordHandler`; criar `RequestPasswordResetHandler`, com a rota `forgot-password`;
  - `forgotPasswordRequestSchema` vira `requestPasswordResetRequestSchema`, e `ForgotPasswordRequest`, `RequestPasswordResetRequest`;
  - corrigir o caminho citado no comentário de `apps/app/src/features/auth/forgot-password/forgot-password-schema.ts:3`.
- [x] **T7 — Verificação estrutural:** na raiz, `node .claude/skills/refactor-slices/scripts/check-slices.mjs auth health` sai com 0; `git grep -nE "(auth|confirm-account|session|sign-in|password-reset|health)\.controller|forgot-password\.request" -- apps` não retorna nada; cada handler e cada use case tem um só método público.
- [x] **T8 — Docs e ADR 0013:** itens da próxima seção.
- [x] **T9 — Gate:** `bun run codes:fix`, `bun run lint`, `bun run types:check`, `bun run build`, `bun run test` e `bun run test:e2e`. Depois, status deste plano para "concluído".
  - O gate de testes usa `bun run test --concurrency=1` (123 da API e 57 do app). No modo padrão, com as duas suítes em paralelo, testes de navegação do app falham às vezes por tempo de espera. A instabilidade é anterior: na `main` sem mudanças, o mesmo comando falhou em 1 de 3 execuções, no mesmo teste (`confirm-account-page`).

## Documentação

- **`.docs/DEVELOPMENT.md`:**
  - linha 43: tirar "O código anterior ao ADR 0012 ainda usa controllers" e manter a indicação da skill e do verificador;
  - "Estado atual": dizer que `auth` tem as quatro camadas e `health`, só `interface/` e `application/`.
- **`.docs/ARCHITECTURE.md`:** incluir na lista de decisões (linha 130) os ADRs 0012 e 0013, e também o 0011, que falta lá.
- **`.adrs/0013-refactor-slices-auth-health.md`:** aplicação do ADR 0012 às duas slices, com o mapa de endpoints, DA-01 a DA-04 e as consequências (nomes de classe mudam nos logs de inicialização do Nest; o fluxo de `forgot-password` tem um nome na rota e outro no código).
- **Sem mudança:** `README.md`, `.docs/QA.md`, `load/` e `infra/` não citam os nomes antigos. As citações em specs, planos e ADRs anteriores são históricas.

## Riscos

| Risco                                                                      | Mitigação                                                            |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Handler ou use case fora do módulo: rota em `404` ou erro de DI ao iniciar | Cada tarefa roda os testes HTTP, que sobem o `AppModule` inteiro     |
| `SessionGuard` esquecido ao separar `sign-out` ou `session`                | `@CurrentSession()` lança erro sem o guard, e há testes de `401`     |
| Mensagem ou status alterado ao mover código                                | Mover sem reescrever; os testes comparam o corpo inteiro             |
| Trocar o nome de um use case mudaria o `context` dos logs                  | Nenhum use case existente é renomeado                                |
| Git não reconhecer o `git mv` de um arquivo muito alterado                 | Mudar só o necessário; conferir com `git diff -M --stat origin/main` |
| Nomes das classes mudam nos logs de inicialização do Nest                  | Aceito (D-03): não são eventos da aplicação                          |

## Fora do escopo

Nenhum PF-xx ficou de fora. Também não entram:

- **Sessão única e transações nos repositórios (D-01):** decisão aceita nos ADRs 0006 e 0008. Citar no PR.
- **Pontos em que o padrão é omisso (D-05):** `process.env.APP_URL` em `application`, `@nestjs/common` em `infrastructure` e menções a bcrypt em `domain` ficam como estão.
- **Lacunas de teste** que esta refatoração não toca.
- **Specs, planos e ADRs anteriores,** que citam os controllers por registro histórico.
- **Bibliotecas:** nenhuma a instalar.

## QA manual

1. Com a API e o app no ar, fazer o ciclo completo: cadastro, confirmação pelo link, sign-out, sign-in, "esqueci a senha", redefinição e sign-in com a senha nova.
2. `curl -i http://localhost:3000/api/v1/health` responde `200` com `{"status":"ok"}`.
3. No dashboard "Auth", os eventos do ciclo aparecem como antes.
