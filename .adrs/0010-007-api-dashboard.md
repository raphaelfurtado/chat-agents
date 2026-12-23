# ADR 0010 — Dashboard geral da API, telemetria de banco e runtime, e alertas

- **Data:** 2026-12-22
- **Status:** aceito
- **Plano relacionado:** `./.plans/007-api-dashboard-plan.md` (pedido direto, sem spec)

## Contexto

O ADR 0009 entregou traces, métricas e logs, mas só com o dashboard "Auth". Faltava uma visão geral da API. A API também não emitia nada sobre banco nem sobre o processo Node.js, e não havia alertas.

## Decisão

1. **Dashboard "API Overview"** (`uid` `chat-agents-api`), provisionado por arquivo, com as seções Overview, Endpoints and latency, Problems, Database, Events and integrations, Runtime e Logs. O dashboard "Auth" continua como detalhe do domínio.
2. **Banco** (`database-telemetry.ts`): spans e métricas a partir dos `diagnostics_channel` que o `postgres` 4.x publica.
   - Métricas: `db.client.operation.duration`, `db.client.operation.active`, `db.client.connection.*` e `db.client.transactions`.
   - Spans levam o SQL parametrizado (`$1`). Erros levam só o código, porque as mensagens do Postgres podem citar valores da linha.
3. **Runtime** (`runtime-metrics.ts`): uptime, CPU, memória e event loop. A ausência de `process.uptime` indica que a API está fora do ar.
4. **Logs de exceção** (`AppLogger`): passam a levar `exception.stacktrace` e `exception.cause`. Os parâmetros que o `DrizzleQueryError` põe na mensagem (e-mail, hashes) são removidos antes da exportação.
5. **Oito regras de alerta** em `provisioning/alerting/api.yaml`: API fora do ar, 5xx, latência, erros e lentidão de banco, falha de e-mail, excesso de sign-ins recusados e event loop bloqueado.
6. **Mimir** com `max_outstanding_requests_per_tenant: 1000`: o padrão de 100 respondia 429 com o dashboard aberto em mais de uma aba.

## Alternativas consideradas

- **Envolver o cliente `postgres` ou usar o logger do Drizzle:** o primeiro depende de detalhes internos; o segundo não informa duração nem erro.
- **`@opentelemetry/instrumentation-runtime-node`:** dependência a mais, sem uptime nem memória do processo.
- **Datasource Postgres no Grafana:** mostraria o servidor por dentro (cache, locks, tamanho), mas exige um papel de leitura próprio; com o usuário `postgres`, qualquer Viewer poderia escrever no banco.

## Consequências

- **Positivas:** um só lugar responde se a API está saudável, o que falhou e por quê; cada trace mostra as queries da requisição.
- **Negativas e riscos:**
  - os alertas só aparecem no Grafana, pois não há canal de notificação;
  - em desenvolvimento, "API down" dispara sempre que a API está parada;
  - `increase()` extrapola: logo após reiniciar a API, os totais podem passar um pouco do real;
  - com mais de uma réplica da API será preciso adicionar `service.instance.id`, senão as séries colidem.
