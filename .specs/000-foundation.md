# Fundação

- **Spec:** `000-foundation`
- **Status:** pronta para implementação
- **Data:** 2026-12-17

## Contexto

O repositório é hoje o template inicial do Turborepo (ver [ARCHITECTURE.md](../.docs/ARCHITECTURE.md)):

- Apps do template: `apps/web` (Next.js 16, porta 3000) e `apps/docs` (Next.js 16, porta 3001).
- Pacotes internos: `@repo/ui` (stubs `Button`, `Card`, `Code`), `@repo/eslint-config` e `@repo/typescript-config`.
- Ferramental atual: ESLint (flat config), Prettier, scripts `lint` e `check-types`.
- Ainda não existem: API Nest.js, app Vite, TailwindCSS, shadcn/ui, TanStack, Supabase local, stack LGTM, OXLint/OXFmt, hooks de Git, runner de testes e scripts de infraestrutura.

O produto (plataforma de experts/conectores) está descrito em [BUSINESS.md](../.docs/BUSINESS.md); a stack-alvo em [ARCHITECTURE.md](../.docs/ARCHITECTURE.md) e as regras de desenvolvimento em [DEVELOPMENT.md](../.docs/DEVELOPMENT.md).

Nesta spec, a direção do front-end muda em relação ao que está documentado: o cliente será **React.js + Vite** (não Next.js), e os apps do template serão removidos.

## Necessidade de negócio

Precisamos de uma fundação única e funcional para o monorepo, com dois projetos (`api` e `app`) já com as bibliotecas da arquitetura-alvo instaladas, qualidades mínimas garantidas (lint, formatação, tipos, build e testes executáveis) e infraestrutura local (Supabase e stack LGTM) pronta para desenvolvimento.

Sem essa base:

- cada feature começaria tendo que configurar ferramental, criar projetos e resolver conflitos de stack;
- as regras de qualidade (QA) e de arquitetura não seriam verificáveis desde o início;
- o ambiente local dependeria de passos manuais não padronizados.

Impactados: todas as pessoas e agentes que desenvolvem features no monorepo a partir de agora.

## Escopo

### Dentro do escopo

- Remover os apps do template `apps/web` e `apps/docs`, seus arquivos/configurações específicos de Next.js e os pacotes/configs que ficarem órfãos.
- Criar `apps/api` — projeto **Nest.js** com TypeScript estrito.
- Criar `apps/app` — projeto **React.js + Vite** com TypeScript estrito, TailwindCSS e base shadcn/ui.
- Instalar as bibliotecas da arquitetura-alvo aplicáveis à fundação (front-end e back-end), conforme [ARCHITECTURE.md](../.docs/ARCHITECTURE.md).
- Migrar o ferramental de lint/format de **ESLint + Prettier** para **OXLint + OXFmt**, removendo as ferramentas antigas.
- Configurar **Lefthook + lint-staged** para hooks de Git.
- Configurar **Vitest** nos dois apps e **Supertest** (E2E da API) e **Playwright** (E2E do app) com ao menos um teste simples de fumaça.
- Criar os comandos de raiz: `codes:fix`, `types:check`, `build`, `test`, `test:e2e`, `infra:up`, `infra:down`, `db:migrate` (além dos comandos de dev/lint/format).
- Criar a infraestrutura local: `docker-compose.yml` na raiz para a stack **LGTM** (Grafana, Loki, Tempo, Mimir) e configuração local do **Supabase** via Supabase CLI (`supabase/config.toml`), com `db:migrate` aplicando migrações no banco local.
- Criar arquivo(s) de variáveis de ambiente de exemplo (`.env.example`) para API/Supabase/observabilidade.
- Atualizar `.docs/` (ARCHITECTURE, QA, DEVELOPMENT, DESIGN/DESIGN_SYSTEM) e `README.md` para refletir o novo estado: Vite no lugar de Next.js, OXLint/OXFmt no lugar de ESLint/Prettier, novos apps e comandos.

### Fora do escopo

- Implementar features de negócio (experts, conectores, demandas, autenticação, CRUD).
- Modelo de dados, migrações de domínio e regras de negócio reais.
- Provisionar dashboards/datasources do Grafana, alertas ou instrumentação de O11y nos fluxos além do mínimo para a stack subir.
- Deploy na Vercel ou em qualquer ambiente remoto.
- Configuração de CI/CD.
- Migrar o `@repo/ui` para Tailwind/shadcn além do necessário para o app consumir a base (componentes de domínio ficam para features).

## O que fazer

### Apps e pacotes

