# Observabilidade da API com a stack LGTM

- **Spec:** `006-api-observability`
- **Status:** concluída
- **Data:** 2026-12-22

## Contexto

A stack LGTM local existe desde a fundação (`docker-compose.yml` + `infra/observability/`): Grafana `13.3.3` em `http://localhost:3002`, Loki `3.7.11` em `3100`, Tempo `2.10.11` em `3200` (OTLP em `4317`/`4318`) e Mimir `3.2.7` em `9009`. Mesmo assim, ela não recebe nenhum dado.

**A API não exporta telemetria.**

- `apps/api` não tem nenhuma dependência de OpenTelemetry.
- Os casos de uso de auth já registram eventos estruturados com o `Logger` do Nest. Exemplos: `{ event: "auth.sign_in.failed", reason: "invalid_credentials" }` e `{ event: "auth.sign_up.user_created", userId }`. O mesmo vale para `EmailService` (`email.sent`). Esses logs só aparecem no console.
- As variáveis `OTEL_EXPORTER_OTLP_ENDPOINT`, `LOKI_URL`, `TEMPO_URL` e `MIMIR_URL` estão no `.env.example`, mas nenhum código as lê.

**O Grafana sobe sem datasources nem dashboards.** A spec `000-foundation` deixou isso fora de escopo de propósito (`.specs/000-foundation.md`, "Fora do escopo"; `.adrs/0001-fundacao.md`, "Consequências").

**O Tempo guarda traces por apenas 1 hora** (`compactor.compaction.block_retention: 1h` em `infra/observability/tempo.yaml`).

**As specs `001` a `005` (auth) entregaram os fluxos sem exportação de telemetria.** Isso contraria a regra de `.docs/DEVELOPMENT.md` ("Observabilidade"): "novos fluxos devem emitir logs e ser integráveis à observabilidade".

Pontos técnicos relevantes do estado atual:

- **Build e execução.** A API compila com `tsc` (`module: nodenext`, sem `"type": "module"` no `package.json`, ou seja, saída CommonJS) e roda com `node --env-file-if-exists=../../.env dist/main.js` (scripts `dev`/`start`).
- **Banco.** O acesso a dados usa o driver `postgres` (postgres.js) via Drizzle. Esse driver **não** tem instrumentação automática oficial do OpenTelemetry (a `instrumentation-pg` cobre só o `pg`).
- **E-mails.** São enviados em segundo plano (`emailService.send(...).catch(...)`), e a falha é registrada depois que a resposta HTTP já saiu.
- **Loki.** Já aceita metadados estruturados (`allow_structured_metadata: true`).
- **OTLP nativo.** O Loki 3.x aceita OTLP/HTTP em `/otlp/v1/logs`; o Mimir 3.x, em `/otlp/v1/metrics`.

## Necessidade de negócio

Hoje não há como saber, fora do terminal da API, se os fluxos de autenticação estão funcionando, quanto tempo levam ou onde falham. Quem desenvolve e testa o produto precisa abrir o Grafana e ver o que aconteceu com um sign-up, um sign-in ou uma redefinição de senha, com o log, o trace e as métricas ligados entre si.

Sem isso, cada nova feature (experts, conectores) também vai nascer sem observabilidade, e o custo de corrigir depois cresce a cada módulo novo.

## Escopo

### Dentro do escopo

- Instrumentação da API (`apps/api`) com o SDK do OpenTelemetry para Node.js:
  - traces enviados ao Tempo;
  - métricas enviadas ao Mimir;
  - logs enviados ao Loki.
- Spans HTTP automáticos de todas as requisições da API (instrumentação de HTTP e Express).
- Todos os logs da API enviados ao Loki com `trace_id`/`span_id`, sem deixar de aparecer no console. Isso inclui os logs estruturados que já existem nos casos de uso e no `EmailService`.
- Métrica de negócio dos fluxos de auth (sign-up, confirm-account, sign-in, sign-out, forgot-password e reset-password), com o resultado e o motivo de falha.
- Provisionamento automático no Grafana, via arquivos em `infra/observability/` montados pelo `docker-compose.yml`:
  - datasources Loki, Tempo e Mimir;
  - correlação trace ↔ logs.
