# chat-agents

Monorepo da plataforma **chat-agents** (experts customizados e conectores). A base usa **Turborepo** com **Bun** como gerenciador de pacotes e runtime de scripts.

## Estrutura

```
chat-agents/
├─ apps/
│  ├─ api/                  # API Nest.js (porta 3000)
│  └─ app/                  # Cliente React + Vite (porta 5173)
├─ packages/
│  ├─ ui/                   # @repo/ui — componentes React compartilhados
│  └─ typescript-config/    # @repo/typescript-config — configs TS estritas
├─ infra/observability/     # configs mínimas da stack LGTM (Loki, Tempo, Mimir)
├─ load/                    # testes de carga da API (k6)
├─ scripts/                 # scripts de infraestrutura (infra:up/down, stack:up, db:migrate, load:test)
├─ docker-compose.yml       # PostgreSQL, Weaviate, stack LGTM e a aplicação (profile app)
├─ .docs/                   # documentação do projeto
├─ .opencode/commands/      # comandos do OpenCode (commit-and-push)
├─ .specs/ .plans/ .adrs/   # specs, planos e decisões arquiteturais
└─ turbo.json               # tasks do monorepo
```

## Requisitos

- **Bun** `1.4.4`
- **Node.js** `>=24`
- **Docker Desktop** em execução (para a infra local: PostgreSQL, Weaviate e LGTM)

## Tudo em Docker

```bash
bun run env:setup    # cria o .env; preencha as chaves antes de continuar
bun run stack:up     # infra, migrações, API, app e servidor LangGraph
```

O app fica em http://localhost:5173. A primeira execução leva alguns minutos para construir as imagens. Encerre o `bun run dev` antes, porque as portas são as mesmas; para usar outras, mude `API_HOST_PORT`, `APP_HOST_PORT` e `LANGGRAPH_HOST_PORT` no `.env`. `bun run infra:down` derruba tudo sem apagar os dados.

| Chave no `.env`                             | Para quê                                                                |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`                         | Respostas do chat e leitura de imagens                                  |
| `OPENAI_API_KEY`                            | Fontes (embeddings) e geração de imagens                                |
| `GEMINI_API_KEY`                            | Áudio, vídeo e geração de vídeos; use um projeto com cobrança ativa     |
| `LANGSMITH_API_KEY`                         | Opcional: avaliações, Studio e, com `LANGSMITH_TRACING=true`, os traces |
| `MAILTRAP_API_TOKEN`, `MAILTRAP_SANDBOX_ID` | E-mail de confirmação de conta                                          |

Sem uma chave, a API sobe, e o app avisa quando o recurso depender dela. O que é enviado a cada serviço está em [Arquitetura](./.docs/ARCHITECTURE.md#o-que-sai-da-máquina).

## Setup para desenvolvimento

```bash
bun install
bun run local:setup              # cria o .env, sobe a infra e aplica as migrações
bunx playwright install chromium
```

O `local:setup` não altera um `.env` que já exista. Ele precisa da porta `5432` livre: se você tem um PostgreSQL instalado na máquina, pare-o antes.

O `.env.example` documenta as variáveis de API, banco e observabilidade. **Se você já tem um `.env` de antes da spec `006`**, troque `LOKI_URL`, `TEMPO_URL`, `MIMIR_URL` e `OTEL_EXPORTER_OTLP_ENDPOINT` pelo bloco `OTEL_SERVICE_NAME` / `OTEL_EXPORTER_OTLP_*_ENDPOINT` do `.env.example`; sem essas variáveis, a API roda sem telemetria. Variáveis `VITE_*` usadas pelo cliente devem ficar em `apps/app/.env` (o Vite carrega `.env` a partir da raiz do app).

### Se você já usava o projeto com Supabase

O banco agora é um PostgreSQL próprio (ADR 0015). Uma vez só:

1. Encerre o Supabase local. **Isto apaga as contas de teste do banco antigo:**

   ```bash
   bunx supabase@2.122.1 stop --project-id chat-agents --no-backup
   ```

2. No `.env` (e no `.env.local`, se existir), remova as variáveis `SUPABASE_*` e `VITE_SUPABASE_*` e copie o `DATABASE_URL` do `.env.example`.
3. Rode `bun install`, `bun run infra:up` e `bun run db:migrate`.
4. Se sobrar uma pasta `supabase/` na raiz, apague-a: são só arquivos locais da CLI.

## Desenvolvimento

```bash
bun run dev                    # sobe api (3000) e app (5173)
bun run dev --filter=api       # sobe apenas a API
bun run dev --filter=app       # sobe apenas o app
```

- API: http://localhost:3000/api/v1/health → `200` com `{"status":"ok"}`
- App: http://localhost:5173/ → sign-in ou, com sessão, o chat com os experts

### Scripts da raiz

| Comando                 | O que faz                                                    |
| ----------------------- | ------------------------------------------------------------ |
| `bun run dev`           | Sobe `api` e `app` em modo desenvolvimento via Turborepo     |
| `bun run build`         | Gera o build de apps/pacotes via Turborepo                   |
| `bun run lint`          | Roda OXLint nos workspaces e nos scripts da raiz             |
| `bun run format`        | Formata o monorepo com OXFmt                                 |
| `bun run codes:fix`     | Aplica correções do OXLint (`--fix`) e formatação do OXFmt   |
| `bun run types:check`   | Checa tipos em todos os workspaces e nos scripts da raiz     |
| `bun run test`          | Roda testes Vitest (unitários/integração) nos workspaces     |
| `bun run test:e2e`      | Roda E2E: Supertest da API e Playwright do app               |
| `bun run local:setup`   | Instala, cria o `.env`, sobe a infra e aplica as migrações   |
| `bun run stack:up`      | Sobe o projeto inteiro em Docker                             |
| `bun run infra:up`      | Sobe PostgreSQL, Weaviate e a stack LGTM                     |
| `bun run infra:down`    | Derruba a infra e a aplicação em Docker, sem apagar os dados |
| `bun run test:weaviate` | Testa a busca e o isolamento no Weaviate real                |
| `bun run evals`         | Avalia os experts com os modelos reais (ver QA)              |
| `bun run db:migrate`    | Aplica as migrações pendentes no banco de `DATABASE_URL`     |
| `bun run load:test`     | Roda os testes de carga da API com k6 (ver QA)               |

Também é possível rodar por workspace, por exemplo `bun run --cwd apps/api test` ou `bunx turbo run lint --filter=app`.

## Infraestrutura local

```bash
bun run infra:up
bun run db:migrate
bun run infra:down
```

- **Stack LGTM** (`docker-compose.yml`):
  - Grafana: http://localhost:3002 (`admin` / `admin` no primeiro acesso), com datasources, os dashboards **API Overview** e **Auth** (pasta `chat-agents`) e os alertas já provisionados
  - Loki: http://localhost:3100
  - Tempo: http://localhost:3200 (OTLP em `4317`/`4318`)
  - Mimir: http://localhost:9009
- **PostgreSQL** (`docker-compose.yml`): `postgresql://postgres:postgres@127.0.0.1:5432/chat_agents`. Os dados ficam no volume `postgres-data`; para abrir um terminal SQL, use `docker compose exec postgres psql -U postgres chat_agents`.

