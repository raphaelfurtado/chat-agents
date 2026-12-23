# Plano de Implementação — Dashboard geral da API e alertas

- **Spec:** não há; pedido direto, com a definição dos painéis delegada ao agente
- **Data:** 2026-12-22
- **Status:** concluído

## Resumo

Criar o dashboard "API Overview" no Grafana, cobrindo saúde, endpoints, latência, erros, banco, eventos, e-mails, runtime, logs e alertas. A API ainda não emite dados de banco nem de runtime, então a instrumentação que falta entra junto.

## Decisões arquiteturais

| ID    | Decisão                                                                                       | Motivo                                                                               |
| ----- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| DA-01 | Spans e métricas de banco pelos `diagnostics_channel` do `postgres` 4.x                       | API pública do driver; sem patch e sem dependência nova                              |
| DA-02 | Métricas de runtime (CPU, memória, event loop, uptime) com gauges observáveis próprios        | Poucas linhas; o uptime também indica se a API está no ar                            |
| DA-03 | `AppLogger` remove os parâmetros de query das mensagens e stacks e mascara e-mails nas stacks | O `DrizzleQueryError` inclui os parâmetros (e-mail, hashes) e eles chegariam ao Loki |
| DA-04 | Dashboard e regras de alerta provisionados por arquivo                                        | Mesmo padrão do ADR 0009                                                             |
| DA-05 | Dashboard "Auth" mantido e ligado ao novo por link                                            | Continua sendo o detalhe do domínio                                                  |

## Tarefas

1. `database-telemetry.ts`, `runtime-metrics.ts` e ajuste no `AppLogger`, com testes.
2. JSON do dashboard, regras de alerta e volume no compose.
3. Smoke com a stack real, inclusive com o banco indisponível.
4. QA, ADR e documentação.

## Fora do escopo

- Canal de notificação dos alertas (Slack, e-mail).
- Métricas internas do servidor Postgres.
- Telemetria do front-end.
