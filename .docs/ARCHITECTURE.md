# Arquitetura

Este documento descreve o **estado atual** do repositório e a direção planejada para as próximas features.

## Estado atual

### Monorepo

```
chat-agents/
├─ apps/
│  ├─ api/                       # Nest.js, porta 3000
│  │  ├─ src/
│  │  │  ├─ main.ts              # bootstrap HTTP (PORT ou 3000)
│  │  │  ├─ app.module.ts
│  │  │  ├─ app.controller.ts    # GET / → {"message":"Hello World"}
│  │  │  └─ modules/shared/      # SupabaseService (lazy) e módulo compartilhado
│  │  └─ test/app.e2e-spec.ts    # E2E com Supertest (Vitest)
│  └─ app/                       # React + Vite, porta 5173
│     ├─ src/
│     │  ├─ main.tsx
│     │  ├─ App.tsx              # rota / com h1 "Hello World"
│     │  ├─ index.css            # Tailwind v4 + tokens pastel + @font-face
│     │  ├─ components/ui/       # base shadcn/ui (Button)
│     │  ├─ lib/utils.ts         # cn (clsx + tailwind-merge)
│     │  ├─ assets/fonts/        # GeistVF.woff e GeistMonoVF.woff
│     │  └─ test/setup.ts
│     ├─ e2e/smoke.spec.ts       # smoke Playwright de /
│     ├─ components.json         # config shadcn/ui
│     └─ vite.config.ts
├─ packages/
│  ├─ ui/                        # @repo/ui — componentes React (fonte TS)
│  └─ typescript-config/         # @repo/typescript-config
├─ infra/observability/          # loki.yaml, tempo.yaml, mimir.yaml
├─ scripts/                      # infra-up.ts, infra-down.ts, db-migrate.ts
├─ supabase/                     # config.toml, migrations/
├─ docker-compose.yml            # stack LGTM (Grafana, Loki, Tempo, Mimir)
├─ .docs/                        # documentação do projeto
├─ .opencode/commands/           # comandos do OpenCode (commit-and-push)
├─ .specs/ .plans/ .adrs/        # specs, planos e decisões arquiteturais
├─ turbo.json                    # tasks do monorepo
└─ package.json                  # workspaces: apps/*, packages/*
```

### Stack instalada

| Ferramenta            | Versão / observação                                                       |
| --------------------- | ------------------------------------------------------------------------- |
| Bun                   | `1.4.4` (gerenciador e runtime de scripts)                                |
| Node.js               | `>=24`                                                                    |
| Turborepo             | `^2.11.15`                                                                |
| TypeScript            | `7.0.2` (`strict`, `noUncheckedIndexedAccess`, `strictNullChecks`)        |
| API — Nest.js         | `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` `12.7.2`     |
| API — Supabase client | `@supabase/supabase-js` `2.120.1`                                         |
| API — bcrypt          | `bcrypt` `6.0.0`                                                          |
| App — React           | `react` / `react-dom` `19.3.1`                                            |
| App — Vite            | `vite` `8.4.4` + `@vitejs/plugin-react` `6.3.1`                           |
| App — TailwindCSS     | `tailwindcss` `4.3.5` + `@tailwindcss/vite` `4.3.5`                       |
| App — shadcn/ui base  | config manual (`components.json`, `cn`, `Button` com Radix Slot + CVA)    |
| App — dados/datas     | TanStack Query `5.108.8`, Table `9.3.1`, Charts `1.5.1`, date-fns `4.4.0` |
| Testes — runners      | Vitest `5.1.2`, Supertest `7.3.2`, Playwright `1.66.1`                    |
| Testes — apoio (app)  | Testing Library `16.3.3`, jest-dom `8.0.0`, jsdom `31.3.0`                |
| Lint/format           | OXLint `1.98.0` + OXFmt `0.83.0`                                          |
| Hooks                 | Lefthook `2.3.3` + lint-staged `17.7.0`                                   |
| Commits               | commitlint `21.3.0` + Conventional Commits, comando `/commit-and-push`    |
| Infra                 | Supabase CLI `2.122.1`, Docker Compose                                    |

### Workspaces

