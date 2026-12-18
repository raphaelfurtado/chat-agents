# Plano de Implementação — Auth: Sign-up

- **Spec:** `./.specs/001-auth-sign-up.md`
- **Data:** 2026-12-18
- **Status:** concluído

## Resumo

Entregar o cadastro de contas de ponta a ponta: página `/auth/sign-up`, endpoint `POST /api/v1/auth/sign-up` com resposta sempre genérica (`202`), persistência via Drizzle (`users` + tokens de confirmação), e envio do e-mail de confirmação pelo `EmailService` (Mailtrap fora de produção, Resend em produção). Também estabelece as convenções compartilhadas pelas specs 002–005: en-US, `/api/v1`, Drizzle, roteador do app e `EmailService`.

## Contexto e premissas

- Premissas herdadas da spec: auth própria (sem Supabase Auth); Drizzle com migrações geradas em `supabase/migrations/` e aplicadas por `bun run db:migrate`; senha mínima de 8; token aleatório guardado só como hash (SHA-256), uso único, 24h; anti-enumeração (sempre `202`, e-mail só para e-mail novo, mesmo custo de bcrypt nos dois caminhos, envio fora do caminho da resposta); provedor de e-mail por `NODE_ENV`.
- Estado atual: API só com `GET /`, sem prefixo; app sem roteador; sem ORM, sem tabelas, sem e-mail.
- Ambiente: Docker Desktop não está em execução nesta sessão, então o Supabase local não está disponível. Testes de banco rodam em **PGlite** (Postgres 17 embutido em WASM) aplicando os arquivos SQL de `supabase/migrations/`; `bun run db:migrate` no Supabase real fica como verificação manual.
- A API roda com `node dist/main.js`, que não carrega `.env`; os scripts `dev`/`start` passam a usar `--env-file-if-exists=../../.env`.

## Decisões arquiteturais

| ID    | Decisão                                                                                                                                            | Alternativas consideradas                                 | Consequências                                                                                                                  | ADR                            |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| DA-01 | Drizzle (`drizzle-orm` 0.45) com driver `postgres` (postgres.js), conexão lazy em `DatabaseService` no `SharedModule`                              | `pg`; Supabase client com service role                    | Conexão só abre no primeiro uso (testes sem banco continuam rodando); tipo `Database` compartilhado entre postgres.js e PGlite | `./.adrs/0004-auth-sign-up.md` |
| DA-02 | `drizzle-kit generate` com `out: supabase/migrations` e `migrations.prefix: "supabase"`; aplicação continua via Supabase CLI                       | `drizzle-kit migrate`                                     | Um só diretório/comando de migração; a pasta `meta/` do drizzle-kit convive em `supabase/migrations/`                          | idem                           |
| DA-03 | RLS habilitado sem políticas em `users` e `account_confirmation_tokens`                                                                            | Deixar sem RLS                                            | A Data API do Supabase (chave anônima) não lê hashes; a API usa o papel `postgres`, que ignora RLS                             | idem                           |
| DA-04 | `EmailService` com `EmailProvider` (adapters `MailtrapEmailProvider` sandbox e `ResendEmailProvider`) escolhido por `NODE_ENV` na primeira chamada | Nodemailer/SMTP; seleção por injeção no módulo            | SDKs só nos adapters; credencial ausente falha com mensagem clara no primeiro envio                                            | idem                           |
| DA-05 | Validação com `zod` 4 (pipe próprio na API e schema equivalente no app)                                                                            | class-validator + class-transformer; pacote compartilhado | Duas cópias pequenas do schema (WET aceito: o API compila CJS com `tsc` e não consome fonte TS de pacote)                      | idem                           |
| DA-06 | Prefixo global `api/v1` aplicado por `configureApp()` (usado no `main.ts` e nos testes); `GET /` vira `GET /api/v1/health`                         | Prefixo por controller; Nest versioning                   | Testes e runtime com o mesmo setup                                                                                             | idem                           |
| DA-07 | App com `react-router` (modo data, `createBrowserRouter`), TanStack Query (`useMutation`) e proxy do Vite `/api` → API                             | `VITE_API_URL` absoluto + CORS                            | Sem CORS agora; cookies da 002 funcionam same-origin no dev                                                                    | idem                           |

