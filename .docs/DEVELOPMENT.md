# Desenvolvimento

Regras aplicáveis a qualquer tarefa, mudança ou correção de código.

## Princípios de código

- **Clean Code** e **SOLID**.
- **DRY por padrão**, evitando abstração prematura: duplicação pontual (WET) é aceitável quando extrair uma abstração criaria acoplamento ou complexidade desnecessários.
- **TypeScript estrito**: o `base.json` já ativa `strict` e `noUncheckedIndexedAccess`; não relaxe flags para "resolver" erros.
- Siga o padrão e o estilo do código ao redor.
- Ferramental: **OXLint** para lint e **OXFmt** para formatação (configs na raiz e por workspace); **Lefthook + lint-staged** rodam ambos no `pre-commit`, e **commitlint** (`@commitlint/config-conventional`) valida a mensagem no hook `commit-msg`. Mensagens de commit seguem **Conventional Commits** (`tipo(escopo opcional): descrição`). Ao final de cada spec, o comando `/commit-and-push` do OpenCode (`.opencode/commands/commit-and-push.md`) analisa as mudanças, gera a mensagem, faz `git add`, commit e push com o trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`.

## Arquitetura (back-end)

Aplicar **camadas** combinadas com **Vertical Slices** (fatiar por domínio: `accounts`, `agents`, `connectors`, etc.). Estrutura-alvo:

```
apps/api/src/
├─ modules/
│  ├─ <domain>/
│  │  ├─ domain/          # entidades e serviços de domínio
│  │  ├─ application/     # casos de uso
│  │  ├─ infrastructure/  # implementações concretas (repositórios, eventos, filas)
│  │  └─ interface/       # um request handler por endpoint, schemas de entrada, guards
│  └─ shared/             # código e lógica compartilhados entre domínios
```

| Camada         | Responsabilidade                                                                        |
| -------------- | --------------------------------------------------------------------------------------- |
| Domain         | Entidades e serviços de domínio (regras de negócio puras)                               |
| Application    | Casos de uso                                                                            |
| Infrastructure | Implementações concretas: repositórios, mensageria/eventos, filas, integrações externas |
| Interface      | Endpoints HTTP, requests e handlers                                                     |
| Shared         | Arquivos e lógicas compartilhadas em `src/modules/shared`                               |

Estado atual: `apps/api` tem os módulos `health` e `auth` (sign-up, confirmação de conta, sign-in/sign-out, sessão única, esqueci a senha e redefinição de senha; `SessionGuard` + `@CurrentSession()` protegem endpoints autenticados; toda sessão nova nasce por `SessionRepository.start` ou `startExclusiveSession(tx, …)`, que revogam as anteriores) e o `shared` (`DatabaseService`, `EmailService`, `ZodValidationPipe`). `auth` tem as quatro camadas; `health`, só `interface/` e `application/`. Ver [ARCHITECTURE.md](./ARCHITECTURE.md).

Regras para módulos da API:

- **Hexagonal:** as dependências apontam para dentro. `domain` não importa framework nem outra camada; `application` só conhece `domain`; `infrastructure` implementa as portas de `domain`; `interface` nunca importa `infrastructure`. Só o `*.module.ts` liga portas a implementações.
- **Um use case por fluxo:** `application/<flow>.use-case.ts`, classe `<Flow>UseCase` com `execute()`, sem nada de HTTP.
- **Um request handler por endpoint:** `interface/<flow>.handler.ts`, classe `<Flow>Handler` com `handle()` e uma única rota. Handler e use case são 1:1, inclusive em endpoints triviais.
- Para achar e corrigir os desvios, use a skill `refactor-slices`; o padrão completo está em `.claude/skills/refactor-slices/references/architecture.md`, e `node .claude/skills/refactor-slices/scripts/check-slices.mjs` o verifica.
- Dependências injetadas com `@Inject(Token)` explícito no construtor; portas de domínio são classes abstratas (ex.: `UserRepository`, `PasswordHasher`) ligadas às implementações no módulo (`{ provide: UserRepository, useClass: DrizzleUserRepository }`).
- Acesso a dados só pelo Drizzle (`DatabaseService`), com o schema em `modules/<domínio>/infrastructure/*.schema.ts` e migrações geradas por `bun run db:generate`.
- **Migrações em branches paralelas:** o Drizzle só aplica migrações mais novas que a última aplicada. Se a `main` ganhou uma migração depois da sua, atualize a branch, apague a sua (o SQL, o snapshot e a entrada em `meta/_journal.json`) e rode `bun run db:generate` de novo. O `db:migrate` falha e cita o arquivo quando uma migração fica de fora. Nunca edite uma migração que já está na `main`.
- Validação de entrada com `zod` e `ZodValidationPipe` (`400` com `{ statusCode, message: "Validation failed", errors: { campo: [mensagem] } }`).
- Provedores de IA só pelas portas dos módulos e por `shared/ai`: nenhum use case importa LangChain nem SDK de provedor. Sem chave, lance `ProviderNotConfiguredError`; recusa do provedor vira `ProviderRefusalError`.
- Texto de fontes é dado de terceiros: entra no prompt só pelo `expert-prompt.ts`, que o delimita e escapa.
- URLs informadas por pessoas só são baixadas pelo `PageDownloader`, que recusa endereços internos inclusive após redirecionar.
- E-mails só pelo `EmailService`; casos de uso não conhecem o provedor (Mailtrap fora de produção, Resend em produção).

## Idioma do código e do produto

- Em **en-US**: código e identificadores, nomes de arquivos, rotas de páginas (`/auth/sign-up`), endpoints (`/api/v1/auth/sign-up`), payloads, mensagens de erro e de log da API, conteúdo de e-mails e todos os textos de UI.
- Em **pt-BR**: a documentação de `.docs/`, specs, planos e ADRs, e as mensagens de commit.
- Endpoints são versionados: tudo sob `/api/v1/*` (auth em `/api/v1/auth/*`). Páginas públicas de autenticação ficam em `/auth/*`; páginas privadas, em `/app/*`.

## Testes

- **TDD (Test-Driven Development)** como prática.
- Ao final de cada mudança, deve haver testes cobrindo os comportamentos alterados:
  - Unitários e de integração: **Vitest** (front-end e back-end).
  - E2E: **Playwright** (front-end) e **Supertest** (API).
- Estado atual: runners configurados e executáveis.
  - `bun run test` — Vitest em `apps/api` (`src/**/*.spec.ts`) e `apps/app` (`src/**/*.{test,spec}.{ts,tsx}` com Testing Library/jsdom).
  - Testes da API que usam banco rodam num Postgres em memória (**PGlite**, `test/support/test-database.ts`), migrado pelo mesmo código do `bun run db:migrate`, sem precisar de Docker; o `DatabaseService` é trocado com `overrideProvider(DatabaseService).useValue({ db })`. Testes nunca chamam provedores de e-mail reais: use um `EmailService` falso com o mesmo contrato (`send(message): Promise<void>`).
  - Testes nunca chamam provedores de IA nem o LangSmith: use o `FakeChatModel` e o `expert-app.ts` de `test/support/`, ou o servidor falso `scripts/ai-sink.ts` para os adapters.
  - `bun run test:weaviate` — isolamento e busca no Weaviate real (precisa do `infra:up`). Fica fora do `bun run test`, que não usa Docker.
  - `bun run evals` — qualidade das respostas com os modelos reais (ver [QA.md](./QA.md#avaliações-dos-experts)). Mudou as instruções de um expert ou o prompt? Rode-o e ajuste os casos em `apps/api/evals/cases.ts`.
  - `bun run test:e2e` — Supertest em `apps/api` (`test/**/*.e2e-spec.ts`) e Playwright em `apps/app` (`e2e/`). Instale o Chromium com `bunx playwright install chromium`.
  - O E2E do app sobe o Vite automaticamente via `webServer` do Playwright.
- Ao adicionar novos scripts ou runners, registre no `package.json`, no `turbo.json` e atualize [QA.md](./QA.md).

## Observabilidade (O11y)

- Stack **Grafana LGTM** (Logs, Grafana, Tempo/Traces, Mimir/Metrics) disponível localmente via `docker-compose.yml` (`bun run infra:up`). Grafana em `http://localhost:3002`, com datasources, os dashboards "API Overview" (visão geral) e "Auth" e os alertas já provisionados.
- A API exporta com **OpenTelemetry** (ADR 0009):
  - traces ao Tempo, métricas ao Mimir e logs ao Loki;
  - cada sinal só é ligado se a variável dele estiver no `.env`: `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT`, `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` (valores locais no `.env.example`);
  - `OTEL_SDK_DISABLED=true` desliga tudo, e sem a stack no ar a API funciona normalmente.
  - `OTEL_RESOURCE_ATTRIBUTES=service.instance.id=<nome>` é obrigatório quando mais de um processo da API exporta ao mesmo tempo, senão as métricas colidem.
