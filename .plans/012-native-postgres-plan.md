# Plano de Implementação — Troca do Supabase por PostgreSQL nativo

- **Spec:** `./.specs/012-native-postgres.md`
- **Data:** 2026-12-28
- **Status:** concluído

## Resumo

Trocar o Supabase local por um container PostgreSQL 17, com `DATABASE_URL` como única configuração de banco e o Drizzle como único mecanismo de migração. Remover tudo o que é do Supabase no repositório e na máquina local.

## Contexto e premissas

- A spec foi validada e não tem pontos bloqueantes.
- `drizzle-orm` e `postgres` só existem em `apps/api/node_modules`. Os scripts da raiz importam os módulos de `apps/api/scripts/`, sem duplicar dependências.
- O Bun carrega `.env.local` por cima do `.env`; a API lê só o `.env`.
- Apagar os containers e volumes do Supabase exige confirmação do usuário.

## Decisões arquiteturais

| ID    | Decisão                                                            | Alternativas consideradas                        | Consequências                                                        | ADR                               |
| ----- | ------------------------------------------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------- | --------------------------------- |
| DA-01 | Postgres `17.12` no Compose existente                              | Compose separado; versão 18                      | Um comando para a infra; volumes da LGTM preservados                 | `./.adrs/0015-native-postgres.md` |
| DA-02 | Migrador do `drizzle-orm`, com verificação do que não foi aplicado | `drizzle-kit migrate`; ferramenta nova           | Mesmo código no banco real e nos testes; sem migração ignorada       | `./.adrs/0015-native-postgres.md` |
| DA-03 | Código de banco dos scripts em `apps/api/scripts/`                 | Dependências na raiz; `psql` dentro do container | Funciona com qualquer `DATABASE_URL` local, dentro ou fora do Docker | `./.adrs/0015-native-postgres.md` |
| DA-04 | Remover o RLS                                                      | Manter sem políticas                             | A API não depende de ser dona das tabelas                            | `./.adrs/0015-native-postgres.md` |

## Estratégia de testes

- **Fronteiras:** `applyMigrations(db, pasta)` com PGlite (banco vazio, repetição, falha com rollback, migração antiga, arquivo fora do journal); `loadApiEnv(arquivo, ambiente)` com arquivos temporários.
- **Existentes:** a suíte de auth passa a montar o PGlite com `applyMigrations`, o mesmo código do `db:migrate`.
- **Manual:** infra real, `load:test smoke`, clone temporário.

## Tarefas (fatias verticais)

- [x] **T1 — Migrações na API** (CA-02, CA-04, CA-07, CA-15): mover arquivos, `apply-migrations.ts`, testes, `drizzle.config.ts`.
- [x] **T2 — Ambiente único** (CA-05, CA-14): `api-env.ts`, `env:setup`, `local:setup`.
- [x] **T3 — Postgres no Docker e scripts** (CA-01 a CA-04, CA-09): Compose, `infra:up`, `infra:down`, `db:migrate`, `load:test`.
- [x] **T4 — Remoção do RLS** (CA-06, CA-07): schemas e migração nova.
- [x] **T5 — Limpeza** (CA-10 a CA-12): serviço, dependências, configs, skill, variáveis.
- [x] **T6 — Documentação** (CA-11, CA-16): README, `.docs/`, skills, ADR 0015.
- [x] **T7 — Verificação e encerramento do Supabase local** (CA-03, CA-08, CA-10, CA-13, CA-14).

## Rastreabilidade dos critérios de aceite

| Critério     | Tarefa(s) | Verificação                                            |
| ------------ | --------- | ------------------------------------------------------ |
| CA-01        | T3        | `infra:up` e `docker compose ps`                       |
| CA-02        | T1, T3    | Teste PGlite e execução real, duas vezes               |
| CA-03        | T3, T7    | `infra:down` e `infra:up` com uma conta criada         |
| CA-04        | T1, T3    | Teste PGlite e execução real nos cenários de erro      |
| CA-05        | T2, T7    | Teste de `loadApiEnv` e API com dois bancos            |
| CA-06, CA-07 | T1, T4    | `pg_dump` antes e depois, `git diff -M`, `db:generate` |
| CA-08, CA-09 | T3, T7    | `load:test smoke`, URL remota fictícia, cadastro       |
| CA-10        | T7        | Gate completo                                          |
| CA-11, CA-12 | T5, T6    | `git grep` e hook de sincronização                     |
| CA-13, CA-16 | T6, T7    | Passo de transição do README na máquina local          |
| CA-14        | T2, T7    | Clone temporário com `COMPOSE_PROJECT_NAME` próprio    |

## Bibliotecas a instalar

- Nenhuma. Saem `@supabase/supabase-js` e `supabase`.

## QA e verificação manual

- Gate de `.docs/QA.md`: `codes:fix`, `lint`, `types:check`, `build`, `test`, `test:e2e`.
- Cadastro pelo app com o banco novo.

## Riscos e pontos em aberto

- Exclusão dos volumes do Supabase: irreversível, só com confirmação.
- Porta 5432 ocupada por um Postgres já instalado: documentar no README.