## Estratégia de testes

- Seams (TDD):
  1. **HTTP `POST /api/v1/auth/sign-up`** via Supertest num app Nest real, com `DatabaseService` sobre PGlite (migração gerada aplicada) e `EmailService` fake. Cobre CA-01 a CA-04 e CA-08 (schema/migração/repositórios). Não cobre diferenças do Postgres do Supabase nem envio real.
  2. **`EmailService.send`** com os SDKs (`mailtrap`, `resend`) mockados. Cobre CA-09. Não cobre a rede dos provedores.
  3. **Página `/auth/sign-up`** (Testing Library, `fetch` mockado). Cobre CA-05. Não cobre a API real.
  4. **Roteador**: `/` redireciona para `/auth/sign-up` (memory router).
  5. **Playwright**: fluxo no browser com a rota da API interceptada (`page.route`). Cobre CA-05 em browser real.
  6. **Health**: `GET /api/v1/health` (unit + integração + e2e). Cobre CA-06.
- Ferramentas já instaladas: Vitest, Supertest, Testing Library, Playwright. Novas: PGlite (dev).

## Tarefas (fatias verticais)

- [x] **T1 — Prefixo `/api/v1` e health** (CA-06)
  - Ação: `configureApp()`, `HealthController` em `/health`, `main.ts` usa `configureApp`; atualizar testes de `GET /`.
  - Arquivos: `apps/api/src/app.setup.ts`, `app.module.ts`, `main.ts`, `modules/health/*`, testes.
- [x] **T2 — Drizzle + schema + migração** (CA-08)
  - Ação: `DatabaseService` lazy (`DATABASE_URL`), schema `users` (índice único em `lower(email)`) e `account_confirmation_tokens` (FK indexada, `token_hash` único), RLS, `drizzle.config.ts`, script `db:generate`, gerar migração, helper de teste PGlite.
  - Arquivos: `modules/shared/database/*`, `modules/auth/infrastructure/auth.schema.ts`, `apps/api/drizzle.config.ts`, `supabase/migrations/*`, `apps/api/test-support/*`.
- [x] **T3 — `EmailService`** (CA-09)
  - Ação: interface `EmailMessage`, adapters Mailtrap/Resend, seleção por `NODE_ENV`, erros de credencial, logs.
  - Arquivos: `modules/shared/email/*`.
- [x] **T4 — Sign-up na API** (CA-01, CA-02, CA-03, CA-04)
  - Ação: `ZodValidationPipe`, schema de entrada, caso de uso `SignUpUseCase` (hash sempre, insert com `ON CONFLICT DO NOTHING`, token na mesma transação, e-mail disparado sem `await`), repositório Drizzle, template do e-mail, controller `POST /auth/sign-up` (`202`).
  - Arquivos: `modules/auth/{domain,application,infrastructure,interface}/*`, `modules/shared/http/zod-validation.pipe.ts`.
- [x] **T5 — Roteador e página de sign-up** (CA-05)
  - Ação: carregar skills `frontend-design` e `web-design-guidelines`; `react-router`, `QueryClientProvider`, `AuthLayout`, `SignUpPage`, `Input`/`Label` no padrão shadcn, proxy do Vite, `lang="en"`, `/` → `/auth/sign-up`, 404 simples; atualizar testes antigos.
  - Arquivos: `apps/app/src/{app,features/auth,components/ui,lib}/*`, `vite.config.ts`, `index.html`, `e2e/*`.
