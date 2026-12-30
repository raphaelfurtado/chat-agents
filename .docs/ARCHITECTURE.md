# Arquitetura

Este documento descreve o **estado atual** do repositório e a direção planejada para as próximas features.

## Estado atual

### Monorepo

```
chat-agents/
├─ apps/
│  ├─ api/                       # Nest.js, porta 3000
│  │  ├─ src/
│  │  │  ├─ main.ts              # bootstrap HTTP (PORT ou 3000) com configureApp()
│  │  │  ├─ app.setup.ts         # prefixo global /api/v1 (runtime e testes)
│  │  │  ├─ app.module.ts
│  │  │  └─ modules/
│  │  │     ├─ health/           # GET /api/v1/health → {"status":"ok"}
│  │  │     ├─ auth/             # sign-up, confirmação de conta, sign-in/sign-out, sessão única (SessionGuard), forgot-password e reset-password
│  │  │     ├─ experts/          # os nove experts: instruções, sugestões e cor (GET /api/v1/experts)
│  │  │     ├─ sources/          # fontes: envio, deduplicação, extração, chunks e vetores
│  │  │     ├─ chat/             # conversas, grafo LangGraph, streaming SSE e mídias geradas
│  │  │     └─ shared/           # DatabaseService (Drizzle), EmailService, ZodValidationPipe, ai/ (modelos e provedores), telemetry/ (OpenTelemetry + AppLogger)
│  │  ├─ src/studio/             # o mesmo grafo, exposto ao LangSmith Studio (langgraph.json)
│  │  ├─ evals/                  # avaliações dos experts: casos, documentos fictícios e notas
│  │  ├─ drizzle.config.ts       # gera migrações em migrations/
│  │  ├─ migrations/             # SQL gerado pelo drizzle-kit + meta/
│  │  ├─ scripts/                # banco e ambiente usados pelos scripts da raiz (migrações, DATABASE_URL)
│  │  └─ test/                   # E2E com Supertest (Vitest) e support/test-database.ts (PGlite)
│  └─ app/                       # React + Vite, porta 5173
│     ├─ src/
│     │  ├─ main.tsx             # QueryClientProvider + RouterProvider
│     │  ├─ app/routes.tsx       # / → /app, /auth/*, /app/* (AppLayout com sessão), 404
│     │  ├─ features/auth/       # AuthLayout, /auth/sign-in, /auth/sign-up, /auth/confirm-account, /auth/forgot-password, /auth/reset-password, sessão e sign-out
│     │  ├─ features/chat/       # home (/app), conversa (/app/chats/:id), barra inferior e Markdown
│     │  ├─ features/sources/    # painel de fontes
│     │  ├─ index.css            # Tailwind v4 + tokens pastel + @font-face
│     │  ├─ components/          # SplitPage, RoundTable, Brand e outras composições
│     │  ├─ components/ui/       # base shadcn/ui (Button, Input, Label, Alert, TextLink, Spinner)
│     │  ├─ lib/                 # cn (utils.ts) e cliente HTTP (api-client.ts)
│     │  ├─ assets/fonts/        # Besley, Schibsted Grotesk e Geist Mono
│     │  └─ test/setup.ts
│     ├─ e2e/sign-up.spec.ts     # Playwright do fluxo de sign-up (API interceptada)
│     ├─ e2e/confirm-account.spec.ts # Playwright da confirmação e da área privada (API interceptada)
│     ├─ e2e/ui.spec.ts          # responsividade, teclado e movimento reduzido
│     ├─ public/favicon.svg
│     ├─ components.json         # config shadcn/ui
│     └─ vite.config.ts
├─ packages/
│  ├─ ui/                        # @repo/ui — componentes React (fonte TS)
│  └─ typescript-config/         # @repo/typescript-config
├─ infra/observability/          # loki.yaml, tempo.yaml, mimir.yaml, grafana/provisioning/ (datasources, dashboards e alertas)
├─ load/                         # testes de carga: cenários do k6 (k6/) e preload que desvia os e-mails
├─ scripts/                      # infra-up.ts, infra-down.ts, stack-up.ts, env-setup.ts, db-migrate.ts, load-test.ts
├─ docker-compose.yml            # PostgreSQL, Weaviate, stack LGTM e, no profile `app`, API, app e servidor LangGraph
├─ .docs/                        # documentação do projeto
├─ .opencode/commands/           # comandos do OpenCode (commit-and-push)
├─ .claude/                      # skills do Claude Code (sincronizadas com .agents/skills), agents e hooks
├─ .specs/ .plans/ .adrs/        # specs, planos e decisões arquiteturais
├─ turbo.json                    # tasks do monorepo
└─ package.json                  # workspaces: apps/*, packages/*
```