- Um dashboard "Auth" provisionado.
- Retenção local de traces no Tempo ampliada de 1 h para 24 h.
- Atualização de `.env.example`, `.docs/` (ARCHITECTURE, DEVELOPMENT, QA) e `README.md`.

### Fora do escopo

- Telemetria do front-end (`apps/app`), como RUM/Faro ou web vitals.
- Spans de banco de dados (postgres.js não tem instrumentação automática). Fica para spec futura.
- Spans manuais dentro dos casos de uso ou do envio de e-mail.
- Alertas, regras de gravação, SLOs e on-call.
- OpenTelemetry Collector ou Grafana Alloy como intermediário.
- Observabilidade de produção, Grafana Cloud ou qualquer ambiente remoto.
- Mudanças no comportamento ou nos contratos HTTP dos endpoints.
- Mudar o texto ou o formato dos eventos de log que já existem nos casos de uso, além do necessário para não vazar dados sensíveis.
- Dashboards além do "Auth".

## O que fazer

### Inicialização do SDK

- Adicionar à API o SDK do OpenTelemetry, carregado **antes** do Nest e dos módulos instrumentados (primeira importação do `main.ts` na saída CommonJS).
- Recurso com `service.name` vindo de `OTEL_SERVICE_NAME` (padrão `chat-agents-api`).
- Habilitar só as instrumentações de HTTP e Express, sem o pacote "auto-instrumentations" completo.

### Exportação

- Exportar via OTLP/HTTP, **cada sinal ativado só quando o endpoint dele estiver definido**, com os nomes padrão do OpenTelemetry:

  | Variável                              | Valor local                             | Destino |
  | ------------------------------------- | --------------------------------------- | ------- |
  | `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`  | `http://localhost:4318/v1/traces`       | Tempo   |
  | `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT` | `http://localhost:9009/otlp/v1/metrics` | Mimir   |
  | `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT`    | `http://localhost:3100/otlp/v1/logs`    | Loki    |

- Sem nenhuma dessas variáveis, ou com `OTEL_SDK_DISABLED=true`, o SDK não exporta nada. Não deve cair no padrão `localhost:4318` do OpenTelemetry.
- Exportar métricas a cada 15 s.
- Falha de exportação (stack fora do ar) não derruba o processo, não atrasa respostas e não muda status nem corpo de nenhuma resposta.

### Traces e métrica HTTP

- Spans HTTP com método, rota em template (ex.: `/api/v1/auth/sign-in`) e status.
- Métrica padrão `http.server.request.duration`, que no Mimir aparece como `http_server_request_duration_seconds_*`.

### Logger da aplicação

- Criar um logger da aplicação (implementação de `LoggerService` do Nest), registrado no bootstrap, para que todo `new Logger(...)` existente passe a usá-lo sem mudar os casos de uso.
- Comportamento esperado:
  - continua escrevendo no console;
  - emite cada log como registro OTel com nível (severity), contexto (ex.: `SignInUseCase`), `trace_id` e `span_id` da requisição corrente;
  - quando a mensagem é um objeto (ex.: `{ event, reason, userId }`), envia os campos como atributos do registro. No Loki, eles viram metadados estruturados, não labels indexados.
- Os logs de falha de e-mail, emitidos depois da resposta, mantêm o `trace_id` da requisição que os originou.

### Métrica de negócio