- [x] **T6 — Documentação e env** (CA-07)
  - Ação: convenção en-US em `DEVELOPMENT.md`/`AGENTS.md`; `/api/v1`, rotas, Drizzle, `EmailService` e `db:generate` em `ARCHITECTURE.md`/`QA.md`; variáveis em `.env.example`.
- [x] **T7 — QA, ADR, commit** (CA-10)

## Rastreabilidade dos critérios de aceite

| Critério | Tarefa(s) | Verificação                                                                            |
| -------- | --------- | -------------------------------------------------------------------------------------- |
| CA-01    | T2, T4    | Supertest + PGlite (`sign-up.spec.ts`)                                                 |
| CA-02    | T4        | Supertest (casos de `400`)                                                             |
| CA-03    | T4        | Supertest comparando respostas + fake de e-mail + estado da conta                      |
| CA-04    | T3, T4    | Fake de e-mail recebe link `<APP_URL>/auth/confirm-account?token=`; manual no Mailtrap |
| CA-05    | T5        | Testing Library + Playwright                                                           |
| CA-06    | T1        | `bun run test` / `bun run test:e2e`                                                    |
| CA-07    | T6        | Revisão de `.docs/` e `.env.example`                                                   |
| CA-08    | T2        | Migração gerada aplicada no PGlite nos testes; `bun run db:migrate` manual com Docker  |
| CA-09    | T3        | `email.service.spec.ts` + busca por imports dos SDKs                                   |
| CA-10    | T7        | Gate de `QA.md`                                                                        |

## Bibliotecas a instalar

- API: `drizzle-orm@0.45.4`, `postgres@4.3.0` (ORM + driver), `zod@4.6.7` (validação), `resend@6.49.0` e `mailtrap@6.3.1` (adapters de e-mail); dev: `drizzle-kit@0.31.11` (geração de migração), `@electric-sql/pglite@0.6.3` (Postgres embutido nos testes).
- App: `react-router@8.5.5` (rotas), `zod@4.6.7` (validação no cliente).

## QA e verificação manual

- Comandos: `bun run codes:fix`, `bun run lint`, `bun run types:check`, `bun run build`, `bun run test`, `bun run test:e2e`.
- Manual (requer Docker e credenciais Mailtrap no `.env`): `bun run infra:up` → `bun run db:migrate` → `bun run dev` → cadastrar em `http://localhost:5173/auth/sign-up` → conferir e-mail na inbox de teste do Mailtrap → repetir com o mesmo e-mail e confirmar mesma mensagem e nenhum e-mail novo → conferir tabelas no Studio.

## Riscos e pontos em aberto

- Diferença entre PGlite e o Postgres do Supabase (baixa para este schema); mitigada pela verificação manual com `db:migrate`.
- A Supabase CLI precisa ignorar a pasta `meta/` do drizzle-kit em `supabase/migrations/`; verificar no `db:migrate` manual.
- Credenciais reais de Mailtrap/Resend não existem nesta sessão: envio real só na verificação manual.

## Resultado da execução

- Docker foi iniciado durante a execução: `bun run db:migrate` aplicou `20261218152827_create_auth_users.sql` no Supabase local (a CLI ignora `supabase/migrations/meta/`), e um sign-up real contra esse banco respondeu `202` duas vezes para o mesmo e-mail, com 1 usuário (hash `$2b$12$`) e 1 token de 24h.
- Ajustes fora do previsto: `lib` do `@repo/typescript-config/nest.json` para ES2023 (uso de `toSorted`, suportado pelo Node 24); regras do OXLint da API para classes `@Module` vazias e `import "reflect-metadata"` (avisos já existentes na fundação); `cleanup` do Testing Library registrado no setup do app (Vitest sem `globals`); tokens `--input` e `--ring` escurecidos para contraste 3:1; cores da paleta expostas como utilitários Tailwind.
- Envio real pelo Mailtrap/Resend não foi exercitado (sem credenciais nesta sessão): coberto por testes com SDKs simulados; verificação manual pendente.
