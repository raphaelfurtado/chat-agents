# Agentes

Guia de entrada para qualquer agente de código (ou pessoa) que for trabalhar neste repositório. Documentação em português (pt-BR).

## Contexto rápido

- Monorepo **Turborepo** com **Bun** (gerenciador de pacotes e runtime de scripts), **TypeScript 7** em modo `strict`.
- **API:** `apps/api` — Nest.js, porta `3000`, endpoints versionados em `/api/v1/*` (`GET /api/v1/health`, `POST /api/v1/auth/sign-up`, `POST /api/v1/auth/confirm-account`, `GET /api/v1/auth/session`, `POST /api/v1/auth/sign-in`, `POST /api/v1/auth/sign-out`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`; experts, fontes e chat em [ARCHITECTURE.md](./ARCHITECTURE.md#experts-fontes-e-chat)), LangChain.js + LangGraph, Weaviate, Drizzle ORM sobre PostgreSQL (`DATABASE_URL`), bcrypt, zod e `EmailService` (Mailtrap fora de produção, Resend em produção).
- **App:** `apps/app` — React 19 + Vite, porta `5173` (SPA com `react-router`: páginas públicas em `/auth/*`, privadas em `/app/*`; `/` leva a `/app`, que exige sessão), TailwindCSS v4 + base shadcn/ui, TanStack Query/Table/Charts e date-fns.
- **Idioma:** código, rotas, endpoints e textos de UI em **en-US**; documentação em pt-BR (ver [DEVELOPMENT.md](./DEVELOPMENT.md#idioma-do-código-e-do-produto)).
- **Pacotes internos:** `@repo/ui` (componentes compartilhados em fonte TS) e `@repo/typescript-config`.
- **Ferramentas:** OXLint (lint), OXFmt (formatação), Lefthook + lint-staged (hooks), commitlint + Conventional Commits (mensagens de commit), comando `/commit-and-push` do OpenCode (commit + push ao final de cada spec), Vitest/Supertest/Playwright (testes), Docker Compose (PostgreSQL, Weaviate e stack LGTM, com Grafana provisionado; o projeto inteiro com `bun run stack:up`) e OpenTelemetry na API (traces, métricas e logs opcionais via `OTEL_EXPORTER_OTLP_*_ENDPOINT`; ver [DEVELOPMENT.md](./DEVELOPMENT.md#observabilidade-o11y)).
- O produto e a visão de negócio estão em [BUSINESS.md](./BUSINESS.md); o estado atual e a direção planejada em [ARCHITECTURE.md](./ARCHITECTURE.md).

## Regras obrigatórias para agentes

1. **UI/Design:** antes de tocar em qualquer UI, carregue e siga as skills `frontend-design` e `web-design-guidelines` (quando disponíveis no ambiente). Se alguma delas não estiver disponível, avise explicitamente e siga [DESIGN.md](./DESIGN.md) e [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).
2. **Skill por contexto:** identifique o domínio da tarefa e procure a skill correspondente antes de codar. Exemplos:
   - Banco de dados/PostgreSQL → skill de Postgres
   - React/Vite → skill de React/frontend
   - Textos/copy → skill de copywriting
   - SEO → skill de SEO
3. **Plano e ADR:** toda tarefa de desenvolvimento segue o fluxo obrigatório de [RULES.md](./RULES.md) (plano em `./.plans/` antes de codar, ADR em `./.adrs/` e resumo ao final).
4. **Qualidade:** toda mudança de código deve passar pelos passos de [QA.md](./QA.md). Use os comandos canônicos da raiz (`bun run codes:fix`, `bun run lint`, `bun run types:check`, `bun run build`, `bun run test`, `bun run test:e2e`) e não presuma scripts ou bibliotecas que não existem no `package.json`.
5. **Padrões de código:** siga [DEVELOPMENT.md](./DEVELOPMENT.md), incluindo acessibilidade (A11y) e responsividade.
6. **Skills do projeto:** para transformar uma ideia em spec use `feature-concept` (entrevista profunda) ou `create-spec` (a partir de um prompt direto, salvando em `./.specs/<spec-name>.md`); para quebrar um prompt amplo (ex.: autenticação completa, CRUD) em várias specs pequenas, uma feature por spec, use `breakdown-specs`; para revisar/melhorar uma spec existente use `refine-spec`. Para executar uma spec de ponta a ponta (contexto → `feature-concept` → plano em `./.plans/` → implementação → QA → ADR/relatório → `/commit-and-push`) use `implement-me <spec-name>`. Para alinhar slices da API ao padrão arquitetural (hexagonal, um handler por endpoint, um use case por fluxo), com PR no final, use `refactor-slices`. Para revisar um PR do GitHub e publicar comentários e veredito (approve ou request changes), use `code-reviewr <link-do-PR>`.
7. **Commit e push:** ao final de cada spec executada, rode o comando `/commit-and-push` (definido em `.opencode/commands/commit-and-push.md`): ele analisa as mudanças pendentes, gera a mensagem em Conventional Commits com o trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`, faz `git add`, commit (com hooks ativos) e push. Sem remote configurado, reporte o bloqueio sem commitar.

## Ordem de leitura recomendada

| Ordem | Arquivo                                | Conteúdo                                                      |
| ----- | -------------------------------------- | ------------------------------------------------------------- |
| 1     | [RULES.md](./RULES.md)                 | Fluxo obrigatório de trabalho (spec, plano, ADR, entregáveis) |
| 2     | [BUSINESS.md](./BUSINESS.md)           | Visão de negócio e conceitos do produto                       |
| 3     | [ARCHITECTURE.md](./ARCHITECTURE.md)   | Estado atual do monorepo e direção planejada                  |
| 4     | [DEVELOPMENT.md](./DEVELOPMENT.md)     | Regras de arquitetura de código, testes, O11y, A11y           |
| 5     | [QA.md](./QA.md)                       | Comandos e checklist de qualidade                             |
| 6     | [DESIGN.md](./DESIGN.md)               | Direção visual, tema e paleta de cores                        |
| 7     | [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) | Componentização, `@repo/ui`, Tailwind e shadcn/ui             |

## Referências dos arquivos

- [ARCHITECTURE.md](./ARCHITECTURE.md): stack atual, estrutura do monorepo, scripts, infra e direção planejada.
- [BUSINESS.md](./BUSINESS.md): o que é o produto, conceitos de negócio e conectores externos.
- [DESIGN.md](./DESIGN.md): princípios visuais, tema claro, paleta e tipografia.
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md): estado do `@repo/ui`, shadcn/Tailwind e regras de UI.
- [DEVELOPMENT.md](./DEVELOPMENT.md): princípios, camadas, vertical slices, testes e observabilidade.
- [QA.md](./QA.md): comandos reais do projeto e gate de qualidade.
- [RULES.md](./RULES.md): regras de processo para planejamento e entrega.