- Criar a métrica contador `auth.events` (no Mimir: `auth_events_total`), registrada nos mesmos pontos em que os casos de uso já logam o resultado, com os atributos `event`, `outcome` e `reason`:

  | `event`           | `outcome="success"` | `outcome="failure"` → `reason`       |
  | ----------------- | ------------------- | ------------------------------------ |
  | `sign_up`         | conta criada        | `email_already_registered`           |
  | `confirm_account` | conta confirmada    | `invalid_token`                      |
  | `sign_in`         | sessão criada       | `invalid_credentials`, `unconfirmed` |
  | `sign_out`        | sessão revogada     | —                                    |
  | `forgot_password` | token emitido       | `unknown_email`                      |
  | `reset_password`  | senha redefinida    | `invalid_token`                      |

- Erros inesperados (exceções) não contam em `auth.events`: aparecem como 5xx na métrica HTTP e como log de erro.
- Os casos de uso registram a métrica pela porta `AuthMetrics`, injetável e falsificável nos testes. A implementação OTel fica na infraestrutura (`auth/infrastructure/otel-auth-metrics.ts`).

### Grafana

- Criar `infra/observability/grafana/provisioning/datasources/` com Loki (`http://loki:3100`), Tempo (`http://tempo:3200`) e Mimir (tipo Prometheus, `http://mimir:9009/prometheus`), cada um com `uid` fixo. Configurar:
  - no Tempo, "trace to logs" para o Loki, filtrando pelo `trace_id`;
  - no Loki, link do `trace_id` de cada log para o trace no Tempo.
- Criar `infra/observability/grafana/provisioning/dashboards/` com o dashboard "Auth" (JSON versionado, referenciando os `uid` fixos), contendo:
  - eventos de auth por `event` e `outcome` ao longo do tempo (`auth_events_total`);
  - falhas por `event` e `reason`;
  - taxa de requisições e latência p95 das rotas `/api/v1/auth/*`;
  - respostas 5xx da API;
  - painel de logs do serviço `chat-agents-api`.
- Montar os diretórios de provisionamento no serviço `grafana` do `docker-compose.yml`, mantendo o volume `grafana-data`.
- Ampliar a retenção de traces do Tempo para 24 h em `infra/observability/tempo.yaml`.

### Configuração e documentação

- Atualizar o `.env.example`:
  - incluir `OTEL_SERVICE_NAME` e as três variáveis de endpoint;
  - remover `OTEL_EXPORTER_OTLP_ENDPOINT`, `LOKI_URL`, `TEMPO_URL` e `MIMIR_URL` se continuarem sem uso;
  - manter `GRAFANA_*`.
- Documentar no `README.md` que quem já tem um `.env` precisa copiar as variáveis novas.
- Documentar em `.docs/DEVELOPMENT.md` ("Observabilidade") como instrumentar um fluxo novo: logger, porta de métricas, atributos permitidos e regras de cardinalidade.
- Documentar em `.docs/QA.md` o smoke de telemetria.

## O que não fazer

- **Não registrar dados sensíveis** em logs, atributos de span ou labels de métrica: senha, hash de senha, tokens em texto ou hash (sessão, confirmação, reset), cookies, cabeçalho `Authorization`, corpo das requisições e e-mail.
  - Ids internos (`userId`, `sessionId`, que é o id da linha e não o token) podem aparecer nos **logs**, como já acontece hoje.
  - Esses ids nunca entram como label de métrica.
- Não usar valores de alta cardinalidade (ids, e-mail, URL com parâmetros) como label de métrica; os labels de `auth.events` são só os da tabela acima.
- Não introduzir Collector/Alloy nem novos containers.
- Não alterar contratos, status HTTP nem mensagens dos endpoints.
- Não fazer os testes dependerem da stack LGTM ou do Docker: nos testes, a exportação fica desligada ou usa exportadores em memória.
- Não importar o SDK do OpenTelemetry nos casos de uso (camadas de `.docs/DEVELOPMENT.md`).
- Não remover a saída de logs no console.

## Critérios de aceite

Os critérios CA-03 a CA-06 supõem a stack no ar (`bun run infra:up`) e a API rodando com as variáveis do `.env.example`.

