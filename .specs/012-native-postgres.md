# Troca do Supabase por PostgreSQL nativo

- **Spec:** `012-native-postgres`
- **Status:** concluída
- **Data:** 2026-12-28

## Contexto

O Supabase entrou na fundação (ADR 0001) como banco local e cliente da API. Na prática, o produto só usa o Postgres que vem dentro dele:

- **Acesso a dados:** já é feito por Drizzle + `postgres` (postgres.js), pelo `DatabaseService`, que lê `DATABASE_URL`. Nada muda aqui.
- **`SupabaseService`** (`apps/api/src/modules/shared/supabase/`): nenhum módulo o usa. Só o `SharedModule` o registra e exporta.
- **`@supabase/supabase-js`:** além do `SupabaseService`, só aparece em `apps/api/src/dependencies.spec.ts`.
- **Autenticação, e-mail e sessão:** são próprios do projeto. Auth, Storage, Realtime, Data API e Studio do Supabase não são usados.

O que ainda depende do Supabase:

| Onde                                                                         | Dependência                                                                                                     |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `scripts/infra-up.ts`, `scripts/infra-down.ts`, `scripts/lib/infra.ts`       | Sobem e derrubam o banco com a Supabase CLI                                                                     |
| `scripts/db-migrate.ts`                                                      | Aplica migrações com `supabase migration up --local`                                                            |
| `scripts/load-test.ts`                                                       | Limpa as contas de teste com `psql` no container `supabase_db_chat-agents`                                      |
| `apps/api/drizzle.config.ts`                                                 | Gera migrações em `supabase/migrations/`, com `prefix: "supabase"`                                              |
| `apps/api/test/support/test-database.ts`                                     | Lê os mesmos arquivos para montar o PGlite dos testes                                                           |
| `*.schema.ts` de `auth`                                                      | As quatro tabelas usam `.enableRLS()` sem políticas, para a Data API do Supabase não as expor (ADR 0004)        |
| `package.json` da raiz                                                       | CLI `supabase` `2.122.1`                                                                                        |
| `.env.example`                                                               | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |
| Skills, `skills-lock.json`, `.docs/`, `README.md`, configs do OXLint e OXFmt | Referências e guias do Supabase                                                                                 |

Quatro pontos do estado atual afetam esta troca:

- **Arquivos de ambiente divergentes.** A API lê só o `.env` da raiz, mas o Bun, que roda os scripts, dá preferência ao `.env.local`. Hoje isso não atinge as migrações, porque a CLI ignora `DATABASE_URL`. Quando o `db:migrate` passar a usá-la, ele poderia migrar um banco diferente do que a API acessa.
- **`local:setup` incompleto.** O `env:setup` cria `.env.local`, que a API não lê, e sobrescreve o arquivo se ele já existir.
- **Migrador do Drizzle.** Ele compara cada migração só com a data da última aplicada. Uma migração mais antiga que chegue depois, vinda de outra branch, é ignorada sem erro. O projeto já desenvolve specs em paralelo (`orchestrate-me`), então isso pode acontecer.
- **Nome fixo no Compose.** O `docker-compose.yml` define `name: chat-agents-observability`. Dois clones ou worktrees na mesma máquina compartilham containers e volumes, inclusive os do futuro banco.

## Necessidade de negócio

Quem desenvolve sobe uma plataforma inteira (API, Auth, Storage, Realtime, Studio e outros containers) para usar um banco de dados. Isso custa memória e tempo de inicialização, exige uma CLI própria e mantém no projeto variáveis e um cliente que ninguém usa.

Com PostgreSQL nativo, o banco vira um único container e uma única variável, `DATABASE_URL`. O projeto também deixa de depender de um fornecedor: qualquer PostgreSQL compatível serve em produção.

Adiar aumenta o custo, porque cada nova tabela nasce no fluxo de migração do Supabase.

## Escopo

### Dentro do escopo