- `apps/api` (`api`): API Nest.js na porta 3000. Contém `GET /`, `AppModule` e `SharedModule` com `SupabaseService` (cliente Supabase criado sob demanda com `SUPABASE_URL` e `SUPABASE_ANON_KEY`). Scripts: `dev` (`tsc-watch` + `node dist/main.js`), `build` (`tsc -p tsconfig.build.json`), `start`, `lint`, `format`, `codes:fix`, `types:check`, `test` (Vitest) e `test:e2e` (Vitest + Supertest).
- `apps/app` (`app`): SPA React + Vite na porta 5173, sem roteador nesta fundação. Tailwind v4 configurado via `@tailwindcss/vite`, tokens pastel e base shadcn/ui em `src/index.css`, `src/lib/utils.ts` e `src/components/ui/button.tsx`; fontes Geist declaradas via `@font-face`. Scripts: `dev`, `build`, `preview`, `lint`, `format`, `codes:fix`, `types:check`, `test` (Vitest + Testing Library) e `test:e2e` (Playwright).
- `packages/ui` (`@repo/ui`): componentes React compartilhados, exportados via `./*` → `./src/*.tsx` (ex.: `@repo/ui/button`). Hoje contém `Button` (exige `appName`), `Card` e `Code` como stubs iniciais.
- `packages/typescript-config` (`@repo/typescript-config`): `base.json`, `nest.json`, `react-vite.json` e `react-library.json`.

### Ferramental na raiz

- **OXLint**: `.oxlintrc.json` na raiz (plugins typescript, unicorn, oxc, import, react, jsx-a11y, promise, node, vitest; `correctness` como erro e `suspicious` como warn) e `.oxlintrc.json` por workspace.
- **OXFmt**: `.oxfmtrc.json` na raiz (`printWidth` 100, aspas duplas, ponto e vírgula, `trailingComma: all`) com ignores para `node_modules`, builds, caches, lockfiles, `.agents/.claude/.hermes` e fontes.
- **TypeScript**: `tsconfig.json` na raiz para `scripts/**/*.ts`; configs dos workspaces estendem `@repo/typescript-config`.
- **Lefthook + lint-staged + commitlint**: `lefthook.yml` executa `bunx lint-staged` no `pre-commit` e `bunx commitlint --edit {1}` no `commit-msg`; `.lintstagedrc.json` roda `oxlint --fix` + `oxfmt` em arquivos JS/TS e `oxfmt` em JSON/CSS/Markdown/YAML/HTML. `commitlint.config.mjs` estende `@commitlint/config-conventional` (Conventional Commits: `tipo(escopo): descrição`).
- **Comando `/commit-and-push`**: `.opencode/commands/commit-and-push.md` define o comando do OpenCode que analisa as mudanças pendentes, gera a mensagem em Conventional Commits com o trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`, faz `git add -A`, commit (com hooks ativos) e push; é executado ao final de cada spec pelo `implement-me`.
- **Infra**: `scripts/lib/infra.ts` centraliza execução cross-platform de comandos, verificação do Docker/Supabase CLI e uso de `process.execPath` + `x supabase` (via `bunx`).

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
  - Grafana `13.3.3` em `http://localhost:3002` (mapeada para `3000`), volume `grafana-data`.
  - Loki `3.7.11` em `http://localhost:3100`, volume `loki-data`, config `loki.yaml`.
  - Tempo `2.10.11` em `http://localhost:3200`, OTLP em `4317`/`4318`, volume `tempo-data`, config `tempo.yaml`.
  - Mimir `3.2.7` em `http://localhost:9009`, volume `mimir-data`, config `mimir.yaml`.
- **Supabase local** (`supabase/config.toml`, gerado pela Supabase CLI): API/DB/Studio nas portas padrão `54321`/`54322`/`54323`, Mailpit em `54324`; migrações em `supabase/migrations/`.
- **Scripts**: `bun run infra:up`, `bun run infra:down`, `bun run db:migrate`.

### Decisões arquiteturais

Registradas em [`./.adrs/0001-fundacao.md`](../.adrs/0001-fundacao.md).

## Direção planejada

- **Back-end**: evoluir `apps/api/src/modules` com camadas + Vertical Slices por domínio (`accounts`, `agents`, `connectors` etc.), conforme [DEVELOPMENT.md](./DEVELOPMENT.md).
- **Front-end**: adicionar roteador e telas de produto no `apps/app`, consumindo `@repo/ui` e as bases de Tailwind/shadcn.
- **Produto**: implementar experts, conectores, demandas e autenticação em specs próprias.
- **Banco de dados**: PostgreSQL via Supabase, com migrações versionadas em `supabase/migrations/`.
- **Observabilidade**: stack LGTM já disponível localmente; instrumentação dos fluxos e dashboards entram com as features.
- **Deploy e CI/CD**: fora do escopo desta fundação; definir em spec futura (alvo previsto: Vercel + Supabase gerenciado).
