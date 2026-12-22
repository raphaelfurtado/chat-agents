# Plano de Implementação — Observabilidade da API com a stack LGTM

- **Spec:** `./.specs/006-api-observability.md`
- **Data:** 2026-12-22
- **Status:** concluído

## Resumo

Instrumentar a API Nest.js com OpenTelemetry (traces → Tempo, métricas → Mimir, logs → Loki via OTLP/HTTP, cada sinal opcional), registrar a métrica de negócio `auth.events` nos casos de uso de auth, provisionar datasources e o dashboard "Auth" no Grafana e ampliar a retenção do Tempo para 24 h.

## Contexto e premissas

- **Premissas herdadas da spec:**
  - exportação direta por sinal, sem Collector;
  - OTLP/HTTP;
  - ativação opt-in pelas variáveis `OTEL_EXPORTER_OTLP_{TRACES,METRICS,LOGS}_ENDPOINT`;
  - só as instrumentações HTTP e Express;
  - reaproveitar os logs estruturados existentes;
  - sem spans de banco;
  - retenção de traces de 24 h;
  - exportação de métricas a cada 15 s.
- **Confirmado pelo usuário (2026-12-22):**
  - retenção de 24 h;
  - troca das variáveis (remover `OTEL_EXPORTER_OTLP_ENDPOINT`, `LOKI_URL`, `TEMPO_URL`, `MIMIR_URL`);
  - atualizar também o `.env` local.
- **Auditoria `feature-concept`:** spec validada após o `refine-spec` desta sessão; sem perguntas bloqueantes restantes.
- **Restrições técnicas:**
  - saída CommonJS (`module: nodenext`, sem `"type": "module"`), então o SDK pode ser carregado pela primeira importação do `main.ts`;
  - Express 5 (`@nestjs/platform-express` 12);
  - testes rodam no Vitest, sem a stack.

## Decisões arquiteturais

| ID    | Decisão                                                                                                                                                                                                            | Alternativas consideradas                                                                                                  | Consequências                                                                                                      | ADR                                     |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| DA-01 | Montar os providers OTel manualmente (`NodeTracerProvider`, `MeterProvider`, `LoggerProvider`) em `modules/shared/telemetry/telemetry.ts`, ativando cada sinal só se o endpoint estiver definido.                  | `NodeSDK` (`sdk-node`): configura exportadores a partir do ambiente com padrão `localhost:4318`, o que contraria o opt-in. | Controle explícito; um arquivo a mais para manter.                                                                 | `./.adrs/0009-006-api-observability.md` |
| DA-02 | `AppLogger` (estende `ConsoleLogger`) registrado com `bufferLogs` + `app.useLogger`. Emite registros pela API global de logs do `@opentelemetry/api` 1.10: noop sem provider, e campos de objetos viram atributos. | Pino/Winston com transport Loki: nova dependência e reescrita dos logs.                                                    | Nenhum caso de uso muda para ter logs no Loki.                                                                     | idem                                    |
| DA-03 | Porta `AuthMetrics` (classe abstrata em `auth/domain/`) com `record({ event, outcome, reason? })`, implementada por `OtelAuthMetrics` (`auth/infrastructure/`) sobre a API global de métricas.                     | Implementação em `modules/shared`: a métrica é do domínio auth, e `shared` fica só com o SDK e o logger.                   | Ajuste de redação na spec: a implementação concreta fica em `auth/infrastructure/`; o SDK, em `shared/telemetry/`. | idem                                    |
| DA-04 | Provisionamento do Grafana por arquivos em `infra/observability/grafana/provisioning/`, com `uid` fixos (`loki`, `tempo`, `mimir`).                                                                                | Configuração manual.                                                                                                       | Reproduzível.                                                                                                      | idem                                    |

## Estratégia de testes

- **Seams:**
  - `resolveTelemetryConfig(env)` é uma função pura;
  - o `AppLogger` usa a API global de logs, testável com `LoggerProvider` + `InMemoryLogRecordExporter`;
  - `AuthMetrics` pode ser trocada por um falso via `overrideProvider`;
  - `OtelAuthMetrics` usa a API global de métricas, testável com `MeterProvider` + `InMemoryMetricExporter`.