- PostgreSQL em container, no `docker-compose.yml` existente.
- `DATABASE_URL` como única configuração de banco da API e dos scripts.
- Migrações geradas e aplicadas pelo Drizzle, fora da pasta `supabase/`.
- Adaptação de `infra:up`, `infra:down`, `db:generate`, `db:migrate`, `load:test`, `env:setup` e `local:setup`.
- Remoção de código, dependências, variáveis, configurações, pasta `supabase/` e skill `supabase`.
- Remoção do RLS das quatro tabelas, por uma nova migração.
- Encerramento da infraestrutura local do Supabase na máquina de quem implementa, com instruções para os demais devs.
- Atualização de `.docs/`, `README.md` e das skills do projeto, e um ADR novo.

### Fora do escopo

- Migrar os dados do banco local do Supabase para o novo.
- Escolher ou configurar o PostgreSQL de produção, deploy, backup ou CI.
- Pool de conexões externo (PgBouncer), réplicas, SSL ou ajuste de desempenho.
- Interface gráfica de banco no lugar do Studio.
- Trocar Drizzle, postgres.js ou PGlite, ou rodar os testes contra o container.
- Mudar tabelas, colunas, índices, endpoints ou qualquer comportamento de auth, além da remoção do RLS.
- Reescrever specs, planos e ADRs antigos, que são registro histórico.

## O que fazer

### PostgreSQL local

- Adicionar o serviço `postgres` ao `docker-compose.yml`:
  - imagem oficial da linha 17, a mesma versão principal usada hoje pelo Supabase, com a versão exata fixada;
  - banco `chat_agents`, usuário e senha `postgres`, só para desenvolvimento;
  - porta `5432`, publicada apenas em `127.0.0.1`;
  - volume nomeado `postgres-data` e healthcheck.
- `infra:up` sobe o Postgres junto com a stack LGTM e só termina com sucesso quando o banco aceita conexões. A mensagem final mostra o endereço do banco.
- `infra:down` derruba tudo e **preserva os dados**.

### `DATABASE_URL`

- Definir no `.env.example`: `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/chat_agents`.
- Remover as cinco variáveis `SUPABASE_*` e `VITE_SUPABASE_*`.
- A API iniciada por `bun run dev`, o `db:migrate` e o `load:test` usam o mesmo banco: vale o `.env` da raiz, mesmo que o `.env.local` tenha outro valor. Se o `.env` não existir ou não tiver `DATABASE_URL`, vale a variável de ambiente, como em produção e CI.
- `env:setup` cria o `.env`, que é o arquivo lido pela API, e não sobrescreve um existente. `local:setup` leva um clone novo até o banco migrado.

### Migrações

- Mover os arquivos SQL e a pasta `meta/` de `supabase/migrations/` para `apps/api/migrations/`, **sem alterar nomes nem conteúdo**.
- `db:generate` passa a gravar na nova pasta, com o mesmo padrão de nome `<timestamp>_<nome>.sql` (`prefix: "timestamp"` no drizzle-kit).
- `db:migrate` aplica as migrações pendentes com o migrador do Drizzle, no banco de `DATABASE_URL`:
  - informa host e nome do banco de destino, nunca usuário ou senha;
  - pode ser repetido sem efeito quando não há pendências;
  - aplica as pendências em uma única transação: se uma falhar, nenhuma entra;
  - termina com erro e cita os arquivos se, no fim, houver migração da pasta que não foi aplicada no banco, em vez de ignorá-la;
  - termina com erro e mensagem clara se a variável faltar, se o banco estiver fora do ar ou se uma migração falhar.
- Manter `drizzle-orm` e `postgres` como dependências só de `apps/api`; `bun run db:migrate` continua sendo executado na raiz.
- Remover `.enableRLS()` dos schemas e gerar a migração que desliga o RLS em `users`, `account_confirmation_tokens`, `password_reset_tokens` e `sessions`.
- Os testes com PGlite aplicam as migrações da nova pasta.

### Teste de carga