| ID    | Critério verificável                                                                                                                                                                                                                                                                                                                                                        | Como verificar                                                                                                  |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| CA-01 | Dado a stack LGTM no ar, quando o Grafana sobe, então os datasources Loki, Tempo e Mimir aparecem configurados e o "Save & test" de cada um passa, sem configuração manual (inclusive com um volume `grafana-data` que já existia).                                                                                                                                         | `bun run infra:up`; Grafana → Connections → Data sources                                                        |
| CA-02 | Quando o Grafana sobe, então o dashboard "Auth" aparece provisionado.                                                                                                                                                                                                                                                                                                       | Grafana → Dashboards                                                                                            |
| CA-03 | Quando chamo `POST /api/v1/auth/sign-in`, então aparece no Tempo um trace de `service.name = chat-agents-api` com o span HTTP da rota (método, rota em template e status).                                                                                                                                                                                                  | Sign-in pelo app; Grafana → Explore → Tempo                                                                     |
| CA-04 | Quando qualquer fluxo de auth é executado, então aparece no Loki o log estruturado do caso de uso (ex.: `event = auth.sign_in.succeeded`) com nível, contexto e `trace_id`; o `trace_id` abre o trace no Tempo, e o trace leva de volta aos logs.                                                                                                                           | Grafana → Explore → Loki; seguir os links                                                                       |
| CA-05 | Dado um sign-up, confirm-account, sign-in, sign-out, forgot-password e reset-password com sucesso, mais um sign-in com senha errada e um forgot-password com e-mail inexistente, então em até 30 s `auth_events_total` mostra cada `event` com `outcome="success"`, e também `sign_in` com `reason="invalid_credentials"` e `forgot_password` com `reason="unknown_email"`. | Grafana → Explore → Mimir; painéis do dashboard "Auth"                                                          |
| CA-06 | `http_server_request_duration_seconds` das rotas `/api/v1/auth/*` chega ao Mimir, e os painéis de requisições, p95 e 5xx do dashboard "Auth" mostram dados após os fluxos do CA-05.                                                                                                                                                                                         | Dashboard "Auth"                                                                                                |
| CA-07 | Nenhum registro de log, atributo de span ou label de métrica emitido nos fluxos de auth contém senha, hash, token, cookie, corpo de requisição ou e-mail.                                                                                                                                                                                                                   | Teste automatizado com exportadores em memória executando os fluxos (Vitest + Supertest + PGlite)               |
| CA-08 | Sem as variáveis de endpoint OTel (ou com `OTEL_SDK_DISABLED=true`), a API sobe, todos os endpoints respondem normalmente e nenhuma conexão é tentada em `4318`, `3100` ou `9009`.                                                                                                                                                                                          | Remover as variáveis e rodar `bun run --cwd apps/api dev`; `curl http://localhost:3000/api/v1/health`           |
| CA-09 | Com as variáveis configuradas, o Supabase no ar e a stack LGTM parada, a API sobe e o health e o sign-in respondem com os mesmos status e corpos de antes, sem erro não tratado no processo.                                                                                                                                                                                | `docker compose stop` (só a LGTM), API rodando, `curl` no health e um sign-in                                   |
| CA-10 | Os logs continuam aparecendo no console da API.                                                                                                                                                                                                                                                                                                                             | Terminal do `bun run dev`                                                                                       |
| CA-11 | Cada caso de uso de auth registra `event`/`outcome`/`reason` conforme a tabela de "Métrica de negócio", por meio da porta `AuthMetrics`.                                                                                                                                                                                                                                    | Testes Vitest com `AuthMetrics` falso (`bun run test`)                                                          |
| CA-12 | Os traces ficam disponíveis no Tempo por pelo menos 24 h.                                                                                                                                                                                                                                                                                                                   | `infra/observability/tempo.yaml` com retenção `24h`; trace de mais de 1 h ainda aparece                         |
| CA-13 | O gate de QA passa sem a stack LGTM no ar.                                                                                                                                                                                                                                                                                                                                  | `bun run codes:fix`, `bun run lint`, `bun run types:check`, `bun run build`, `bun run test`, `bun run test:e2e` |
| CA-14 | `.env.example`, `README.md` e `.docs/` (ARCHITECTURE, DEVELOPMENT, QA) descrevem as variáveis, o provisionamento, a migração do `.env` existente e como instrumentar um fluxo novo; um ADR registra as decisões.                                                                                                                                                            | Revisão dos arquivos                                                                                            |