- **Unitários:**
  - `telemetry-config.spec.ts`;
  - `app-logger.spec.ts` (atributos, severidade, contexto, trace/span id dentro de um span ativo);
  - `OtelAuthMetrics` coberto pelo `auth-observability.spec.ts` (contador real sobre `MeterProvider` em memória), sem spec unitário separado.
- **Integração (Supertest + PGlite):**
  - `auth-observability.spec.ts` executa os seis fluxos com `AuthMetrics` real sobre providers em memória e verifica:
    - os eventos da tabela da spec (CA-05, CA-11);
    - ausência de senha, token, e-mail e cookie nos logs e métricas emitidos (CA-07).
- **Smoke real:** stack LGTM no ar, consultas às APIs do Tempo, Loki e Mimir após executar os fluxos (CA-01 a CA-06, CA-09).
- **Ferramentas:** Vitest, Supertest e PGlite já instalados; faltam as bibliotecas `@opentelemetry/*`.

## Tarefas (fatias verticais)

- [x] **T1 — SDK opcional e exportação** (cobre CA-03, CA-08, CA-09)
  - Ação:
    - `resolveTelemetryConfig`;
    - `startTelemetry()`, com providers, exportadores, instrumentações HTTP/Express, shutdown em `SIGTERM`/`SIGINT` e silêncio em falhas de exportação;
    - `src/instrumentation.ts` importado primeiro no `main.ts`.
  - Arquivos: `src/modules/shared/telemetry/{telemetry-config.ts,telemetry.ts}`, `src/instrumentation.ts`, `src/main.ts`.
  - Teste: `telemetry-config.spec.ts`; smoke com e sem variáveis.
- [x] **T2 — Logger da aplicação** (CA-04, CA-07, CA-10)
  - Ação: `AppLogger` + registro no bootstrap.
  - Arquivos: `src/modules/shared/telemetry/app-logger.ts`, `main.ts`.
  - Teste: `app-logger.spec.ts`.
- [x] **T3 — Métrica `auth.events`** (CA-05, CA-07, CA-11)
  - Ação: porta `AuthMetrics`, `OtelAuthMetrics`, chamadas nos seis casos de uso e registro no `AuthModule`.
  - Arquivos: `auth/domain/auth-metrics.ts`, `auth/infrastructure/otel-auth-metrics.ts`, `auth/application/*.use-case.ts`, `auth.module.ts`.
  - Teste: `auth-observability.spec.ts`.
- [x] **T4 — Grafana e Tempo** (CA-01, CA-02, CA-06, CA-12)
  - Ação:
    - datasources com correlação trace ↔ logs;
    - dashboard "Auth";
    - volume no compose;
    - retenção `24h`.
  - Arquivos: `infra/observability/grafana/provisioning/**`, `docker-compose.yml`, `infra/observability/tempo.yaml`.
  - Teste: `docker compose config --quiet`; smoke no Grafana (APIs `/api/datasources`, `/api/search`, health dos datasources).
- [x] **T5 — Configuração e documentação** (CA-14)
  - Ação: `.env.example`, `.env` local, `README.md`, `.docs/{ARCHITECTURE,DEVELOPMENT,QA}.md`, ADR.
- [x] **T6 — QA completo e smoke ponta a ponta** (CA-13 e verificação dos demais)

## Rastreabilidade dos critérios de aceite

| Critério | Tarefa(s) | Verificação                                                         |
| -------- | --------- | ------------------------------------------------------------------- |
| CA-01    | T4        | API do Grafana: datasources + health                                |
| CA-02    | T4        | API do Grafana: busca pelo dashboard "Auth"                         |
| CA-03    | T1        | Busca no Tempo por `service.name` após sign-in                      |
| CA-04    | T2        | Consulta ao Loki com `trace_id`; links configurados nos datasources |
| CA-05    | T3        | `auth-observability.spec.ts` + consulta ao Mimir                    |
| CA-06    | T1, T4    | Consulta ao Mimir `http_server_request_duration_seconds_*`          |
| CA-07    | T2, T3    | `auth-observability.spec.ts`                                        |
| CA-08    | T1        | `telemetry-config.spec.ts` + API sem variáveis                      |
| CA-09    | T1        | `docker compose stop` + curl                                        |
| CA-10    | T2        | Console do `dev`                                                    |
| CA-11    | T3        | `auth-observability.spec.ts`                                        |
| CA-12    | T4        | `tempo.yaml` com 24 h                                               |
| CA-13    | T6        | Gate de QA                                                          |
| CA-14    | T5        | Revisão dos documentos                                              |