- `load:test` limpa as contas `@k6.chat-agents.test` no novo Postgres, no banco indicado por `DATABASE_URL`.
- Continua recusando qualquer `DATABASE_URL` que não seja local. As mensagens deixam de citar o Supabase.

### Limpeza do repositório

- Remover `SupabaseService`, a pasta `modules/shared/supabase/` e os registros no `SharedModule`.
- Remover `@supabase/supabase-js`, a CLI `supabase` e as entradas no `bun.lock`.
- Em `dependencies.spec.ts`, retirar só a parte do Supabase e manter a verificação do bcrypt.
- Remover a pasta `supabase/`, depois de mover as migrações, incluindo os arquivos locais não versionados (`.temp/`, `.branches/`, `snippets/`). O `.temp/` guarda segredos locais: não exibir o conteúdo.
- Remover as funções da CLI em `scripts/lib/infra.ts` e as exceções `supabase` em `.oxlintrc.json` e `.oxfmtrc.json`.
- Remover a skill `supabase` de `skills/`, `.agents/skills/`, `.claude/skills/`, `.hermes/skills/` e do `skills-lock.json`. Remover de todas as cópias na mesma mudança, porque o hook `sync-skills.mjs` recria a que faltar.
- Atualizar as referências em `implement-me`, em `refactor-slices` (`architecture.md` e `check-slices.mjs`) e nas cópias em `.agents/skills/`.

### Infraestrutura local do Supabase

- **Antes** de remover a CLI e o `config.toml`, encerrar a stack local e apagar os containers e volumes do projeto `chat-agents`.
- Apagar os volumes elimina as contas de teste locais. Pedir confirmação ao usuário imediatamente antes.
- No `.env` e no `.env.local` de quem implementa, remover só as variáveis do Supabase e ajustar `DATABASE_URL`. Preservar o resto e não exibir valores.

### Documentação

- Atualizar `README.md`, `AGENTS.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md` e `QA.md`. Em `ARCHITECTURE.md`, o alvo de deploy previsto deixa de ser "Supabase gerenciado" e passa a ser um PostgreSQL gerenciado, com fornecedor a definir.
- Incluir no `README.md` uma seção curta para quem já tem o projeto: como encerrar o Supabase local, ajustar o `.env` e criar o banco novo. O passo de encerramento precisa funcionar depois da atualização do repositório, quando a CLI e o `config.toml` já não existem, e avisar que apaga os dados locais.
- Documentar em `DEVELOPMENT.md` o que fazer quando duas branches criam migrações: a que entra por último é gerada de novo sobre a `main`.
- Registrar um ADR que substitui as decisões sobre Supabase dos ADRs 0001 e 0004.

## O que não fazer

- Não editar nem renomear as três migrações existentes; mudança de schema só por migração nova.
- Não manter camada de compatibilidade, variáveis antigas ou opção de voltar ao Supabase.
- Não renomear o projeto do Compose (`chat-agents-observability`) nem os volumes da LGTM: isso apagaria, na prática, os dados do Grafana e o token usado pelo MCP.
- Não remover volumes no `infra:down`.
- Não rodar migrações automaticamente quando a API inicia.
- Não apagar containers ou volumes de outros projetos: nada de `docker system prune` ou `docker volume prune`.
- Não registrar `DATABASE_URL` completa em logs ou mensagens.
- Não remover a skill `supabase-postgres-best-practices`.

## Critérios de aceite