- **Weaviate:** http://127.0.0.1:8080, com dados no volume `weaviate-data`.

### MCP do Playwright

O `.mcp.json` também registra o MCP do Playwright, usado para os screenshots de `.screenshots/` (ver [QA](.docs/QA.md#screenshots-das-telas)). Não precisa de configuração; na primeira vez, o Claude Code pede aprovação do servidor.

### MCP do Grafana

O `.mcp.json` registra o MCP do Grafana para o Claude Code, em modo somente leitura. Cada dev usa o token do próprio Grafana local:

1. Com a infra no ar, abra http://localhost:3002, vá em **Administration → Users and access → Service accounts** e crie uma service account com papel **Viewer**.
2. Gere um token e coloque-o em `GRAFANA_SERVICE_ACCOUNT_TOKEN` no `.env`.
3. Reinicie o Claude Code na raiz do projeto e aprove o servidor `grafana`.

O `scripts/mcp-grafana.ts` lê o `.env` e repassa ao container só a URL e o token. Se o volume `grafana-data` for apagado, gere um token novo.

### Configuração dos serviços

As configurações dos serviços LGTM e o provisionamento do Grafana ficam em `infra/observability/`. Com as variáveis `OTEL_*` no `.env`, a API envia traces ao Tempo, métricas ao Mimir e logs ao Loki (ver [Desenvolvimento → Observabilidade](./.docs/DEVELOPMENT.md#observabilidade-o11y)). Depois de mudar algo ali, recrie os serviços com `docker compose up -d --force-recreate grafana mimir tempo`. As migrações ficam em `apps/api/migrations/`.

## Testes

- **API:** Vitest para unitários/integração e Supertest para E2E (`apps/api/src/**/*.spec.ts` e `apps/api/test/*.e2e-spec.ts`).
- **App:** Vitest + Testing Library para componentes (`apps/app/src/**/*.test.tsx`) e Playwright para smoke E2E (`apps/app/e2e/`).
- O E2E do app sobe o Vite automaticamente via `webServer` do Playwright na porta `5173`.

```bash
bunx playwright install chromium
bun run test
bun run test:e2e
```

## Qualidade

- **OXLint** (`.oxlintrc.json` e configs por workspace) e **OXFmt** (`.oxfmtrc.json`).
- **TypeScript estrito** compartilhado em `packages/typescript-config` (`strict`, `noUncheckedIndexedAccess`).
- **Lefthook + lint-staged** (`lefthook.yml`, `.lintstagedrc.json`): o hook `pre-commit` roda OXLint `--fix` e OXFmt nos arquivos em stage.
- **commitlint + Conventional Commits** (`commitlint.config.mjs`, `@commitlint/config-conventional`): o hook `commit-msg` valida a mensagem de commit no padrão `tipo(escopo opcional): descrição` (ex.: `feat: adiciona validação de commits`, `fix(api): corrige rota`).
- **Comando `/commit-and-push`** (`.opencode/commands/commit-and-push.md`): usado ao final de cada spec, analisa as mudanças pendentes, gera a mensagem em Conventional Commits, faz `git add`, commit (com os hooks ativos) e `git push`. O commit inclui o trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`.

## Commits e push

- Mensagens seguem **Conventional Commits** e são validadas no hook `commit-msg`.
- Ao final de cada spec (ou quando quiser commitar tudo e enviar), rode `/commit-and-push` no OpenCode: o comando inspeciona `git status`/diffs, gera a mensagem, valida no commitlint, faz `git add -A`, cria o commit e executa o push.
- Todo commit criado pelo comando inclui o trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`.
- Requer um remote configurado (`git remote -v`) e uma branch ativa; sem remote ou fora de branch, o comando aborta sem commitar. Não usa `--no-verify` nem force push.

## Documentação

- [Arquitetura](./.docs/ARCHITECTURE.md)
- [Regras de desenvolvimento](./.docs/DEVELOPMENT.md)
- [QA](./.docs/QA.md)
- [Design](./.docs/DESIGN.md) e [Design System](./.docs/DESIGN_SYSTEM.md)
- [Negócio](./.docs/BUSINESS.md)
- [Regras de processo](./.docs/RULES.md)
- [Guia para agentes](./.docs/AGENTS.md)