## Decisões e premissas

- **Exportação direta por sinal, sem Collector.** O SDK envia traces ao Tempo, métricas ao Mimir e logs ao Loki, cada um pelo seu endpoint OTLP/HTTP nativo.
  - **Motivo:** os três backends já aceitam OTLP. Um Collector acrescentaria um container e uma configuração a manter sem ganho no ambiente local.
  - **Impacto se mudar:** adotar Collector/Alloy muda só as variáveis de endpoint e adiciona um serviço no compose. O código da API não muda.
- **OTLP/HTTP (`4318`), não gRPC (`4317`).**
  - **Motivo:** é o único protocolo comum aos três backends (Loki e Mimir aceitam OTLP só por HTTP) e evita a dependência de gRPC na API.
  - **Impacto se mudar:** trocar o exportador de traces é local à infraestrutura de telemetria.
- **Variáveis padrão do OpenTelemetry por sinal, ativação opt-in.**
  - **Motivo:** o SDK já entende `OTEL_EXPORTER_OTLP_*_ENDPOINT`. Exigir que o endpoint esteja definido impede que o padrão `localhost:4318` dispare exportações quando não há stack, e mantém dev e testes sem Docker.
  - **Impacto se mudar:** ativar por padrão exigiria a stack no ar em dev e em CI.
- **Só instrumentações HTTP e Express.**
  - **Motivo:** cobrem os spans de requisição pedidos. O pacote completo de auto-instrumentações gera spans de `fs`/`dns` sem valor e aumenta a superfície de dependências.
  - **Impacto se mudar:** adicionar instrumentações é uma linha na inicialização do SDK.
- **Reaproveitar os logs estruturados existentes.** O logger da aplicação transforma os objetos já logados em atributos OTel, sem reescrever os casos de uso.
  - **Motivo:** os eventos já existem e são consistentes (`auth.<fluxo>.<resultado>`). Reescrevê-los seria mudança sem ganho.
  - **Impacto se mudar:** um novo formato de evento exigiria ajustar as consultas do painel de logs.
- **Métrica única `auth.events` com `event`/`outcome`/`reason`, só para resultados de negócio.**
  - **Motivo:** cardinalidade baixa e fixa (6 eventos × 2 resultados × 5 motivos no máximo) e uma consulta por painel. Exceções já são medidas pela métrica HTTP (5xx).
  - **Impacto se mudar:** métricas separadas por fluxo exigiriam reescrever as consultas do dashboard.
- **Motivos de falha que revelam existência de conta (`email_already_registered`, `unknown_email`) ficam só na telemetria interna.**
  - **Motivo:** as respostas HTTP continuam iguais (proteção contra enumeração das specs 001/004). A telemetria local é acessível só a quem opera o ambiente.
  - **Impacto se mudar:** em produção, avaliar o acesso ao Grafana antes de expor esses motivos.
- **Sem spans de banco nesta spec.**
  - **Motivo:** o driver `postgres` (postgres.js) não tem instrumentação automática oficial. Instrumentar manualmente o Drizzle aumentaria o escopo.
  - **Impacto se mudar:** uma spec futura pode adicionar spans de query.
