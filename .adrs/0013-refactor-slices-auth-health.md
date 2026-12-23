# ADR 0013 — `auth` e `health` no padrão de um handler e um use case por endpoint

- **Data:** 2026-12-22
- **Status:** aceito
- **Plano relacionado:** `./.plans/010-refactor-slices-auth-health-plan.md` (pedido direto, sem spec)

## Contexto

O ADR 0012 definiu o padrão das slices, mas `auth` e `health` são anteriores a ele: 6 controllers atendiam 8 endpoints, dois deles com duas rotas cada, e `GET /auth/session` e `GET /health` não tinham use case.

## Decisão

1. Cada endpoint passa a ter um handler e um use case. Rotas, status, payloads, cookies, logs e métricas da aplicação não mudam.

   | Endpoint (sob `/api/v1`)     | Handler                       | Use case                      |
   | ---------------------------- | ----------------------------- | ----------------------------- |
   | `POST /auth/sign-up`         | `SignUpHandler`               | `SignUpUseCase`               |
   | `POST /auth/confirm-account` | `ConfirmAccountHandler`       | `ConfirmAccountUseCase`       |
   | `GET /auth/session`          | `GetSessionHandler`           | `GetSessionUseCase` (novo)    |
   | `POST /auth/sign-in`         | `SignInHandler`               | `SignInUseCase`               |
   | `POST /auth/sign-out`        | `SignOutHandler`              | `SignOutUseCase`              |
   | `POST /auth/forgot-password` | `RequestPasswordResetHandler` | `RequestPasswordResetUseCase` |
   | `POST /auth/reset-password`  | `ResetPasswordHandler`        | `ResetPasswordUseCase`        |
   | `GET /health`                | `CheckHealthHandler`          | `CheckHealthUseCase` (novo)   |

2. O fluxo de `forgot-password` se chama `request-password-reset` no código, inclusive em `interface`. O nome do use case aparece no `context` dos logs, então quem se adapta é o handler. A rota, os eventos `auth.forgot_password.*`, a métrica e as mensagens mantêm o nome atual, por serem contrato externo.
3. Os dois use cases novos são síncronos e não emitem logs nem métricas: `GetSessionUseCase` devolve a pessoa da sessão, e `CheckHealthUseCase`, o status.
4. O `SessionGuard` continua autenticando. `GetSessionUseCase` recebe a sessão já resolvida e não consulta o banco.

## Alternativas consideradas

- **Renomear o use case para `ForgotPasswordUseCase`:** alinharia rota e código, mas mudaria o `context` dos logs.
- **Buscar a sessão dentro do `GetSessionUseCase`:** daria mais conteúdo ao use case, mas repetiria a consulta do guard e mudaria onde o `401` é decidido.

## Consequências

- **Positivas:** o `check-slices.mjs` passa sem violações nas duas slices, e nenhum teste precisou mudar.
- **Negativas e riscos:**
  - o fluxo de `forgot-password` tem um nome na rota e outro no código;
  - os nomes das classes mudam nos logs de inicialização do Nest;
  - há mais arquivos pequenos, dois deles com use cases de uma linha.