- Remover `apps/web` e `apps/docs`, incluindo arquivos de Next.js (`next.config.*`, `app/`, `public/`, `next-env.d.ts`, fontes), dependências e scripts correspondentes.
- Remover `@repo/eslint-config` e configurações/dependências de ESLint, Prettier e `@next/eslint-plugin-next`; remover o script `format` baseado em Prettier.
- Ajustar `@repo/typescript-config` para servir aos dois novos apps (base estrita preservada: `strict`, `noUncheckedIndexedAccess`), com configs para Nest.js e para React/Vite; remover a config `nextjs.json`.
- Manter `@repo/ui` como biblioteca compartilhada, consumível pelo `apps/app`.
- Criar `apps/api` (Nest.js) com:
  - rota `GET /` respondendo `200`, `Content-Type: application/json` e corpo `{"message":"Hello World"}`;
  - estrutura base mínima de `src/modules/shared` e `src/modules` conforme [DEVELOPMENT.md](../.docs/DEVELOPMENT.md), sem regras de negócio;
  - bibliotecas instaladas: Supabase (client), bcrypt, Vitest, Supertest, Supertest/SuperTest types;
  - script de teste unitário/integração (Vitest) e E2E (Supertest) com pelo menos um teste, incluindo `GET /`.
- Criar `apps/app` (React.js + Vite + TypeScript) com:
  - rota `/` exibindo apenas um título (`h1`) "Hello World";
  - página inicial mínima, sem componentes de produto;
  - TailwindCSS e shadcn/ui configurados como base (utilitários e tokens do design system);
  - bibliotecas instaladas: `@repo/ui`, date-fns, TanStack Query, TanStack Table, TanStack Chart, Vitest, Playwright;
  - testes: Vitest com pelo menos um teste de componente/página e Playwright com smoke test de `/`.
  - configuração de aliases de importação compatível com `@repo/ui` e shadcn/ui.
- Configurar porta da API (3000) e do app Vite (5173) de forma consistente em `.env.example`, docs e comandos de dev.

### Ferramental e comandos (raiz)

- Configurar **OXLint** para lint e **OXFmt** para formatação nos workspaces e na raiz, com tarefas no `turbo.json`.
- Scripts da raiz:
  - `codes:fix` — aplica correções de lint (OXLint `--fix`) e formatação (OXFmt) em todo o monorepo, executável e com saída 0 quando não há problemas restantes;
  - `types:check` — checagem de tipos em todos os workspaces via Turborepo;
  - `lint` — lint via OXLint (falha com erros);
  - `format` — formatação via OXFmt;
  - `build` — build de todos os apps/pacotes via Turborepo;
  - `dev` — sobe `api` (3000) e `app` (5173) em modo desenvolvimento;
  - `test` — executa testes Vitest (unitários/integração) nos workspaces;
  - `test:e2e` — executa E2E (Supertest da API e Playwright do app);
  - `infra:up`, `infra:down`, `db:migrate` — ver infraestrutura.
- Configurar **Lefthook** (`lefthook.yml`) com hook `pre-commit` executando **lint-staged** (OXLint + OXFmt nos arquivos em stage).
- Atualizar `turbo.json` com as tasks necessárias (`build`, `lint`, `types:check`, `test`, entre outras compatíveis com Turborepo).

### Infraestrutura local

- `docker-compose.yml` na raiz definindo a stack **LGTM** (Grafana, Loki, Tempo, Mimir/Prometheus), com volumes persistentes e portas sem conflito com API (3000) e app (5173); Grafana acessível em `http://localhost:3002`.
- Configuração local do **Supabase** via Supabase CLI (`supabase/config.toml`), com `supabase start` subindo os serviços locais na API/DB padrão do CLI.
- `infra:up` — sobe a stack LGTM (`docker compose up -d`) e o Supabase local (`supabase start`), falhando com mensagem clara se Docker ou CLI não estiverem disponíveis.
- `infra:down` — derruba a stack LGTM (`docker compose down`) e o Supabase local (`supabase stop`).
- `db:migrate` — aplica as migrações pendentes no banco local do Supabase (usando Supabase CLI); quando não houver migrações pendentes, encerra com sucesso.
- `.env.example` na raiz e/ou nos apps documentando as variáveis usadas (URL da API, URL/credenciais locais do Supabase, endpoints de O11y).

### Documentação

- Atualizar `.docs/ARCHITECTURE.md` (estado atual, stack instalada, apps `api`/`app`, Vite, OXLint/OXFmt, infra), `.docs/QA.md` (comandos reais e checklist), `.docs/DEVELOPMENT.md` (estado dos testes e ferramentas), `.docs/DESIGN.md`/`.docs/DESIGN_SYSTEM.md` (remover referências a Next.js/`next/font` e refletir Vite/Tailwind/shadcn) e `README.md` (remover texto do template).

## O que não fazer