### Stack instalada

| Ferramenta           | Versão / observação                                                                                                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bun                  | `1.4.4` (gerenciador e runtime de scripts)                                                                                                                                                                                |
| Node.js              | `>=24`                                                                                                                                                                                                                    |
| Turborepo            | `^2.11.15`                                                                                                                                                                                                                |
| TypeScript           | `7.0.2` (`strict`, `noUncheckedIndexedAccess`, `strictNullChecks`)                                                                                                                                                        |
| API — Nest.js        | `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` `12.7.2`                                                                                                                                                     |
| API — bcrypt         | `bcrypt` `6.0.0`                                                                                                                                                                                                          |
| API — banco (ORM)    | `drizzle-orm` `0.45.4` + `postgres` `4.3.0`; `drizzle-kit` `0.31.11` (dev)                                                                                                                                                |
| API — e-mail         | `mailtrap` `6.3.1` (non-production), `resend` `6.49.0` (production)                                                                                                                                                       |
| API/App — validação  | `zod` `4.6.7`                                                                                                                                                                                                             |
| App — rotas          | `react-router` `8.5.5`                                                                                                                                                                                                    |
| App — React          | `react` / `react-dom` `19.3.1`                                                                                                                                                                                            |
| App — Vite           | `vite` `8.4.4` + `@vitejs/plugin-react` `6.3.1`                                                                                                                                                                           |
| App — TailwindCSS    | `tailwindcss` `4.3.5` + `@tailwindcss/vite` `4.3.5`                                                                                                                                                                       |
| App — shadcn/ui base | config manual (`components.json`, `cn`, `Button` com Radix Slot + CVA)                                                                                                                                                    |
| App — dados/datas    | TanStack Query `5.108.8`, Table `9.3.1`, Charts `1.5.1`, date-fns `4.4.0`                                                                                                                                                 |
| Testes — runners     | Vitest `5.1.2`, Supertest `7.3.2`, Playwright `1.66.1`                                                                                                                                                                    |
| Testes — apoio (app) | Testing Library `16.3.3`, jest-dom `8.0.0`, jsdom `31.3.0`                                                                                                                                                                |
| Testes — apoio (API) | `@electric-sql/pglite` `0.6.3` (Postgres em memória com as migrações reais)                                                                                                                                               |
| Lint/format          | OXLint `1.98.0` + OXFmt `0.83.0`                                                                                                                                                                                          |
| Hooks                | Lefthook `2.3.3` + lint-staged `17.7.0`                                                                                                                                                                                   |
| Commits              | commitlint `21.3.0` + Conventional Commits, comando `/commit-and-push`                                                                                                                                                    |
| API — telemetria     | OpenTelemetry: `@opentelemetry/api` `1.10.0`, `sdk-trace`/`sdk-metrics`/`sdk-logs` `3.2.0`, exportadores OTLP/HTTP e `instrumentation-http` `0.303.0`, `instrumentation-express` `0.75.0`, `import-in-the-middle` `3.7.2` |
| API — experts        | `@langchain/core` `1.5.7`, `langgraph` `1.8.2`, `anthropic` `1.6.12`, `openai` `1.9.1`, `classic` `1.0.68`, `textsplitters` `1.0.2`, `weaviate` `1.1.0`; `langsmith` `0.16.3`; `@langchain/langgraph-cli` `1.10.3` (dev)  |
| API — mídia          | `openai` `7.82.1` (imagens) e `@google/genai` `3.12.0` (vídeos e transcrição)                                                                                                                                             |
| API — fontes         | `weaviate-client` `3.15.4`, `unpdf` `3.1.1`, `cheerio` `1.2.0`, `music-metadata` `13.11.0`, `undici` `8.14.1`, `ipaddr.js` `2.5.0`                                                                                        |
| App — Markdown       | `react-markdown` `10.1.0` + `remark-gfm` `4.0.1`                                                                                                                                                                          |
| Infra                | Docker Compose, PostgreSQL `17.12` (imagem oficial), Weaviate `1.38.0`                                                                                                                                                    |