## Bibliotecas a instalar

- `@opentelemetry/api` 1.10.0: API global de traces, métricas e logs (o `@opentelemetry/api-logs` foi descartado: na linha 3.x do SDK os logs fazem parte da API).
- `@opentelemetry/resources`, `@opentelemetry/semantic-conventions`: recurso com `service.name`.
- `@opentelemetry/sdk-trace` 3.2.0 (substitui `sdk-trace-node`/`sdk-trace-base` 2.x, incompatíveis com a API 1.10), `@opentelemetry/sdk-metrics` 3.2.0, `@opentelemetry/sdk-logs` 3.2.0: providers.
- `@opentelemetry/context-async-hooks` 3.2.0 e `@opentelemetry/core` 3.2.0: context manager (AsyncLocalStorage) e propagador W3C, que o `sdk-trace` 3.x não registra sozinho.
- `import-in-the-middle` 3.7.2: hook ESM síncrono para instrumentar o Express importado pelo Nest 12 (ESM).
- `@opentelemetry/exporter-trace-otlp-http`, `@opentelemetry/exporter-metrics-otlp-http`, `@opentelemetry/exporter-logs-otlp-http`: exportação OTLP/HTTP.
- `@opentelemetry/instrumentation`, `@opentelemetry/instrumentation-http`, `@opentelemetry/instrumentation-express`: spans e métrica HTTP.

Versões exatas fixadas no `package.json`, conforme o padrão do repositório.

## QA e verificação manual

- **Automático:** `bun run codes:fix`, `bun run lint`, `bun run types:check`, `bun run build`, `bun run test`, `bun run test:e2e`.
- **Manual:**
  1. `bun run infra:up`, depois `bun run dev`.
  2. Executar os fluxos de auth pelo app.
  3. No Grafana: datasources, dashboard "Auth", Explore Tempo/Loki/Mimir e links trace ↔ logs.
  4. `docker compose stop` e repetir health/sign-in.
  5. Remover as variáveis OTel e subir a API.

## Riscos e pontos em aberto

- **Nomes das métricas no Mimir.** A tradução OTLP → Prometheus (sufixos `_seconds`, `_total`) depende da configuração do Mimir; confirmar no smoke e ajustar as consultas do dashboard.
- **Semconv HTTP estável.** A métrica `http.server.request.duration` (em segundos) pode exigir `semconvStabilityOptIn`/`OTEL_SEMCONV_STABILITY_OPT_IN=http`; confirmar na versão instalada.
- **`http.route` com Express 5 no Nest.** Confirmar que a rota em template chega ao span e à métrica.

## Execução (2026-12-22)

- **Desvios do plano**, registrados na spec e no ADR `./.adrs/0009-006-api-observability.md`:
  - troca para a linha 3.x do SDK (`sdk-trace`, processadores recebem `{ exporter }`);
  - Mimir com `otel_metric_suffixes_enabled` e `otel_created_timestamp_zero_ingestion_enabled`;
  - hook `import-in-the-middle` para o Express (Nest 12 é ESM);
  - `AuthMetrics` em `auth/domain` + `OtelAuthMetrics` em `auth/infrastructure`.
- **Smoke real com a stack:**
  - Tempo com spans `POST /api/v1/auth/sign-in` + `request handler` e `http.route`;
  - Mimir com `auth_events_total` e `http_server_request_duration_seconds_*` (labels `job`, `http_route`);
  - Loki com `context`, `event`, `reason`, `trace_id`, `span_id` e `detected_level`;
  - consultas trace → logs e log → trace funcionando;
  - API respondendo com a stack parada e com `OTEL_SDK_DISABLED=true`.