- Implementar features de domínio ou regras de negócio.
- Manter Next.js, `apps/web`, `apps/docs` ou ESLint/Prettier como ferramentas ativas.
- Criar um segundo gerenciador de pacotes (o gerenciador é Bun).
- Relaxar flags de TypeScript estrito para fazer o código compilar.
- Subir Supabase declarando seus containers manualmente no `docker-compose.yml` (usar Supabase CLI).
- Criar pipeline de CI, deploy ou provisionamento de Grafana além do necessário para a stack iniciar.

## Critérios de aceite

| ID    | Critério verificável                                                                                                                                                                                                                                                           | Como verificar                                                                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| CA-01 | Dado a API em execução, quando `GET http://localhost:3000/` é chamado, então responde `200` com `Content-Type: application/json` e corpo `{"message":"Hello World"}`.                                                                                                          | `bun run dev --filter=api` + `curl -i http://localhost:3000/` (ou teste Supertest)                                     |
| CA-02 | Dado o app em execução, quando `/` é acessado em `http://localhost:5173/`, então a página exibe apenas um título `h1` com o texto "Hello World".                                                                                                                               | `bun run dev --filter=app` e abrir a URL / smoke Playwright                                                            |
| CA-03 | Os diretórios e arquivos `apps/web`, `apps/docs`, `@repo/eslint-config`, configs de Next.js e dependências/scripts de ESLint e Prettier foram removidos do repositório.                                                                                                        | `rg` por `next`, `eslint`, `prettier` em `package.json`, `turbo.json` e diretórios de apps/pacotes; inspeção da árvore |
| CA-04 | `bun run codes:fix` existe na raiz, aplica correções OXLint e formatação OXFmt e encerra com saída 0 quando o código está limpo.                                                                                                                                               | `bun run codes:fix`                                                                                                    |
| CA-05 | `bun run types:check` executa a checagem de tipos em todos os workspaces e encerra com saída 0.                                                                                                                                                                                | `bun run types:check`                                                                                                  |
| CA-06 | `bun run build` gera o build de `apps/api` e `apps/app` com saída 0.                                                                                                                                                                                                           | `bun run build`                                                                                                        |
| CA-07 | `bun run test` executa Vitest em `apps/api` e `apps/app` e todos os testes passam (incluindo ao menos um teste para `GET /` e um para o título do app).                                                                                                                        | `bun run test`                                                                                                         |
| CA-08 | `bun run test:e2e` executa os testes E2E configurados (Supertest da API e Playwright do app) e passa; E2E de Playwright usa projeto/browsers instalados conforme documentação.                                                                                                 | `bun run test:e2e` (após `bunx playwright install chromium`)                                                           |
| CA-09 | O arquivo `docker-compose.yml` na raiz define a stack LGTM e, com Docker rodando, os containers sobem e o Grafana responde em `http://localhost:3002`.                                                                                                                         | `docker compose up -d` / `bun run infra:up` + abrir Grafana                                                            |
| CA-10 | O Supabase local está configurado em `supabase/config.toml` e sobe com `supabase start`.                                                                                                                                                                                       | `bunx supabase start` (ou `bun run infra:up`) + `bunx supabase status`                                                 |
| CA-11 | `bun run infra:up` sobe stack LGTM e Supabase local; `bun run infra:down` derruba ambos, sem containers/conteúdos remanescentes dos serviços da spec.                                                                                                                          | executar os dois comandos e conferir `docker ps` e `bunx supabase status`                                              |
| CA-12 | `bun run db:migrate` aplica migrações pendentes no banco local e encerra com 0 quando não há pendências.                                                                                                                                                                       | `bun run db:migrate` (com e sem migração pendente)                                                                     |
| CA-13 | As bibliotecas da arquitetura-alvo aplicáveis estão instaladas e importáveis nos respectivos apps: API (Nest.js, Supabase client, bcrypt, Vitest, Supertest); app (React, Vite, TailwindCSS, shadcn/ui, date-fns, TanStack Query/Table/Chart, Vitest, Playwright, `@repo/ui`). | inspeção dos `package.json`, build e testes                                                                            |
| CA-14 | `lefthook.yml` e config de lint-staged existem, e o hook `pre-commit` executa lint/format nos arquivos em stage.                                                                                                                                                               | inspeção da config + teste manual de commit com arquivo em stage                                                       |
| CA-15 | `.env.example` existe documentando as variáveis de ambiente necessárias (API, Supabase local, O11y).                                                                                                                                                                           | revisão do arquivo                                                                                                     |
| CA-16 | `.docs/` e `README.md` refletem o estado real (Vite, `apps/api`, `apps/app`, OXLint/OXFmt, comandos e infra) sem referências ativas a Next.js, ESLint/Prettier ou apps do template.                                                                                            | revisão dos documentos e `rg` por termos obsoletos                                                                     |

