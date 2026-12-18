# Desenvolvimento

Regras aplicáveis a qualquer tarefa, mudança ou correção de código.

## Princípios de código

- **Clean Code** e **SOLID**.
- **DRY por padrão**, evitando abstração prematura: duplicação pontual (WET) é aceitável quando extrair uma abstração criaria acoplamento ou complexidade desnecessários.
- **TypeScript estrito**: o `base.json` já ativa `strict` e `noUncheckedIndexedAccess`; não relaxe flags para "resolver" erros.
- Siga o padrão e o estilo do código ao redor.
- Ferramental: **OXLint** para lint e **OXFmt** para formatação (configs na raiz e por workspace); **Lefthook + lint-staged** rodam ambos no `pre-commit`, e **commitlint** (`@commitlint/config-conventional`) valida a mensagem no hook `commit-msg`. Mensagens de commit seguem **Conventional Commits** (`tipo(escopo opcional): descrição`). Ao final de cada spec, o comando `/commit-and-push` do OpenCode (`.opencode/commands/commit-and-push.md`) analisa as mudanças, gera a mensagem, faz `git add`, commit e push com o trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`.

## Arquitetura (back-end)

Aplicar **camadas** combinadas com **Vertical Slices** (fatiar por domínio: `accounts`, `agents`, `connectors`, etc.). Estrutura-alvo:

```
apps/api/src/
├─ modules/
│  ├─ <domain>/
│  │  ├─ domain/          # entidades e serviços de domínio
│  │  ├─ application/     # casos de uso
│  │  ├─ infrastructure/  # implementações concretas (repositórios, eventos, filas)
│  │  └─ interface/       # endpoints HTTP, requests/handlers
│  └─ shared/             # código e lógica compartilhados entre domínios
```

| Camada         | Responsabilidade                                                                        |
| -------------- | --------------------------------------------------------------------------------------- |
| Domain         | Entidades e serviços de domínio (regras de negócio puras)                               |
| Application    | Casos de uso                                                                            |
| Infrastructure | Implementações concretas: repositórios, mensageria/eventos, filas, integrações externas |
| Interface      | Endpoints HTTP, requests e handlers                                                     |
| Shared         | Arquivos e lógicas compartilhadas em `src/modules/shared`                               |

Estado atual: `apps/api` já tem a raiz mínima (`src/main.ts`, `src/app.module.ts`, `src/app.controller.ts`) e `src/modules/shared/supabase/supabase.service.ts` (cliente Supabase lazy). Os módulos de domínio serão criados pelas próximas specs. Ver [ARCHITECTURE.md](./ARCHITECTURE.md).

## Testes

- **TDD (Test-Driven Development)** como prática.
- Ao final de cada mudança, deve haver testes cobrindo os comportamentos alterados:
  - Unitários e de integração: **Vitest** (front-end e back-end).
  - E2E: **Playwright** (front-end) e **Supertest** (API).
- Estado atual: runners configurados e executáveis.
  - `bun run test` — Vitest em `apps/api` (`src/**/*.spec.ts`) e `apps/app` (`src/**/*.{test,spec}.{ts,tsx}` com Testing Library/jsdom).
  - `bun run test:e2e` — Supertest em `apps/api` (`test/**/*.e2e-spec.ts`) e Playwright em `apps/app` (`e2e/`). Instale o Chromium com `bunx playwright install chromium`.
  - O E2E do app sobe o Vite automaticamente via `webServer` do Playwright.
- Ao adicionar novos scripts ou runners, registre no `package.json`, no `turbo.json` e atualize [QA.md](./QA.md).

## Observabilidade (O11y)

- Stack **Grafana LGTM** (Logs, Grafana, Tempo/Traces, Mimir/Metrics) disponível localmente via `docker-compose.yml` (`bun run infra:up`).
- Endpoints locais documentados em `.env.example`: Grafana `http://localhost:3002`, Loki `http://localhost:3100`, Tempo `http://localhost:3200` (OTLP em `4317`/`4318`), Mimir `http://localhost:9009`.
- Desde o dia zero, novos fluxos devem emitir logs e ser integráveis à observabilidade.

## UI

- **A11y:** todos os componentes devem ser acessíveis.
- **Responsividade:** todos os componentes devem funcionar em desktop, tablet e mobile.
- **Tema:** somente claro, seguindo [DESIGN.md](./DESIGN.md) e [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).
- Antes de tocar em UI, siga as skills obrigatórias de [AGENTS.md](./AGENTS.md).

## Documentação

- Manter a documentação em `.docs/` em **pt-BR**, atualizada quando decisões ou comandos mudarem.
- Toda entrega segue [RULES.md](./RULES.md) (plano, ADR e resumo final); toda spec executada termina com o comando `/commit-and-push` (`git add`, commit em Conventional Commits com co-autoria do OpenCode e push).
