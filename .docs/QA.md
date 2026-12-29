# QA

Checklist de qualidade obrigatório para qualquer mudança de código. Use os comandos **reais** do repositório (gerenciador: Bun).

## Comandos disponíveis (raiz)

| Comando               | O que faz                                                                                           |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| `bun run lint`        | Roda OXLint em todos os workspaces via Turborepo e nos scripts da raiz                              |
| `bun run format`      | Formata o monorepo com OXFmt                                                                        |
| `bun run codes:fix`   | Aplica OXLint `--fix` e OXFmt em todo o monorepo                                                    |
| `bun run types:check` | Checa tipos em todos os workspaces via Turborepo e nos scripts da raiz (`tsc --noEmit`)             |
| `bun run build`       | Build de todos os apps/pacotes via Turborepo                                                        |
| `bun run dev`         | Sobe `api` (3000) e `app` (5173) em modo desenvolvimento                                            |
| `bun run test`        | Executa testes Vitest (unitários/integração) em `apps/api` e `apps/app`                             |
| `bun run test:e2e`    | Executa E2E: Supertest da API e Playwright do app                                                   |
| `bun run infra:up`    | Sobe o PostgreSQL e a stack LGTM e espera o banco ficar pronto                                      |
| `bun run infra:down`  | Derruba o PostgreSQL e a stack LGTM, sem apagar os dados                                            |
| `bun run db:generate` | Gera uma migração SQL a partir do schema Drizzle em `apps/api/migrations/` (`drizzle-kit generate`) |
| `bun run db:migrate`  | Aplica as migrações pendentes no banco de `DATABASE_URL`                                            |
| `bun run env:setup`   | Cria o `.env` a partir do `.env.example`, se ele ainda não existir                                  |
| `bun run load:test`   | Roda os testes de carga da API com k6 (ver [Testes de carga](#testes-de-carga))                     |

### Rodar por workspace

```bash
bunx turbo run lint --filter=api
bunx turbo run types:check --filter=app
bunx turbo run build --filter=app
bun run --cwd apps/api test
bun run --cwd apps/api test:e2e
bun run --cwd apps/app test
bun run --cwd apps/app test:e2e
```

Scripts disponíveis em `apps/api` e `apps/app`: `dev`, `build`, `lint`, `format`, `codes:fix`, `types:check`, `test`, `test:e2e` (além de `start`/`preview`).

## Checklist por mudança

1. `bun run codes:fix` — aplica correções e formatação; ao rodar de novo, encerra com saída 0 sem alterações pendentes.
2. `bun run lint` — sem erros (e sem warnings, meta do repositório).
3. `bun run types:check` — sem erros de tipo.
4. `bun run build` — build bem-sucedido.
5. `bun run test` — todos os testes Vitest passando.
6. `bun run test:e2e` — E2E da API e do app passando (requer browsers do Playwright instalados: `bunx playwright install chromium`).
7. Ao final de uma spec, `/commit-and-push` — analisa o `git status`, gera a mensagem em Conventional Commits com co-autoria do OpenCode, faz `git add`, commit (hooks ativos) e push.

## Testes

- **API** (`apps/api`):
  - Vitest: `src/**/*.spec.ts` e `scripts/**/*.spec.ts` (migrações e ambiente dos scripts; integração `GET /api/v1/health`, `POST /api/v1/auth/sign-up`, `POST /api/v1/auth/confirm-account`, `GET /api/v1/auth/session`, `POST /api/v1/auth/sign-in`, `POST /api/v1/auth/sign-out` (sessão única, inclusive com sign-ins concorrentes), `POST /api/v1/auth/forgot-password` e `POST /api/v1/auth/reset-password` (troca atômica da senha, uso único do token e revogação de sessões) com Supertest + PGlite, e-mail de nova sessão, repositório de tokens de reset, `EmailService` com SDKs simulados, dependências; telemetria: `resolveTelemetryConfig`, `AppLogger` com exportador em memória e `auth-observability.spec.ts`, que executa os seis fluxos de auth com OpenTelemetry em memória e verifica `auth.events` e a ausência de senhas, tokens, cookies e e-mails nos logs e métricas).
  - E2E: `test/**/*.e2e-spec.ts` com Vitest + Supertest (`bun run --cwd apps/api test:e2e`).
- **App** (`apps/app`):
  - Vitest + Testing Library + jsdom: `src/**/*.{test,spec}.{ts,tsx}` (rotas e proteção de `/app/*`, páginas `/auth/sign-in`, `/auth/sign-up`, `/auth/confirm-account`, `/auth/forgot-password` e `/auth/reset-password` com `fetch` simulado (`src/test/mock-api.ts` responde à checagem de sessão do `AuthLayout`), sign-out e redirecionamento de autenticados em `/auth/*` e importação de `@repo/ui`).
  - Playwright: `e2e/**/*.spec.ts` (`ui.spec.ts`: rolagem horizontal em 375, 768 e 1440 px, link de pular ao conteúdo, teclado e movimento reduzido; demais: sign-up, sign-in → home → sign-out, confirmação de conta → home, redirecionamento de `/app/*` sem sessão e de autenticados em `/auth/*`, forgot-password e reset-password (forgot → link → nova senha → sign-in), com a API interceptada por `page.route`); para rodar em paralelo com outro worktree use `APP_PORT=<porta>`; o `webServer` do Playwright sobe o Vite em `http://localhost:5173` automaticamente (`bun run --cwd apps/app test:e2e`).

### Screenshots das telas

O `.mcp.json` registra o MCP do Playwright (`@playwright/mcp`, versão fixa, headless). Ao mudar o visual de uma tela, tire os screenshots com ele, com a API interceptada e só dados fictícios:

- `.screenshots/<nome>_before.png` e `<nome>_after.png` em 1440 × 900;
- `.screenshots/<nome>-mobile_before.png` e `<nome>-mobile_after.png` em 375 × 812;
- página inteira (`fullPage`), com o `_before` tirado antes da primeira mudança. Os nomes estão na spec `013`.

O servidor grava arquivos auxiliares em `test-results/playwright-mcp/`, ignorada pelo git. Depois de mudar o `.mcp.json`, reinicie a sessão do Claude Code.

## Infraestrutura local

Requer Docker Desktop em execução.

```bash
docker compose config --quiet     # valida o compose
bun run infra:up
docker compose ps                 # o postgres deve estar healthy
bun run db:migrate
bun run infra:down
docker ps                         # não deve restar containers da stack

# smoke LGTM (com a stack no ar)
curl http://localhost:3002/api/health   # Grafana
curl http://localhost:3100/ready        # Loki
curl http://localhost:3200/ready        # Tempo
curl http://localhost:9009/ready        # Mimir
```

### Smoke de telemetria da API

Com a stack no ar, as variáveis `OTEL_*` do `.env.example` no `.env` e `bun run dev`:

1. Executar fluxos de auth: pelo app em `http://localhost:5173` ou com `curl`, por exemplo um sign-in com senha errada.
2. No Grafana (`http://localhost:3002`), conferir:
   - **Connections → Data sources:** Mimir, Loki e Tempo provisionados, e o "Save & test" de cada um passa;
   - **Dashboards → chat-agents → API Overview:** "API status" em UP, endpoints, queries e logs com dados em até 30 s;
   - **Dashboards → chat-agents → Auth:** painéis com dados em até 30 s;
   - **Alerting → Alert rules → chat-agents:** oito regras sem erro; parar a API faz "API down" disparar em cerca de 3 min;
   - **Explore → Tempo:** trace `POST /api/v1/auth/sign-in` de `service.name = chat-agents-api`, com `http.route`; o botão de logs abre os logs do trace;
   - **Explore → Loki:** `{service_name="chat-agents-api"}` mostra o log (`event`, `context`, `trace_id`), e o `trace_id` abre o trace.
3. `docker compose stop` (só a LGTM): health e sign-in continuam respondendo igual. Depois, `docker compose start`.
4. Remover as variáveis `OTEL_EXPORTER_OTLP_*` (ou usar `OTEL_SDK_DISABLED=true`): a API sobe normalmente.

Mudanças em `infra/observability/` são aplicadas com `docker compose up -d --force-recreate grafana mimir tempo`.

Os scripts `infra:up` e `infra:down` falham com mensagem clara se o Docker não estiver disponível. O `db:migrate` falha se `DATABASE_URL` faltar, se o banco estiver fora do ar ou se uma migração não puder ser aplicada; nesse caso, nenhuma das pendentes entra.

## Testes de carga

Com `bun run infra:up` no ar e as variáveis `OTEL_*` no `.env`:

```bash
bun run load:test smoke    # ~1 min: todos os endpoints respondem como esperado
bun run load:test          # perfil load, ~7 min: tráfego normal com um pico; falha se passar dos limites
bun run load:test stress   # ~6 min: sobe até passar da capacidade de uma instância e volta
bun run load:test soak     # ~31 min: carga moderada e longa, para encher os dashboards
```

- **Isolamento:** o comando sobe uma segunda API na porta 3010 e a encerra no fim; a do `bun run dev` pode continuar no ar. Os e-mails vão para um servidor falso (porta 3011), nunca para o Mailtrap.
- **Dados:** as contas `@k6.chat-agents.test` são apagadas do banco local no fim (`--keep-data` as mantém). Métricas, logs e traces ficam na stack LGTM.
- **Falhas simuladas:** 2% dos e-mails falham de propósito, para alimentar "Failed emails" (`--email-failure-rate 0` desliga).
- **Alertas:** é esperado que "Emails failing" e "Many failed sign-ins" disparem; no `stress`, também os de latência.
- **Só a carga nos gráficos:** no Explore, filtre por `instance="load-test"`.
- **Resultado:** o k6 imprime o resumo por endpoint, e a saída é diferente de 0 se algum limite falhar. O log da API fica em `load/results/api.log`.
- **Limite conhecido:** hoje o perfil `load` falha no pico, porque o bcrypt satura com cerca de 5 hashes por segundo (ADR 0011). É um resultado real, não defeito do teste.
- **Cenários** (`load/k6/main.js`): `journey` (ciclo completo de uma conta), `browse` (health e sessão, em taxa alta) e `rejected` (4xx esperados). As taxas de cada perfil ficam em `load/k6/profiles.js`.

## Hooks de Git

- **Hooks de Git**:
  - `lefthook.yml` define `pre-commit` executando `bunx lint-staged` e `commit-msg` executando `bunx commitlint --edit {1}`.
  - `.lintstagedrc.json` roda `oxlint --fix` + `oxfmt` em arquivos JS/TS e `oxfmt` em JSON/CSS/Markdown/YAML/HTML.
  - `commitlint.config.mjs` estende `@commitlint/config-conventional`: mensagens devem seguir **Conventional Commits** (`tipo(escopo opcional): descrição`, ex.: `feat: adiciona validação de commits`). Tipos aceitos: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`.
  - Os hooks são instalados pelo script `prepare` (`lefthook install`) durante `bun install`. Para rodar manualmente: `bunx lefthook run pre-commit`; para validar uma mensagem: `bunx commitlint --edit <arquivo>` ou `echo "feat: algo" | bunx commitlint`.
- **Comando `/commit-and-push`** (`.opencode/commands/commit-and-push.md`): ao final de cada spec, inspeciona `git status`/diffs, gera a mensagem em Conventional Commits, valida com `bunx commitlint`, faz `git add -A`, commit (com os hooks ativos, sem `--no-verify`) e `git push`. Inclui o trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`. Requer remote configurado e branch ativa; caso contrário, para e reporta o bloqueio sem commitar. Mensagem manual de exemplo:
  ```text
  feat(infra): configura comando de commit e push

  Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>
  ```