## Decisões e premissas

- **Front-end React.js + Vite em `apps/app`:** o cliente será React + Vite (porta 5173), substituindo a referência a Next.js da arquitetura-alvo.
  - **Motivo:** decisão de produto confirmada pelo responsável; simplifica o cliente focado no app.
  - **Impacto se mudar:** trocar para Next.js/SSR exigiria recriar o app, revisar `DESIGN.md`/`DESIGN_SYSTEM.md` e a configuração de rotas/fontes.
- **Remover `apps/web` e `apps/docs`:** os apps do template Next.js serão excluídos.
  - **Motivo:** definição de escopo; evita coexistência de stacks conflitantes.
  - **Impacto se mudar:** manter os apps exigiria preservar Next.js e dependências associadas.
- **API em `apps/api` (Nest.js, porta 3000):** projeto Nest.js separado no monorepo.
  - **Motivo:** atendem à arquitetura-alvo de back-end e à estrutura em camadas de [DEVELOPMENT.md](../.docs/DEVELOPMENT.md).
  - **Impacto se mudar:** outro framework/porta exige ajustar scripts de dev, `.env.example` e docs.
- **Supabase local via CLI + `docker-compose.yml` para LGTM:** o compose da raiz cobre apenas a stack LGTM; o Supabase é gerenciado pelo Supabase CLI (`supabase start`/`stop`).
  - **Motivo:** o Supabase CLI já gerencia seu próprio Docker Compose; declarar os containers manualmente duplicaria e divergiria da CLI.
  - **Impacto se mudar:** centralizar tudo em um compose exigiria manter manualmente a stack do Supabase.
- **OXLint + OXFmt substituem ESLint + Prettier:** todas as configs/dependências de ESLint/Prettier serão removidas.
  - **Motivo:** está na arquitetura-alvo ("remover todos os pontos implementados que conflitem com o novo planejado").
  - **Impacto se mudar:** manter ESLint/Prettier exige reintroduzir configs e scripts conflitantes.
- **Hooks via Lefthook + lint-staged:** hook `pre-commit` roda lint/format nos arquivos alterados.
  - **Motivo:** previsto na arquitetura-alvo.
  - **Impacto se mudar:** sem hooks, a qualidade depende só do fluxo manual/CI.
- **Scripts canônicos na raiz:** `codes:fix`, `types:check`, `test`, `test:e2e`, `infra:up`, `infra:down`, `db:migrate`; além de `lint`, `format`, `build`, `dev`. A documentação de QA será atualizada para usar esses nomes.
  - **Motivo:** nomes requisitados na spec; consistência entre código, scripts e docs.
  - **Impacto se mudar:** renomear scripts exige atualizar `QA.md`, `.docs/` e README.
- **Testes mínimos de fumaça:** Vitest para API e app, Supertest para E2E da API e Playwright para smoke do app.
  - **Motivo:** atender ao pedido de testes executáveis já na fundação e às ferramentas da arquitetura-alvo.
  - **Impacto se mudar:** adicionar/remover runners exige atualizar scripts, QA e docs.
- **Docker e Supabase CLI como pré-requisitos do ambiente:** `infra:up`/`db:migrate` dependem de Docker em execução e Supabase CLI (e Bun/Node já existentes).
  - **Motivo:** a CLI controla o Supabase local.
  - **Impacto se mudar:** ambientes sem Docker/CLI não conseguirão rodar a infra local.
- **Portas locais:** API 3000, app 5173, Grafana 3002.
  - **Motivo:** portas padrão de Nest/Vite e evitar conflito com a API.
  - **Impacto se mudar:** atualizar `.env.example`, compose e docs.
- **Sem features de negócio nesta entrega:** apenas fundação e estrutura mínima.
  - **Motivo:** spec explícita ("não implementar feature completa").
  - **Impacto se mudar:** expande o escopo e exige novas specs.

## Pontos em aberto

- [ ] Definir, no plano de implementação, as versões exatas das bibliotecas a instalar (compatibilidade com TypeScript 7/Bun). (não bloqueante)

## Resultado esperado

Monorepo com dois apps funcionais — `apps/api` (Nest.js, `GET /` com `{"message":"Hello World"}`) e `apps/app` (React + Vite, `/` com título "Hello World") — com Tailwind/shadcn, bibliotecas da arquitetura-alvo instaladas, testes executando, lint (OXLint) e formatação (OXFmt) via `codes:fix`, tipagem via `types:check`, build funcionando, hooks de Git configurados, infra local (stack LGTM no `docker-compose.yml` e Supabase local via CLI) operável por `infra:up`/`infra:down`/`db:migrate`, e documentação `.docs/` e README atualizados. O repositório fica pronto para iniciar features reais na próxima spec.