| ID    | Critério verificável                                                                                                                                                                                                                        | Como verificar                                                                                                                                                               |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CA-01 | Dado o Docker em execução, quando rodo `bun run infra:up`, então Postgres e LGTM sobem, o Postgres fica `healthy` e nenhum container do Supabase é criado                                                                                   | `docker compose ps` e `docker ps -a`                                                                                                                                         |
| CA-02 | Dado um banco vazio, quando rodo `bun run db:migrate` logo após o `infra:up`, sem espera manual, então as quatro tabelas são criadas; uma segunda execução termina com sucesso e não muda nada                                              | Rodar duas vezes e conferir com `psql` as tabelas do schema `public` e o controle em `drizzle.__drizzle_migrations`                                                          |
| CA-03 | Dado um banco com dados, quando rodo `infra:down` e `infra:up`, então os dados continuam lá                                                                                                                                                 | Criar uma conta, reiniciar a infra e consultar                                                                                                                               |
| CA-04 | Quando `DATABASE_URL` falta, o banco está fora do ar ou uma migração tem erro, então `db:migrate` sai com código diferente de 0 e mensagem que explica a causa, sem mostrar a senha; no caso da migração com erro, o banco fica como estava | Rodar nos três cenários, o último com uma migração inválida temporária em banco descartável                                                                                  |
| CA-05 | Dado `.env` e `.env.local` com `DATABASE_URL` diferentes, então `bun run dev`, `db:migrate` e `load:test` usam o banco do `.env`; sem `.env`, `db:migrate` usa a variável de ambiente                                                       | Teste automatizado da resolução nos scripts e, para a API, execução com dois bancos                                                                                          |
| CA-06 | Depois das migrações, nenhuma das quatro tabelas tem RLS ativo, e colunas, índices e chaves estrangeiras são os mesmos de antes                                                                                                             | `select relname, relrowsecurity from pg_class` e revisão do SQL gerado                                                                                                       |
| CA-07 | As três migrações existentes têm o mesmo nome e conteúdo na nova pasta, e `bun run db:generate` não encontra mudança pendente                                                                                                               | `git diff -M --summary` contra a `main` mostra 100% de semelhança nos `.sql`; rodar o comando                                                                                |
| CA-08 | Com o novo banco, os fluxos de cadastro, confirmação, entrada, saída, esqueci a senha e redefinição funcionam como antes                                                                                                                    | `bun run load:test smoke` e um cadastro manual pelo app                                                                                                                      |
| CA-09 | Ao fim do `load:test`, não resta conta `@k6.chat-agents.test`; com `DATABASE_URL` de host remoto, o teste se recusa a começar                                                                                                               | Consulta no banco e execução com URL remota fictícia                                                                                                                         |
| CA-10 | `bun install`, `lint`, `types:check`, `build`, `test` e `test:e2e` passam na raiz; `bun run test` funciona com o Docker desligado; nenhum teste de auth foi removido ou enfraquecido                                                        | Executar os comandos e revisar o diff dos testes                                                                                                                             |
| CA-11 | Não há menção a Supabase em arquivos versionados, exceto: `.specs/`, `.plans/` e `.adrs/`; a skill `supabase-postgres-best-practices`, sua entrada no `skills-lock.json` e as citações ao nome dela; e a seção de transição do `README.md`  | `git grep -in supabase -- ':!.specs' ':!.plans' ':!.adrs' ':!*supabase-postgres-best-practices/*'` e revisão do que sobrar                                                   |
| CA-12 | Com a sincronização de skills executada, a skill `supabase` não reaparece em nenhuma pasta                                                                                                                                                  | `node .claude/hooks/sync-skills.mjs` e `git status`                                                                                                                          |
| CA-13 | Na máquina de quem implementa, não restam containers nem volumes do Supabase deste projeto, e os da LGTM continuam intactos                                                                                                                 | `docker ps -a` e `docker volume ls`; Grafana abre com os dados anteriores                                                                                                    |
| CA-14 | Em um clone novo, com o Docker em execução, `bun install` e `bun run local:setup` terminam com o banco migrado, e um cadastro pela API grava no banco; com um `.env` existente, `env:setup` não o altera                                    | Clone temporário com a infra principal parada e `COMPOSE_PROJECT_NAME` próprio, para não tocar nos containers e volumes do projeto; ao final, remover só o que o teste criou |
| CA-15 | Dada uma migração com data anterior à última aplicada, quando rodo `db:migrate`, então o comando sai com erro e cita o arquivo não aplicado                                                                                                 | Teste automatizado com PGlite ou banco descartável                                                                                                                           |
| CA-16 | Seguindo só a seção de transição do `README.md`, um dev com o Supabase local antigo consegue encerrá-lo e chegar ao banco novo migrado                                                                                                      | Executar os passos com o repositório já atualizado, ou revisar cada comando se não houver mais uma stack antiga                                                              |

