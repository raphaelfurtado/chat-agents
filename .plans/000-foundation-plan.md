# Plano de Implementação — Fundação

- **Spec:** `./.specs/000-foundation.md`
- **Data:** 2026-12-17
- **Status:** concluído

## Resumo

Substituir o template Turborepo (Next.js + ESLint/Prettier) por uma fundação com dois apps — `apps/api` (Nest.js, porta 3000) e `apps/app` (React + Vite, porta 5173) —, ferramental OXLint/OXFmt, hooks de Git, testes (Vitest, Supertest, Playwright), infra local (LGTM via Docker Compose + Supabase CLI) e documentação atualizada. O objetivo é deixar o repositório pronto para iniciar features de negócio na próxima spec.

## Contexto e premissas

- Premissas herdadas da spec:
  - Front-end é **React + Vite** (não Next.js), em `apps/app`, porta 5173.
  - API é **Nest.js** em `apps/api`, porta 3000; Grafana em 3002.
  - Supabase local é gerenciado pela **Supabase CLI**; o `docker-compose.yml` cobre apenas a stack **LGTM**.
  - Nenhuma feature de domínio, migração de domínio ou CI/CD nesta entrega.
  - O gerenciador de pacotes é **Bun**; não introduzir npm/pnpm/yarn.
- Restrições técnicas relevantes:
  - Template atual usa Next.js 16, ESLint 10 e Prettier 3; tudo isso será removido.
  - TypeScript 7.0.2 é o compilador instalado; exige `rootDir` explícito quando há `outDir` (validado em teste local). Decorators e `emitDecoratorMetadata` funcionam.
  - Docker CLI existe na máquina e o Docker Desktop pôde ser iniciado durante a implementação; a infra foi validada em execução.
  - Versões serão as estáveis atuais do registro (dez/2026), verificadas com `bun pm view`: Nest 12, React 19.3, Vite 8, Tailwind 4, Vitest 5, Playwright 1.66, OXLint 1.98, OXFmt 0.83.

## Decisões arquiteturais

| ID    | Decisão                                                                                             | Alternativas consideradas                     | Consequências                                                                         | ADR                        |
| ----- | --------------------------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------- |
| DA-01 | `apps/app` em React + Vite, SPA sem roteador nesta fundação                                         | Next.js (documentação anterior), React Router | Remove SSR/next/font; rota `/` é servida pelo Vite; features futuras decidem roteador | `./.adrs/0001-fundacao.md` |
| DA-02 | `apps/api` em Nest.js com `src/modules` + `src/modules/shared` e `GET /` de fumaça                  | Express puro, Fastify                         | Estrutura pronta para camadas + vertical slices; sem regra de negócio                 | `./.adrs/0001-fundacao.md` |
| DA-03 | OXLint + OXFmt substituem ESLint + Prettier                                                         | Manter ESLint/Prettier                        | Menos dependências, ferramenta única para lint/format; configs raiz                   | `./.adrs/0001-fundacao.md` |
| DA-04 | Hooks via Lefthook + lint-staged no `pre-commit`                                                    | Husky + lint-staged, sem hooks                | Lint/format automáticos nos arquivos em stage                                         | `./.adrs/0001-fundacao.md` |
| DA-05 | Testes: Vitest (API/app), Supertest (E2E API), Playwright (E2E app)                                 | Jest, Cypress                                 | Testes rápidos e alinhados à arquitetura-alvo                                         | `./.adrs/0001-fundacao.md` |
| DA-06 | Infra local: `docker-compose.yml` para LGTM + Supabase CLI                                          | Supabase declarado no compose                 | Evita duplicar a stack gerenciada pela CLI; `infra:up/down` orquestram ambos          | `./.adrs/0001-fundacao.md` |
| DA-07 | Scripts canônicos na raiz (`codes:fix`, `types:check`, `test`, `test:e2e`, `infra:*`, `db:migrate`) | Nomes antigos (`check-types`)                 | Docs, scripts e CA usam os mesmos nomes                                               | `./.adrs/0001-fundacao.md` |
| DA-08 | `@repo/ui` mantido como fonte TS consumida pelo app; sem build próprio                              | Publicar pacote compilado                     | Simples; Vite/TS resolvem `@repo/ui/*` via exports                                    | `./.adrs/0001-fundacao.md` |

