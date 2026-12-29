# ADR 0015 — PostgreSQL nativo no lugar do Supabase

- **Data:** 2026-12-28
- **Status:** aceito
- **Spec relacionada:** `./.specs/012-native-postgres.md`
- **Substitui:** as decisões sobre Supabase dos ADRs 0001 (DA-02 e DA-06) e 0004 (itens 3 e 4)

## Contexto

O projeto subia a stack completa do Supabase, mas só usava o Postgres dela. O acesso a dados já era feito por Drizzle e `DATABASE_URL`, e autenticação, sessão e e-mail são próprios. O cliente `@supabase/supabase-js` não tinha uso.

## Decisão

1. **Banco local:** serviço `postgres` (`17.12`) no `docker-compose.yml` existente, só em `127.0.0.1:5432`, com volume próprio. O nome do projeto do Compose não muda, para preservar os volumes da LGTM.
2. **`DATABASE_URL` é a única configuração de banco.** Os scripts dão preferência ao `.env` da raiz, como a API, e não ao `.env.local` que o Bun também carrega.
3. **Migrações em `apps/api/migrations/`,** geradas pelo drizzle-kit e aplicadas pelo migrador do `drizzle-orm`, em uma única transação.
4. **Migração ignorada é erro.** O migrador só compara datas com a última aplicada e pula as mais antigas sem avisar. O `applyMigrations` confere os arquivos da pasta com a tabela de controle e falha citando os que ficaram de fora.
5. **O mesmo código migra o banco real e o PGlite dos testes.** Ele fica em `apps/api/scripts/`, onde estão `drizzle-orm` e `postgres`; os scripts da raiz o importam.
6. **RLS removido.** Ele só protegia as tabelas da Data API do Supabase. Sem políticas, esconderia todas as linhas de um usuário que não fosse dono das tabelas.

## Alternativas consideradas

- **Manter o Supabase só com o Postgres ligado:** menos containers, mas mantém a CLI e a configuração de uma plataforma sem uso.
- **`drizzle-kit migrate`:** traz a ferramenta de geração para a aplicação das migrações e também ignora as antigas.
- **`psql` dentro do container para migrar e limpar dados:** prende os scripts ao nome do container, e não ao `DATABASE_URL`.

## Consequências

- **Positivas:** um container no lugar de doze; duas dependências a menos; qualquer PostgreSQL serve em produção.
- **Negativas e riscos:** não há mais interface gráfica de banco; a porta 5432 pode conflitar com um Postgres instalado; clones e worktrees na mesma máquina continuam compartilhando a infra.
- **Impacto operacional:** os dados do banco antigo não são migrados. Os passos para quem já tinha o projeto estão no `README.md`.