- **Porta `AuthMetrics` em `auth/domain/`, implementação `OtelAuthMetrics` em `auth/infrastructure/`; SDK e `AppLogger` em `modules/shared/telemetry/`.** Ajustado na implementação: a versão anterior previa a implementação da métrica em `modules/shared`.
  - **Motivo:** segue as camadas de `.docs/DEVELOPMENT.md` e mantém os casos de uso testáveis sem o SDK. A métrica pertence ao domínio auth (como os repositórios); `shared` fica só com o que é transversal.
  - **Impacto se mudar:** acoplar os casos de uso ao SDK dificultaria os testes e uma troca de backend.
- **Mimir com sufixos Prometheus e amostra zero no início das séries** (`limits.otel_metric_suffixes_enabled` e `limits.otel_created_timestamp_zero_ingestion_enabled` em `infra/observability/mimir.yaml`). Descoberto na implementação.
  - **Motivo:** sem sufixos, o Mimir 3 grava `auth_events` e `http_server_request_duration_*`, fora da convenção usada nesta spec. Sem a amostra zero, `increase()` ignora os primeiros eventos de cada série, e um único sign-up em dev nunca apareceria no dashboard.
  - **Impacto se mudar:** as consultas do dashboard "Auth" dependem desses nomes.
- **Hook ESM síncrono (`import-in-the-middle/register-hooks.mjs`) para o Express.** Descoberto na implementação.
  - **Motivo:** o Nest 12 é ESM e importa o Express com `import`, que os hooks de `require` não interceptam. Sem o hook, os spans e a métrica HTTP não têm `http.route`.
  - **Impacto se mudar:** exige Node `>=24.11.1`. Em versões anteriores a API avisa no console e segue sem `http.route`; o resto da telemetria funciona.
- **O `AppLogger` descarta chaves sensíveis (`password`, `token`, `secret`, `cookie`, `authorization`, `email`) e mascara endereços de e-mail** antes de exportar.
  - **Motivo:** defesa em profundidade para o CA-07; mensagens de erro de provedores podem conter o e-mail do destinatário.
  - **Impacto se mudar:** um campo novo com nome sensível precisaria de revisão manual.
- **Provisionamento do Grafana por arquivos versionados, com `uid` fixos.**
  - **Motivo:** o ambiente fica reproduzível com `bun run infra:up`, e o dashboard não quebra ao recriar os datasources.
  - **Impacto se mudar:** configuração manual se perde ao recriar o volume `grafana-data`.
- **Retenção de traces de 24 h no Tempo.**
  - **Motivo:** com 1 h, um fluxo testado de manhã some antes de ser investigado à tarde. 24 h continua leve para disco local.
  - **Impacto se mudar:** retenções maiores aumentam o volume `tempo-data`.
- **Exportação de métricas a cada 15 s.**
  - **Motivo:** feedback rápido no dashboard durante o desenvolvimento e verificação do CA-05 em até 30 s.
  - **Impacto se mudar:** intervalos maiores atrasam os painéis.
- **Premissa (confirmada):** bibliotecas da linha 3.x do SDK do OpenTelemetry (`@opentelemetry/api` 1.10, `sdk-trace`/`sdk-metrics`/`sdk-logs` 3.2, exportadores e instrumentações 0.303), compatíveis com Node `>=24`, Nest `12` e saída CommonJS.

## Pontos em aberto

- [ ] Nenhum bloqueante.

## Resultado esperado

Com `bun run infra:up`, as variáveis OTel no `.env` e `bun run dev`, quem desenvolve executa qualquer fluxo de autenticação e, no Grafana (`http://localhost:3002`), encontra:

- os datasources já configurados;
- o dashboard "Auth" mostrando volume, falhas por motivo e latência dos fluxos;
- os logs estruturados da API no Loki ligados aos traces das requisições no Tempo, disponíveis por 24 h.

Sem as variáveis ou sem a stack, a API e os testes continuam funcionando exatamente como antes. `.docs/DEVELOPMENT.md` explica como instrumentar os próximos módulos.