## Decisões e premissas

- **Os dados locais do Supabase são descartados.**
  - **Motivo:** são contas de teste, e as migrações recriam o schema do zero.
  - **Impacto se mudar:** exigiria exportar e importar dados e marcar as migrações como já aplicadas no controle do Drizzle.
- **Não existe ambiente remoto com Supabase.**
  - **Motivo:** o repositório não tem deploy nem CI, e o Supabase gerenciado só aparece como direção planejada.
  - **Impacto se mudar:** o banco remoto precisaria de um plano próprio de migração antes desta entrega.
- **O banco entra no `docker-compose.yml` atual, sem renomear o projeto do Compose.**
  - **Motivo:** mantém um comando para toda a infra e preserva os volumes da LGTM, que levam o nome do projeto.
  - **Impacto se mudar:** renomear exigiria migrar os volumes do Grafana, Loki, Tempo e Mimir.
- **PostgreSQL 17 na porta 5432.**
  - **Motivo:** é a versão principal do Supabase local atual, o que evita uma atualização de versão junto com a troca; 5432 é a porta padrão.
  - **Impacto se mudar:** outra porta só altera o Compose e o `DATABASE_URL`. Quem já tem um Postgres instalado na máquina terá conflito de porta.
- **As migrações são aplicadas pelo migrador do Drizzle.**
  - **Motivo:** o ADR 0004 o descartou para não concorrer com a Supabase CLI, motivo que deixa de existir. As migrações já são geradas pelo drizzle-kit. A verificação de migração não aplicada cobre a limitação do migrador descrita no Contexto.
  - **Impacto se mudar:** outra ferramenta traria nova dependência e outro formato de controle.
- **As migrações ficam em `apps/api/migrations/`.**
  - **Motivo:** a API é dona do schema.
  - **Impacto se mudar:** ajustar `drizzle.config.ts`, `db:migrate`, testes e documentação.
- **O RLS é removido.**
  - **Motivo:** só protegia as tabelas da Data API do Supabase. Sem políticas, ele faria a API não enxergar nenhuma linha se, em produção, ela usasse um usuário que não é dono das tabelas.
  - **Impacto se mudar:** manter o RLS exige que a API seja dona das tabelas ou políticas explícitas.
- **`env:setup` passa a criar `.env`.**
  - **Motivo:** é o arquivo que a API lê e que o `README.md` já manda criar; sem isso, o `local:setup` não entrega um ambiente que funciona.
  - **Impacto se mudar:** a API precisaria passar a ler `.env.local`.
- **Clones e worktrees continuam compartilhando a mesma infra local.**
  - **Motivo:** é o comportamento atual da LGTM e do Supabase, e evita conflito de portas.
  - **Impacto se mudar:** exigiria portas e nomes configuráveis por cópia do projeto.
- **A skill `supabase-postgres-best-practices` continua.**
  - **Motivo:** apesar do nome, trata de Postgres em qualquer ambiente e segue útil para migrações e consultas.
  - **Impacto se mudar:** removê-la também das referências em `implement-me` e no agent `code-reviewr`.
- **A spec usa o número 012.**
  - **Motivo:** os planos já ocupam os números até 011, e o plano desta spec usa o mesmo número dela.
  - **Impacto se mudar:** apenas renomear o arquivo.

## Pontos em aberto

Nenhum bloqueante. A exclusão dos volumes locais do Supabase depende de confirmação do usuário durante a implementação.

## Resultado esperado

Um dev clona o projeto, roda `bun run local:setup` e tem um PostgreSQL em Docker com o schema aplicado, usado pela API por meio de `DATABASE_URL`. Não há CLI, containers, cliente, variáveis ou configurações do Supabase no projeto, os fluxos de autenticação funcionam como antes e a stack de observabilidade mantém seus dados.
