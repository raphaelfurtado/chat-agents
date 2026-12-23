# Plano de Implementação — Testes de carga da API com k6

- **Spec:** não há; pedido direto
- **Data:** 2026-12-22
- **Status:** concluído

## Resumo

Estressar todos os endpoints da API com k6, para medir a capacidade dela e gerar volume de dados nos dashboards "API Overview" e "Auth".

## Premissas

- A carga roda só contra o ambiente local.
- Nenhum e-mail do teste pode chegar ao Mailtrap (cota e bloqueio da conta).
- A API que o desenvolvedor já tem na porta 3000 não é tocada pelo teste.

## Decisões arquiteturais

| ID    | Decisão                                                                             | Motivo                                                                                      |
| ----- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| DA-01 | `bun run load:test [perfil]` sobe uma API própria (porta 3010) e a encerra no fim   | Isola a carga e permite trocar o destino dos e-mails                                        |
| DA-02 | Servidor de e-mail falso, ligado por um preload do Node só nessa instância          | Sem código de teste na API; o k6 lê dele os tokens de confirmação e de reset                |
| DA-03 | A API passa a aceitar `OTEL_RESOURCE_ATTRIBUTES`; a carga usa `service.instance.id` | Mesmo `service.name` (alimenta os dashboards) sem colidir com a API de desenvolvimento      |
| DA-04 | k6 pela imagem Docker                                                               | O Docker já é requisito; nada a instalar                                                    |
| DA-05 | Três cenários com taxa de chegada: jornada completa, leitura e erros esperados      | Cobre os oito endpoints, com sucessos e falhas; a carga não diminui quando a API fica lenta |
| DA-06 | Contas do teste em um domínio reservado, apagadas ao final                          | O banco local é o mesmo do desenvolvimento                                                  |

## Tarefas

1. `OTEL_RESOURCE_ATTRIBUTES` na telemetria, com teste.
2. Servidor de e-mail falso, preload e script de execução.
3. Cenários e perfis do k6 (`smoke`, `load`, `stress`, `soak`).
4. Execução real, conferência no Mimir, Loki e Tempo.
5. QA, ADR e documentação.

## Fora do escopo

- Teste em ambiente remoto ou em CI.
- Otimizações de desempenho que o teste indicar.