### Workspaces

- `apps/api` (`api`): API Nest.js na porta 3000. Todos os endpoints ficam sob `/api/v1` (`configureApp()` em `src/app.setup.ts`, usado pelo `main.ts` e pelos testes); `GET /api/v1/health` responde `{"status":"ok"}`. Módulos: `health`, `auth` (`POST /api/v1/auth/sign-up`, `POST /api/v1/auth/confirm-account`, `GET /api/v1/auth/session`, `POST /api/v1/auth/sign-in`, `POST /api/v1/auth/sign-out`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password` (troca a senha, consome o token e revoga todas as sessões numa transação); sessão única por pessoa: criar sessão revoga as anteriores; exporta `SessionGuard` e `SessionRepository` com `findActive`, `start`, `revoke` e `revokeAllForUser`) e `shared` (`DatabaseService`, `EmailService`, `ZodValidationPipe` e `telemetry/`: SDK do OpenTelemetry e `AppLogger`). O `main.ts` importa `./instrumentation` antes de tudo, o que liga a telemetria quando há endpoints OTel no `.env` (ver "Observabilidade" abaixo). Scripts: `dev` (`tsc-watch` + `node --env-file-if-exists=../../.env dist/main.js`), `build` (`tsc -p tsconfig.build.json`), `start` (também carrega o `.env` da raiz), `lint`, `format`, `codes:fix`, `types:check`, `test` (Vitest), `test:e2e` (Vitest + Supertest) e `db:generate` (`drizzle-kit generate`).
- `apps/app` (`app`): SPA React + Vite na porta 5173, com `react-router` (`src/app/routes.tsx`): `/` redireciona para `/app`, páginas públicas em `/auth/*` (`sign-in`, `sign-up`, `confirm-account`, `forgot-password`, `reset-password`; o `AuthLayout` manda quem já tem sessão para `/app`, exceto nos caminhos de `SESSION_REDIRECT_EXEMPT_PATHS`: `/auth/confirm-account` e `/auth/reset-password`), área privada em `/app/*` protegida pelo `AppLayout` (consulta `GET /api/v1/auth/session`; sem sessão → `/auth/sign-in`; botão "Sign out" no cabeçalho), 404 para o resto. A sessão é um cookie `httpOnly` same-origin graças ao proxy. Chamadas à API usam caminhos relativos (`/api/v1/...`), e o Vite faz proxy de `/api` para `API_URL` (lido do `.env` da raiz, padrão `http://localhost:3000`). Tailwind v4 configurado via `@tailwindcss/vite`, tokens pastel e base shadcn/ui em `src/index.css`, `src/lib/utils.ts` e `src/components/ui/` (ver [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)); fontes declaradas via `@font-face`. Scripts: `dev`, `build`, `preview`, `lint`, `format`, `codes:fix`, `types:check`, `test` (Vitest + Testing Library) e `test:e2e` (Playwright).
- `packages/ui` (`@repo/ui`): componentes React compartilhados, exportados via `./*` → `./src/*.tsx` (ex.: `@repo/ui/button`). Hoje contém `Button` (exige `appName`), `Card` e `Code` como stubs iniciais.
- `packages/typescript-config` (`@repo/typescript-config`): `base.json`, `nest.json`, `react-vite.json` e `react-library.json`.

### Ferramental na raiz

- **OXLint**: `.oxlintrc.json` na raiz (plugins typescript, unicorn, oxc, import, react, jsx-a11y, promise, node, vitest; `correctness` como erro e `suspicious` como warn) e `.oxlintrc.json` por workspace.
- **OXFmt**: `.oxfmtrc.json` na raiz (`printWidth` 100, aspas duplas, ponto e vírgula, `trailingComma: all`) com ignores para `node_modules`, builds, caches, lockfiles, `.agents/.claude/.hermes` e fontes.
- **TypeScript**: `tsconfig.json` na raiz para `scripts/**/*.ts`; configs dos workspaces estendem `@repo/typescript-config`.
- **Lefthook + lint-staged + commitlint**: `lefthook.yml` executa `bunx lint-staged` no `pre-commit` e `bunx commitlint --edit {1}` no `commit-msg`; `.lintstagedrc.json` roda `oxlint --fix` + `oxfmt` em arquivos JS/TS e `oxfmt` em JSON/CSS/Markdown/YAML/HTML. `commitlint.config.mjs` estende `@commitlint/config-conventional` (Conventional Commits: `tipo(escopo): descrição`).
- **Comando `/commit-and-push`**: `.opencode/commands/commit-and-push.md` define o comando do OpenCode que analisa as mudanças pendentes, gera a mensagem em Conventional Commits com o trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`, faz `git add -A`, commit (com hooks ativos) e push; é executado ao final de cada spec pelo `implement-me`.
- **Infra**: `scripts/lib/infra.ts` centraliza execução cross-platform de comandos, e verificação do Docker. O acesso ao banco dos scripts fica em `apps/api/scripts/`, onde estão as dependências.

### Tasks do Turborepo

- `build`: depende de `^build`, considera `.env*` nas inputs e gera `dist/**`.
- `dev`: persistente e sem cache.
- `lint`: depende de `^lint`.
- `format`, `codes:fix`: sem cache.
- `types:check`: depende de `^types:check`.
- `test`: depende de `^build`, sem outputs.
- `test:e2e`: depende de `^build`, sem cache.

### Infraestrutura local

- **LGTM** (`docker-compose.yml` + `infra/observability/`):
  - Grafana `13.3.3` em `http://localhost:3002` (mapeada para `3000`), volume `grafana-data`. Datasources Mimir/Loki/Tempo (`uid` `mimir`, `loki`, `tempo`) os dashboards "API Overview" e "Auth" e as regras de alerta são provisionados a cada start a partir de `infra/observability/grafana/provisioning/`.
  - Loki `3.7.11` em `http://localhost:3100` (OTLP em `/otlp/v1/logs`), volume `loki-data`, config `loki.yaml`.
  - Tempo `2.10.11` em `http://localhost:3200`, OTLP em `4317`/`4318`, retenção de 24 h, volume `tempo-data`, config `tempo.yaml`.
  - Mimir `3.2.7` em `http://localhost:9009` (OTLP em `/otlp/v1/metrics`, nomes com sufixos Prometheus e amostra zero no início das séries), volume `mimir-data`, config `mimir.yaml`.
- **PostgreSQL** `17.12` em `127.0.0.1:5432`, banco `chat_agents`, volume `postgres-data`; migrações em `apps/api/migrations/`. O `infra:down` mantém os dados.
- **Weaviate** `1.38.0` em `127.0.0.1:8080` (gRPC em `50051`), sem autenticação e por isso só nesta máquina, volume `weaviate-data`.
- **Aplicação** (profile `app`, só com `bun run stack:up`): `api` (3000), `app` (5173) e `langgraph` (2024), em `127.0.0.1`; arquivos no volume `api-storage`. O `infra:up` não os inicia, para o `bun run dev` usar as portas.
- **Scripts**: `bun run infra:up`, `bun run infra:down`, `bun run stack:up`, `bun run env:setup`, `bun run db:generate`, `bun run db:migrate`, `bun run load:test` (k6 `2.4.0` pela imagem Docker; ver [QA.md](./QA.md#testes-de-carga) e ADR 0011).

### Convenções da API e do app

- **Idioma:** código, identificadores, rotas de páginas, endpoints, payloads, mensagens da API, e-mails e textos de UI em **en-US**; a documentação em `.docs/` continua em pt-BR (ver [DEVELOPMENT.md](./DEVELOPMENT.md)).
- **Versionamento da API:** todo endpoint fica sob `/api/v1/*`; os de autenticação sob `/api/v1/auth/*`.
- **Rotas do app:** páginas de autenticação são públicas e ficam em `/auth/*`; páginas autenticadas ficam em `/app/*`, protegidas por sessão (cookie `httpOnly` `session`, token opaco guardado como hash na tabela `sessions`, 7 dias; ver ADR 0005).
- **Acesso a dados:** Drizzle ORM sobre PostgreSQL via `DATABASE_URL`, a única configuração de banco. Localmente, a API e os scripts usam o valor do `.env` da raiz; sem ele, a variável de ambiente. A conexão é aberta sob demanda pelo `DatabaseService` (`modules/shared/database`). O schema de cada tabela fica no módulo dono (`modules/<domínio>/infrastructure/*.schema.ts`).
- **Migrações:** altere o schema e rode `bun run db:generate` (gera `apps/api/migrations/<timestamp>_<nome>.sql` e atualiza `apps/api/migrations/meta/`); aplique com `bun run db:migrate`, que usa o migrador do Drizzle em uma única transação e falha se alguma migração ficar de fora. Não escreva à mão SQL de tabelas que estão no schema do Drizzle.
- **Observabilidade:** `src/instrumentation.ts` (primeira importação do `main.ts`) liga o SDK do OpenTelemetry quando `OTEL_EXPORTER_OTLP_{TRACES,METRICS,LOGS}_ENDPOINT` estão definidos; cada sinal é opcional, e `OTEL_SDK_DISABLED=true` desliga tudo. Traces vão ao Tempo, métricas ao Mimir e logs ao Loki, direto por OTLP/HTTP. Spans e a métrica `http.server.request.duration` vêm das instrumentações HTTP e Express (com `http.route`, via hook ESM do `import-in-the-middle`, Node `>=24.11.1`). Todo `Logger` do Nest passa pelo `AppLogger`, que também exporta para o Loki com `trace_id`. Resultados de auth são contados em `auth.events` (`auth_events_total`) pela porta `AuthMetrics`. Detalhes em [DEVELOPMENT.md](./DEVELOPMENT.md#observabilidade-o11y) e no ADR 0009.
- **E-mails:** sempre pelo `EmailService` (`modules/shared/email`). Com `NODE_ENV=production` o envio é feito pelo **Resend** (`RESEND_API_KEY`); em qualquer outro valor (ou sem `NODE_ENV`), pela inbox de teste (sandbox) do **Mailtrap** (`MAILTRAP_API_TOKEN`, `MAILTRAP_SANDBOX_ID`). O remetente vem de `EMAIL_FROM`/`EMAIL_FROM_NAME`. Só os adapters em `modules/shared/email/providers/` importam os SDKs.

### Decisões arquiteturais

Registradas em [`./.adrs/`](../.adrs/): fundação em [`0001-fundacao.md`](../.adrs/0001-fundacao.md); convenções de API, dados, e-mail e rotas do app em [`0004-auth-sign-up.md`](../.adrs/0004-auth-sign-up.md); sessão, confirmação de conta e área privada em [`0005-002-auth-confirm-account.md`](../.adrs/0005-002-auth-confirm-account.md); tokens de reset de senha em [`0007-004-auth-forgot-password.md`](../.adrs/0007-004-auth-forgot-password.md); redefinição de senha em [`0008-005-auth-reset-password.md`](../.adrs/0008-005-auth-reset-password.md); sign-in, sessão única e sign-out em [`0006-003-auth-sign-in.md`](../.adrs/0006-003-auth-sign-in.md); observabilidade da API (OpenTelemetry + LGTM) em [`0009-006-api-observability.md`](../.adrs/0009-006-api-observability.md); dashboard geral, telemetria de banco e runtime e alertas em [`0010-007-api-dashboard.md`](../.adrs/0010-007-api-dashboard.md); testes de carga com k6 em [`0011-008-api-load-test.md`](../.adrs/0011-008-api-load-test.md); slices hexagonais, com um request handler e um use case por endpoint, em [`0012-request-handlers-e-hexagonal.md`](../.adrs/0012-request-handlers-e-hexagonal.md), aplicadas a `auth` e `health` em [`0013-refactor-slices-auth-health.md`](../.adrs/0013-refactor-slices-auth-health.md); PostgreSQL nativo e migrações pelo Drizzle em [`0015-native-postgres.md`](../.adrs/0015-native-postgres.md); identidade visual, componentes de UI e MCP do Playwright em [`0016-ui-redesign.md`](../.adrs/0016-ui-redesign.md); experts, fontes e chat em [`0017-expert-agents.md`](../.adrs/0017-expert-agents.md).

### Experts, fontes e chat

Decisões e alternativas no [ADR 0017](../.adrs/0017-expert-agents.md).

```
app ──SSE──► API (Nest) ── grafo LangGraph: retrieve → respond → generateMedia
              │                 │              │               │
              │             Weaviate       Claude/GPT    OpenAI / Gemini
              └─ PostgreSQL (conversas e fontes) e pasta STORAGE_DIR (arquivos e mídias)
```

- **Endpoints**, todos com sessão: `GET /experts`; `GET /sources`, `POST /sources/files`, `POST /sources/urls`, `POST /sources/:id/retry`, `DELETE /sources/:id`; `POST /chats`, `GET /chats/:id`, `POST /chats/:id/messages`, `GET /chats/:id/stream`, `POST /chats/:id/stop`, `POST /chats/:id/retry`; `GET /media/:id`. Recurso de outra pessoa responde `404`.
- **Um grafo** para os nove experts, com `expertId` como parâmetro. Ele roda dentro da API; o serviço `langgraph` do Compose serve só ao Studio.
- **Streaming (SSE):** `snapshot` com o que já existe, depois `delta`, `media` e `done`. A resposta continua no servidor se a página for fechada.
- **Fontes:** `(user_id, content_key)` é único no PostgreSQL, o que garante a deduplicação. Cada pessoa é um tenant do Weaviate. O arquivo original fica em `STORAGE_DIR/<userId>/`.
- **Uma única instância da API.** Respostas e processamentos em curso ficam em memória. Ao iniciar, a API marca como interrompido o que encontrar em andamento, inclusive o de outra instância ligada ao mesmo banco: não use o chat no `bun run dev` enquanto sobe o `stack:up` ou o `load:test`.
- **Modelos** por variável de ambiente (`CHAT_MODEL`, `VISION_MODEL`, `IMAGE_MODEL`, `VIDEO_MODEL`, `TRANSCRIPTION_MODEL`). O de embeddings é fixo: trocá-lo inutilizaria os vetores existentes. O `gpt-image-2` tem desligamento anunciado para 2027-02-10.

#### O que sai da máquina

| Destino   | O que recebe                                                                    | Como evitar                                     |
| --------- | ------------------------------------------------------------------------------- | ----------------------------------------------- |
| Anthropic | Mensagens, trechos das fontes e imagens enviadas                                | `CHAT_MODEL` e `VISION_MODEL` de outro provedor |
| OpenAI    | Texto das fontes e perguntas (embeddings) e pedidos de imagem                   | Sem a chave, não há fontes nem imagens          |
| Gemini    | Áudios e vídeos enviados, apagados do Gemini após a leitura, e pedidos de vídeo | Sem a chave, não há áudio nem vídeo             |
| LangSmith | Perguntas, respostas e trechos das fontes de cada execução                      | `LANGSMITH_TRACING=false` (padrão)              |

Imagens, áudios e vídeos enviados nunca vão ao LangSmith. A stack LGTM é local e não recebe conteúdo algum.

## Direção planejada

- **Back-end**: evoluir `apps/api/src/modules` com camadas + Vertical Slices por domínio (`auth`, `experts`, `sources` e `chat` já existem), conforme [DEVELOPMENT.md](./DEVELOPMENT.md).
- **Front-end**: telas de produto na área privada `/app/*` no `apps/app`, consumindo `@repo/ui` e as bases de Tailwind/shadcn.
- **Produto**: integrações externas (Notion, Google Drive etc.), lista de conversas e workspaces, em specs próprias.
- **Banco de dados**: PostgreSQL, com migrações versionadas em `apps/api/migrations/`.
- **Observabilidade**: a API já exporta traces, métricas e logs (spec `006`); com dashboard geral, telemetria de banco e alertas (ADR 0010); próximos passos previstos são telemetria do front-end e notificação dos alertas, em specs próprias.
- **Deploy e CI/CD**: fora do escopo desta fundação; definir em spec futura (alvo previsto: Vercel + um PostgreSQL gerenciado, com fornecedor a definir).