## Estratégia de testes

- Seams/fronteiras testáveis:
  - **HTTP da API**: `GET /` via Supertest (Vitest de integração e E2E).
  - **DOM do app**: página `/` via Testing Library (Vitest) e Playwright (browser real).
  - **Consumo do `@repo/ui`**: teste do app importando `@repo/ui/button`.
  - **Ferramental**: comandos de raiz executados no QA (`codes:fix`, `types:check`, `build`, `test`, `test:e2e`).
- Unitários/integração/E2E implementados:
  - API: unitário do controller + integração `GET /` (Vitest/Supertest) + dependências (Supabase/bcrypt) e E2E `test/app.e2e-spec.ts` (Supertest).
  - App: teste de renderização do título (Vitest + Testing Library), importação de `@repo/ui/button` e bibliotecas da arquitetura-alvo (Vitest) + smoke Playwright de `/`.
- Ferramentas já instaladas vs. a configurar:
  - Já existia apenas TypeScript/Turbo. Vitest, Supertest, Playwright, Testing Library, jsdom e browsers foram instalados/configurados nesta entrega.

## Tarefas (fatias verticais)

- [x] **T1 — Remover o template e atualizar a raiz** (cobre CA-03)
  - Ação: excluir `apps/web`, `apps/docs` e `packages/eslint-config`; remover configs/deps de ESLint, Prettier e Next.js; atualizar `package.json`, `turbo.json`, `.gitignore` e `bun.lock` via Bun.
  - Arquivos prováveis: `package.json`, `turbo.json`, `.gitignore`, `packages/ui/*`, `packages/typescript-config/*`.
  - Teste/verificação: `rg` por `next`, `eslint`, `prettier`; `bun install`.

- [x] **T2 — Configurar OXLint/OXFmt, scripts e tasks** (cobre CA-04, CA-05)
  - Ação: criar `.oxlintrc.json`, `.oxfmtrc.json`, scripts `lint`, `format`, `codes:fix`, `types:check`, `build`, `dev`, `test`, `test:e2e`, `infra:*`, `db:migrate`; atualizar `turbo.json`; configs de lint/format por workspace.
  - Arquivos prováveis: `package.json`, `turbo.json`, `.oxlintrc.json`, `.oxfmtrc.json`, scripts dos workspaces.
  - Teste/verificação: `bun run codes:fix`, `bun run types:check`, `bun run lint`, `bun run format`.

- [x] **T3 — Ajustar `@repo/typescript-config`** (cobre CA-05, CA-13)
  - Ação: base estrita compartilhada; `nest.json`; `react-vite.json`; atualizar `react-library.json`; remover `nextjs.json`.
  - Arquivos prováveis: `packages/typescript-config/*.json`.
  - Teste/verificação: `bun run types:check` nos apps.

- [x] **T4 — Criar `apps/api` (Nest.js)** (cobre CA-01, CA-06, CA-07, CA-08, CA-13)
  - Ação: scaffold Nest com `GET /` → `{ "message": "Hello World" }`, `src/modules/shared` (Supabase service), scripts dev/build/test/e2e, Vitest + Supertest e testes de fumaça.
  - Arquivos prováveis: `apps/api/**`.
  - Teste/verificação: `bun run --cwd apps/api test`, `test:e2e`, `build`; Supertest de `GET /`.

- [x] **T5 — Criar `apps/app` (React + Vite)** (cobre CA-02, CA-06, CA-07, CA-08, CA-13)
  - Ação: scaffold Vite/React/TS, Tailwind v4 + base shadcn/ui com tokens pastel, página `/` com apenas `<h1>Hello World</h1>`, aliases, libs TanStack/date-fns, Vitest/Testing Library e Playwright smoke.
  - Arquivos prováveis: `apps/app/**`.
  - Teste/verificação: `bun run --cwd apps/app test`, `test:e2e`, `build`; smoke de `/`.

- [x] **T6 — Hooks de Git** (cobre CA-14)
  - Ação: `lefthook.yml` com `pre-commit` executando `lint-staged`; config de lint-staged com OXLint/OXFmt; instalar hooks.
  - Arquivos prováveis: `lefthook.yml`, `.lintstagedrc.json`, `package.json`.
  - Teste/verificação: `bunx lefthook install` e commit manual com arquivo em stage (ou inspeção + execução do comando).

