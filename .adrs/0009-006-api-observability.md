# ADR 0009 — Observabilidade da API com OpenTelemetry e a stack LGTM

- **Data:** 2026-12-22
- **Status:** aceito
- **Spec relacionada:** `./.specs/006-api-observability.md`

## Contexto

A stack LGTM local (Grafana, Loki, Tempo e Mimir) existia desde a fundação, mas a API não exportava nenhuma telemetria e o Grafana subia sem datasources nem dashboards (`ADR 0001`). Os casos de uso de auth já registravam eventos estruturados com o `Logger` do Nest, só no console.

Restrições:

- a API e os testes precisam continuar rodando sem Docker;
- a saída do `tsc` é CommonJS, mas o Nest 12 é ESM;
- o driver `postgres` (postgres.js) não tem instrumentação automática;
- o Tempo guardava traces por apenas 1 h.

## Decisão

1. **SDK do OpenTelemetry 3.x montado manualmente** em `apps/api/src/modules/shared/telemetry/telemetry.ts`, sem o `sdk-node`:
   - `TracerProvider` (`@opentelemetry/sdk-trace`), `MeterProvider` e `LoggerProvider`;
   - context manager `AsyncLocalStorage` e propagador W3C;
   - exportação OTLP/HTTP direta para cada backend: Tempo `:4318/v1/traces`, Mimir `:9009/otlp/v1/metrics` e Loki `:3100/otlp/v1/logs`, sem Collector.
2. **Telemetria opt-in por sinal.** `resolveTelemetryConfig` só ativa um sinal se `OTEL_EXPORTER_OTLP_{TRACES,METRICS,LOGS}_ENDPOINT` estiver definido e `OTEL_SDK_DISABLED` não for `true`. O `OTEL_EXPORTER_OTLP_ENDPOINT` genérico é ignorado de propósito, para nunca cair no padrão `localhost:4318`.
3. **Carregamento antes do Nest.** `src/instrumentation.ts` é a primeira importação do `main.ts`.
   - Registra o hook ESM síncrono do `import-in-the-middle` para o `express`, para que a instrumentação Express alcance o Express importado pelo Nest (ESM) e os spans e a métrica `http.server.request.duration` tenham `http.route`.
   - Só as instrumentações HTTP e Express (camadas de middleware e router ignoradas), sem captura de cabeçalhos ou corpo.
4. **Logs.** O `AppLogger` (estende `ConsoleLogger`, registrado com `bufferLogs` + `useLogger`) mantém a saída no console e emite cada log pela API global de logs.
   - Campos de mensagens-objeto viram atributos (no Loki, metadados estruturados), e `event` vira o corpo.
   - Severidade, contexto Nest e `trace_id`/`span_id` acompanham cada registro.
   - Chaves sensíveis (`password`, `token`, `secret`, `cookie`, `authorization`, `email`) são descartadas, e endereços de e-mail são mascarados.
5. **Métrica de negócio.**
   - Porta `AuthMetrics` (`auth/domain`) com união de tipos fechada para `event`/`outcome`/`reason`.
   - Implementação `OtelAuthMetrics` (`auth/infrastructure`) sobre o contador `auth.events`, que no Mimir aparece como `auth_events_total`.
   - Registrada nos seis casos de uso, nos mesmos pontos dos logs de resultado. Exceções não contam: aparecem como 5xx e logs de erro.
6. **Mimir** com `otel_metric_suffixes_enabled` (nomes no padrão Prometheus, `_total`/`_seconds`) e `otel_created_timestamp_zero_ingestion_enabled` (amostra zero no início das séries, para `increase()` contar os primeiros eventos).
7. **Grafana provisionado por arquivos** (`infra/observability/grafana/provisioning/`, montados no compose):
   - datasources Mimir, Loki e Tempo com `uid` fixos;
   - link `trace_id` → Tempo e trace → logs (`{service_name=…} | trace_id=…`);
   - dashboard "Auth" (`uid` `chat-agents-auth`).
8. **Tempo** com retenção de 24 h.

## Alternativas consideradas

- **`@opentelemetry/sdk-node`:** menos código, mas configura exportadores a partir do ambiente com padrão `localhost:4318`, o que contraria o opt-in, e traz o pacote de detecção e instrumentações inteiro.
- **OpenTelemetry Collector ou Grafana Alloy:** um container e uma configuração a mais sem ganho local; os três backends já aceitam OTLP. Pode entrar depois trocando só as variáveis.
- **Pino/Winston com transport Loki:** nova dependência, reescrita dos logs existentes e sem a correlação automática com o trace ativo.
- **`--import`/`--experimental-loader` no script `dev`:** funcionaria, mas espalha a configuração por `package.json`, testes e documentação; o hook programático fica junto do resto da telemetria.
- **Linha 2.x do SDK (`sdk-trace-node`):** incompatível com a `@opentelemetry/api` 1.10, que os exportadores 0.303 exigem.

## Consequências

- **Positivas:**
  - com `bun run infra:up` e o `.env` atualizado, cada fluxo de auth aparece no Grafana com log, trace e métricas ligados;
  - sem as variáveis ou sem a stack, nada muda;
  - os casos de uso continuam sem conhecer o SDK, e os testes usam exportadores em memória.
- **Negativas e riscos:**
  - `http.route` exige Node `>=24.11.1` (hooks síncronos); em versões anteriores a API avisa no console;
  - não há spans de banco;
  - o hook ESM e as opções do Mimir usadas são marcados como experimentais nas respectivas ferramentas;
  - a primeira requisição após reiniciar a API aparece mais lenta (aquecimento), o que pesa no p95 com pouco tráfego.
- **Impacto:**
  - **Documentação:** `.env.example` troca `LOKI_URL`, `TEMPO_URL`, `MIMIR_URL` e `OTEL_EXPORTER_OTLP_ENDPOINT` pelas variáveis OTel por sinal (quem já tem `.env` precisa copiar); `README.md` e `.docs/` foram atualizados.
  - **Código:** módulos novos em `modules/shared/telemetry/` e `auth/{domain,infrastructure}`.
  - **Testes:** `telemetry-config.spec.ts`, `app-logger.spec.ts` e `auth-observability.spec.ts`.
  - **Operação:** `docker compose up -d --force-recreate grafana mimir tempo` aplica as configurações.