- Desde o dia zero, novos fluxos devem emitir logs e ser integráveis à observabilidade.

### Como instrumentar um fluxo novo

- **Logs:** use `new Logger(<NomeDaClasse>.name)` do Nest com mensagens estruturadas, por exemplo `this.logger.warn({ event: "auth.sign_in.failed", reason: "invalid_credentials" })`.
  - O `AppLogger` (`modules/shared/telemetry/app-logger.ts`) imprime no console e exporta ao Loki.
  - `event` vira o corpo do log; os demais campos viram metadados estruturados; `trace_id`/`span_id` entram sozinhos.
  - Siga o padrão `<domínio>.<fluxo>.<resultado>` para `event`.
- **Métricas de negócio:** crie uma porta no `domain/` do módulo (como `auth/domain/auth-metrics.ts`), com os valores possíveis como união de tipos fechada.
  - Implemente-a em `infrastructure/` com `metrics.getMeter("chat-agents-api")` do `@opentelemetry/api`; sem provider registrado, é um no-op.
  - Nos testes, troque a porta por um falso ou use `MeterProvider` + `InMemoryMetricExporter` (exemplo em `auth/auth-observability.spec.ts`).
  - No Mimir, um contador `x.y` vira `x_y_total`, e um histograma em segundos vira `x_y_seconds_*`.