- [x] **T7 — Infraestrutura local e env** (cobre CA-09, CA-10, CA-11, CA-12, CA-15)
  - Ação: `docker-compose.yml` LGTM (Grafana 3002, Loki, Tempo, Mimir) com volumes; configs mínimas; `supabase/config.toml`; scripts `infra:up`, `infra:down`, `db:migrate`; `.env.example`.
  - Arquivos prováveis: `docker-compose.yml`, `infra/observability/*`, `supabase/config.toml`, `scripts/*.ts`, `.env.example`.
  - Teste/verificação: `docker compose config`, `bun run infra:up/down`, `bun run db:migrate` (dependente de Docker).

- [x] **T8 — Atualizar documentação** (cobre CA-16)
  - Ação: atualizar `.docs/ARCHITECTURE.md`, `QA.md`, `DEVELOPMENT.md`, `DESIGN.md`, `DESIGN_SYSTEM.md`, `AGENTS.md`, `BUSINESS.md` (status) e `README.md`.
  - Arquivos prováveis: `.docs/*`, `README.md`.
  - Teste/verificação: `rg` por termos obsoletos (`Next.js`, `apps/web`, `apps/docs`, `ESLint`, `Prettier`, `next/font`).

- [x] **T9 — QA completo** (cobre CA-01..CA-16)
  - Ação: instalar browsers do Playwright; executar gate completo; corrigir falhas; registrar o que não pôde ser verificado.
  - Teste/verificação: `bun run codes:fix`, `bun run types:check`, `bun run build`, `bun run test`, `bun run test:e2e`; smoke manual de API/app quando possível.

- [x] **T10 — ADR e relatório final**
  - Ação: criar `.adrs/0001-fundacao.md`, atualizar checklist deste plano e emitir o relatório com ADRs, QA manual, arquivos, bibliotecas, racionais, CAs e caminhos.

## Rastreabilidade dos critérios de aceite

| Critério | Tarefa(s)  | Verificação                                         |
| -------- | ---------- | --------------------------------------------------- |
| CA-01    | T4, T9     | Supertest de `GET /` + execução da API              |
| CA-02    | T5, T9     | Teste de componente + Playwright de `/`             |
| CA-03    | T1, T9     | `rg` por termos do template                         |
| CA-04    | T2, T9     | `bun run codes:fix`                                 |
| CA-05    | T2, T3, T9 | `bun run types:check`                               |
| CA-06    | T4, T5, T9 | `bun run build`                                     |
| CA-07    | T4, T5, T9 | `bun run test`                                      |
| CA-08    | T4, T5, T9 | `bun run test:e2e`                                  |
| CA-09    | T7, T9     | `docker compose config` / `infra:up` + Grafana 3002 |
| CA-10    | T7, T9     | `supabase status`                                   |
| CA-11    | T7, T9     | `infra:up` / `infra:down`                           |
| CA-12    | T7, T9     | `db:migrate`                                        |
| CA-13    | T4, T5, T9 | inspeção de `package.json` + build/testes           |
| CA-14    | T6, T9     | inspeção + hook pre-commit                          |
| CA-15    | T7, T9     | revisão do `.env.example`                           |
| CA-16    | T8, T9     | revisão + `rg` de termos obsoletos                  |

## Bibliotecas a instalar

- **API:** `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/testing`, `reflect-metadata`, `rxjs`, `@supabase/supabase-js`, `bcrypt`, `@types/bcrypt` (dev), `vitest` (dev), `supertest` (dev), `@types/supertest` (dev), `tsc-watch` (dev), `typescript` (dev).
- **App:** `react`, `react-dom`, `vite` (dev), `@vitejs/plugin-react` (dev), `tailwindcss` (dev), `@tailwindcss/vite` (dev), `@tanstack/react-query`, `@tanstack/react-table`, `@tanstack/react-charts`, `date-fns`, `class-variance-authority`, `clsx`, `tailwind-merge`, `@radix-ui/react-slot`, `lucide-react`, `vitest` (dev), `jsdom` (dev), `@testing-library/react` (dev), `@testing-library/jest-dom` (dev), `@playwright/test` (dev), `@types/node` (dev), `@types/react` (dev), `@types/react-dom` (dev), `typescript` (dev), `@repo/ui`.
- **Raiz:** `oxlint`, `oxfmt`, `lefthook`, `lint-staged`, `supabase` (`2.122.1`), `typescript` (`7.0.2`), `@types/node` (dev), `turbo` (já instalado).
- **Motivo:** cumprir a stack-alvo da spec (CA-13) e viabilizar lint/format/testes/infra.

