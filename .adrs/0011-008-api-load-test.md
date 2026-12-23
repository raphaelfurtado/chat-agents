# ADR 0011 — Testes de carga da API com k6

- **Data:** 2026-12-22
- **Status:** aceito
- **Plano relacionado:** `./.plans/008-api-load-test-plan.md` (pedido direto, sem spec)

## Contexto

Os dashboards do ADR 0010 tinham poucos dados, e a capacidade da API era desconhecida. Sign-up, sign-in e as redefinições de senha enviam e-mail pelo Mailtrap, e os tokens de confirmação e reset só existem nesses e-mails.

## Decisão

1. `bun run load:test [smoke|load|stress|soak]` sobe uma API só para o teste (porta 3010), roda o k6 pela imagem Docker e apaga as contas criadas.
2. Os e-mails vão para um servidor falso (`scripts/lib/mail-sink.ts`), que entrega os tokens ao k6. O desvio é um preload do Node (`load/redirect-mailtrap.cjs`) que troca o endereço dentro do SDK do Mailtrap; a API não ganhou código de teste. As credenciais passadas são falsas, então nada chega à conta real mesmo que o desvio quebre.
3. A API aceita `OTEL_RESOURCE_ATTRIBUTES`. A do teste usa `service.instance.id=load-test`, para alimentar os mesmos dashboards sem colidir com a API de desenvolvimento.
4. As cargas usam taxa de chegada, não número fixo de usuários: a pressão não cai quando a API fica lenta. A execução falha se algum endpoint não for chamado.

## Resultados (uma instância, máquina de desenvolvimento com 12 CPUs)

| Perfil   | Requisições | Falhas | p95 sessão | p95 sign-in | p95 sign-up |
| -------- | ----------- | ------ | ---------- | ----------- | ----------- |
| `load`   | 21.862      | 0,01%  | 31 ms      | 5,2 s       | 13,9 s      |
| `stress` | 66.009      | 1,43%  | 2,8 s      | 45 s        | 60 s        |

- **O gargalo é o bcrypt.** Custo 12 leva cerca de 750 ms por hash aqui, e o Node roda 4 por vez (`UV_THREADPOOL_SIZE` padrão): cerca de 5 por segundo. O processo estacionou em 4 CPUs das 12.
- Até 1 jornada por segundo o p95 do sign-in ficou abaixo de 2 s; com 2 por segundo, a fila cresceu e os limites do perfil `load` falharam.
- Banco e event loop só saturaram no `stress` (event loop a 100%, até 324 operações na fila de conexões).
- As falhas foram timeouts e conexões perdidas; nenhuma resposta 500 da API.

## Alternativas consideradas

- **Carga na API de desenvolvimento:** enviaria milhares de e-mails ao Mailtrap.
- **Gravar tokens direto no banco:** pularia parte do fluxo e prenderia o teste ao schema.
- **Outro `service.name`:** isolaria os dados, mas o dashboard "Auth" e os alertas não os veriam.

## Consequências

- **Positivas:** volume real nos dashboards e uma medida de capacidade repetível.
- **Negativas e riscos:**
  - `load` falha hoje; a correção (aumentar o threadpool, limitar a taxa ou usar mais réplicas) é uma decisão à parte;
  - k6, API, banco e LGTM dividem a máquina, então os números servem para comparar execuções, não para prever produção;
  - o preload depende de um arquivo interno do SDK do Mailtrap e falha com mensagem clara se ele mudar;
  - o teste dispara alertas de propósito.