- **Atributos permitidos:**
  - labels de métrica só com valores de cardinalidade baixa e fixa (nunca ids, e-mail, token ou URL com parâmetros);
  - logs podem ter ids internos (`userId`, `sessionId`, `conversationId`, `sourceId`), nunca pergunta, resposta, conteúdo ou nome de arquivo, URL informada, senha, hash, tokens, cookies, corpo de requisição ou e-mail;
  - o `AppLogger` descarta chaves como `password`, `token`, `secret`, `cookie`, `authorization` e `email` e mascara e-mails, mas não conte com isso.
- **Chat e fontes:** métricas `chat.*` (`ChatMetrics`) e `sources.*` (`SourceMetrics`). O conteúdo das execuções só existe no LangSmith, quando ligado; o tracer é passado ao grafo por `createTracer`, que desliga o tracing implícito das bibliotecas LangChain.
- **Spans HTTP:** já são automáticos (instrumentações HTTP e Express, com `http.route`).
- **Banco e runtime:** também automáticos (`database-telemetry.ts` e `runtime-metrics.ts`, ADR 0010). Toda query feita pelo `DatabaseService` gera span e métrica, por operação e tabela, sem os valores.
- **Carga:** todo endpoint novo entra em `ENDPOINTS` (`load/k6/api.js`) e em um cenário de `load/k6/main.js`.
- **Dashboards:** versione o JSON em `infra/observability/grafana/provisioning/dashboards/json/`, usando os `uid` fixos `mimir`, `loki` e `tempo`. Em gráficos de barras com total, use `increase(...[$__interval])` com `interval` mínimo de `1m`; com `$__rate_interval` as janelas se sobrepõem e o total fica inflado.
- **Alertas:** ficam em `infra/observability/grafana/provisioning/alerting/api.yaml` e só são recarregados ao reiniciar o Grafana.

## UI

- **A11y:** todos os componentes devem ser acessíveis.
- **Responsividade:** todos os componentes devem funcionar em desktop, tablet e mobile.
- **Tema:** somente claro, seguindo [DESIGN.md](./DESIGN.md) e [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).
- Antes de tocar em UI, siga as skills obrigatórias de [AGENTS.md](./AGENTS.md).

## Documentação

- Manter a documentação em `.docs/` em **pt-BR**, atualizada quando decisões ou comandos mudarem.
- Toda entrega segue [RULES.md](./RULES.md) (plano, ADR e resumo final); toda spec executada termina com o comando `/commit-and-push` (`git add`, commit em Conventional Commits com co-autoria do OpenCode e push).
