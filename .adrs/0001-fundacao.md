# ADR 0001 — Fundação do monorepo (API Nest.js + app React/Vite)

- **Data:** 2026-12-17
- **Status:** aceito
- **Spec relacionada:** `./.specs/000-foundation.md`

## Contexto

O repositório era o template inicial do Turborepo, com dois apps de demonstração e ferramental antigo de lint/format. A arquitetura-alvo do produto (plataforma de experts/conectores) exige uma base única com back-end Nest.js, cliente React, Supabase local, observabilidade LGTM, testes executáveis e regras de qualidade verificáveis desde o primeiro dia. A spec `000-foundation` definiu o escopo da fundação, sem features de domínio, e fixou React + Vite no lugar do framework anterior para o cliente.

## Decisão

1. **DA-01 — App React + Vite (`apps/app`, porta 5173):** SPA React 19 com Vite 8, sem roteador nesta fundação; rota `/` exibe apenas `h1` "Hello World". TailwindCSS v4 via `@tailwindcss/vite` com tokens pastel do design system em `@theme inline` (tema claro apenas) e base shadcn/ui (`components.json`, `cn`, `Button`). Fontes Geist/Geist Mono copiadas para `apps/app/src/assets/fonts` e carregadas via `@font-face`.
2. **DA-02 — API Nest.js (`apps/api`, porta 3000):** `AppModule` + `AppController` com `GET /` retornando `{"message":"Hello World"}`, e `SharedModule` em `src/modules/shared` com `SupabaseService` (cliente Supabase criado sob demanda). Estrutura pronta para evoluir em camadas + Vertical Slices.
3. **DA-03 — OXLint + OXFmt:** substituem as ferramentas anteriores de lint/format. Configs na raiz (`.oxlintrc.json`, `.oxfmtrc.json`) e por workspace; scripts `lint`, `format` e `codes:fix` na raiz e nos workspaces.
4. **DA-04 — Lefthook + lint-staged:** hook `pre-commit` executa `bunx lint-staged`, que roda `oxlint --fix` + `oxfmt` em arquivos JS/TS e `oxfmt` nos demais formatos suportados (`.lintstagedrc.json`).
5. **DA-05 — Testes:** Vitest para unitários/integração na API e no app (Testing Library + jsdom), Supertest para E2E da API (Vitest) e Playwright para smoke E2E do app (Chromium; `webServer` sobe o Vite automaticamente).
6. **DA-06 — Infra local:** `docker-compose.yml` na raiz para a stack LGTM (Grafana 13.3.3 na porta 3002, Loki 3.7.11 na 3100, Tempo 2.10.11 em 3200/4317/4318, Mimir 3.2.7 na 9009) com volumes nomeados e configs mínimas em `infra/observability/`; Supabase local gerenciado pela Supabase CLI (`supabase/config.toml`, migrações em `supabase/migrations/`). Scripts TypeScript em `scripts/` orquestram `infra:up`, `infra:down` e `db:migrate` com verificações de Docker/Supabase CLI.
7. **DA-07 — Scripts canônicos da raiz:** `codes:fix`, `types:check`, `lint`, `format`, `build`, `dev`, `test`, `test:e2e`, `infra:up`, `infra:down` e `db:migrate`, usando Turborepo para tarefas de workspace.
8. **DA-08 — `@repo/ui` como fonte TypeScript:** pacote compartilhado exportado via `./*` → `./src/*.tsx`, consumido diretamente por Vite/TS no app (sem etapa de build própria). O app importa `@repo/ui/button` em teste para garantir o consumo.

Complementos operacionais:

- **Build/dev da API com TypeScript 7:** o Nest CLI 12 ainda depende da API programática do compilador, indisponível no TypeScript 7.0.2. O build usa `tsc -p tsconfig.build.json` e o dev usa `tsc-watch --project tsconfig.build.json --onSuccess "node dist/main.js"`; o `@nestjs/cli` não é instalado.
- **Supabase CLI fixada em `2.122.1`:** a linha 3.x gera `supabase/config.jsonc` por padrão; a spec exige `supabase/config.toml`, produzido pela linha 2.x estável.
- **Configs de TS compartilhadas:** `base.json` (strict + `noUncheckedIndexedAccess`), `nest.json` (CommonJS/NodeNext, decorators, `emitDecoratorMetadata`), `react-vite.json` e `react-library.json`; `rootDir`/`outDir` ficam nos apps.

## Alternativas consideradas

- **Manter o framework anterior no cliente:** descartado pela decisão de produto e pela spec; simplifica o app focado no cliente e elimina SSR/`next/font`.
- **Express/Fastify puro na API:** descartado porque Nest.js atende à arquitetura-alvo e já traz estrutura modular/DI para camadas e slices.
- **Manter ESLint/Prettier:** descartado; a arquitetura-alvo pede remover ferramentas conflitantes e adotar OXLint/OXFmt.
- **Husky no lugar de Lefthook:** descartado; Lefthook é o padrão previsto na arquitetura-alvo e já integra lint-staged.
- **Declarar Supabase no `docker-compose.yml`:** descartado; a CLI já gerencia a stack do Supabase e declará-la manualmente duplicaria e divergiria da configuração oficial.
- **Publicar `@repo/ui` compilado:** descartado nesta fundação por adicionar etapa de build sem benefício imediato; Vite/TS resolvem o pacote fonte via exports.
- **Instalar `@nestjs/cli` e fixar TypeScript 6:** descartado; manter TypeScript 7 preserva a versão definida na arquitetura e `tsc` + `tsc-watch` cobrem build/dev com o mesmo resultado.

## Consequências

- **Positivas:** base única com apps funcionais e testáveis, comandos padronizados de QA, lint/format rápidos, hooks automáticos, infra local reproduzível e documentação alinhada ao código.
- **Negativas/riscos:** `tsc-watch` não oferece o mesmo modo watch do Nest CLI (ex.: geração automática de recursos), e um futuro retorno do Nest CLI exigirá TypeScript com API programática compatível. A Supabase CLI está presa à linha 2.x enquanto a spec exigir `config.toml`. Grafana sobe sem datasources/dashboards provisionados (fora do escopo).
- **Impacto em documentação, código, testes e operação:** `.docs/` e `README.md` refletem o novo estado; `turbo.json` concentra as tasks; testes de fumaça cobrem `GET /`, `/` do app, consumo de `@repo/ui` e importação das bibliotecas; `infra:up`/`db:migrate` dependem de Docker Desktop em execução e Supabase CLI instalada via Bun. Features de negócio, roteador do app, autenticação e CI/CD ficam para próximas specs.