## Notas de execução

- **Nest CLI + TypeScript 7:** `nest build`/`nest start` falham porque o TypeScript 7.0.2 não expõe a API programática do compilador exigida pelo Nest CLI 12. Fallback adotado: `build` = `tsc -p tsconfig.build.json`; `dev` = `tsc-watch --project tsconfig.build.json --onSuccess "node dist/main.js"`; `@nestjs/cli` removido das dependências. `nest-cli.json` removido.
- **Supabase CLI:** a versão 3.7.0 gera `supabase/config.jsonc` e recomenda a nova stack; para cumprir `supabase/config.toml`, foi fixada a `2.122.1` (linha 2.x estável, tag `v2.stable`).
- **TypeScript 7:** `baseUrl` foi removido; o alias `@/*` do app usa `paths` sem `baseUrl`; `tsconfig.json` da raiz estende `./packages/typescript-config/base.json` (caminho relativo).
- **OXLint no app/UI:** `react/react-in-jsx-scope` desligado (JSX automático do Vite); `import/no-unassigned-import` desligado no app (imports de CSS e do setup de testes).
- **Turborepo:** `test` com `outputs: []` (sem cobertura configurada) para evitar avisos.
- **Hook:** validado com `bunx lefthook run pre-commit` em arquivo temporário em stage (formatação corrigida com saída 0; erro de lint bloqueou com saída 1); arquivo temporário removido.
- **Playwright:** Chromium e headless shell instalados via `bunx playwright install chromium`.
- **Infra:** Docker Desktop iniciado; stack LGTM e Supabase local subiram, Grafana/Loki/Tempo/Mimir responderam `ready`/`health`; `infra:down` removeu os containers; `db:migrate` testado sem pendências e com migração temporária (aplicada e depois removida; banco resetado com `supabase db reset`).

## QA e verificação manual

- Comandos automáticos:
  - `bun install`
  - `bun run codes:fix`
  - `bun run lint`
  - `bun run format`
  - `bun run types:check`
  - `bun run build`
  - `bun run test`
  - `bunx playwright install chromium` + `bun run test:e2e`
  - `docker compose config`
  - `bun run infra:up`, `bun run db:migrate`, `bun run infra:down`
- Passos manuais:
  - `bun run dev --filter=api` + `curl -i http://localhost:3000/` (200, JSON, body).
  - `bun run dev --filter=app` + abrir `http://localhost:5173/` (apenas `h1` "Hello World").
  - Com Docker: abrir `http://localhost:3002` e conferir containers `docker ps`.
  - Com Supabase: `bunx supabase status` e conferir API/DB locais.
  - Commit de teste com arquivo em stage para validar o hook `pre-commit`.

## Riscos e pontos em aberto

- **Docker daemon indisponível:** CA-09..CA-12 dependem de Docker Desktop em execução; validado neste ambiente com Docker ativo. Em ambientes sem Docker/CLI, `infra:up` e `db:migrate` falham com mensagem clara.
- **TS 7 + Nest CLI:** resolvido com fallback `tsc`/`tsc-watch`; reavaliar quando o TypeScript 7.1/Nest CLI voltarem a suportar a API programática.
- **Vitest + decorators:** os testes atuais não dependem de `emitDecoratorMetadata` (controllers sem dependências de construtor); se módulos futuros precisarem de DI por tipo nos testes, adotar `unplugin-swc` ou providers explícitos.
- **Tailwind v4 + shadcn:** base configurada manualmente com `@theme inline` e tokens pastel; validada por build e testes.
- **Playwright no Windows:** Chromium instalado; `webServer` sobe o Vite na 5173 com `reuseExistingServer` fora de CI.
- **Versões de imagens LGTM:** tags fixadas (`grafana/grafana:13.3.3`, `grafana/loki:3.7.11`, `grafana/tempo:2.10.11`, `grafana/mimir:3.2.7`) e validadas em execução.
- **Supabase CLI 2.x:** fixada para manter `supabase/config.toml`; migrar para 3.x exige decidir sobre `config.jsonc`.
