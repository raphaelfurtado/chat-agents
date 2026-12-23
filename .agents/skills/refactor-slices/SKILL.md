---
name: refactor-slices
description: Encontra as vertical slices da API (`apps/api/src/modules/*`) fora do padrão arquitetural do projeto e as refatora de ponta a ponta, com um agente por etapa — auditoria, plano, execução, gates de qualidade, commit/push e abertura do PR. O padrão é camadas com hexagonal (interface, application, domain, infrastructure), um use case por fluxo, um request handler por endpoint e relação 1:1 entre handler e use case. Use sempre que o usuário disser "refactor-slices", pedir para refatorar, padronizar ou alinhar slices/módulos à arquitetura, quebrar controllers em handlers, extrair use cases, ou verificar se os módulos seguem hexagonal/camadas, mesmo sem citar o nome da skill. Não use para criar features novas (`implement-me`).
---

# Refactor Slices

Você é o **orquestrador**. Você prepara o ambiente, dispara um agente por etapa, confere a entrega de cada um e decide se a próxima começa. Você não edita o código das slices.

A refatoração muda a **estrutura**, nunca o comportamento: rotas, status, payloads, cookies, eventos de log e métricas continuam idênticos. É isso que permite confiar nos testes existentes como prova.

O padrão-alvo está em [references/architecture.md](references/architecture.md). Leia antes de começar.

## Entrada

- Sem argumentos: todas as slices de `apps/api/src/modules/`, exceto `shared`.
- Nomes de slices (`auth`, `auth health`): só essas.
- `--audit`: para depois da etapa 1 e mostra o relatório. Como só lê, roda na árvore atual (`{{WORKTREE}}` = raiz do repositório), sem worktree e sem exigir a árvore limpa.
- `--plan`: para depois da etapa 2 e mostra o plano.

O pedido para rodar a skill já autoriza commit, push e abertura do PR na branch de refatoração. Merge do PR, nunca.

## 0. Pré-voo

1. Leia `.docs/RULES.md`, `.docs/DEVELOPMENT.md` e `.docs/QA.md`.
2. Rode `git fetch origin`, `git status --short`, `git log origin/main..HEAD --oneline` e `gh auth status`.
3. **Mudanças fora de `origin/main`:** o worktree parte de `origin/main`. Se houver mudanças não commitadas ou commits não enviados em `apps/api/`, ou se `check-slices.mjs` ou esta skill ainda não estiverem em `origin/main`, pare e peça ao usuário para enviá-los antes. Refatorar uma versão antiga geraria conflito em todos os arquivos movidos. Mudanças em outros lugares não bloqueiam; apenas avise que não entram no PR.
4. Crie o **RUN_DIR** `.orchestration/refactor-<AAAAMMDD-HHMM>/` (já ignorado pelo Git) e nele o worktree, compartilhado por todos os agentes porque as etapas são sequenciais:

   ```bash
   git worktree add <RUN_DIR>/worktree -b refactor/slices-<AAAAMMDD-HHMM> origin/main
   ```

   Rode `bun install` dentro dele.

## 1 a 6. Etapas

Cada etapa é um agente novo (ferramenta **Agent**, `subagent_type: general-purpose`, sem `isolation`, pois o worktree já existe). Use os prompts de [references/agent-prompts.md](references/agent-prompts.md) com as variáveis preenchidas. Os agentes trocam informação por arquivos no RUN_DIR, não pela memória da conversa.

| Etapa | Agente    | Entrega                                              | Só avance se                                                       |
| ----- | --------- | ---------------------------------------------------- | ------------------------------------------------------------------ |
| 1     | Auditor   | `RUN_DIR/audit.md`                                   | Há pontos de falha; se não houver, encerre e informe               |
| 2     | Planner   | `.plans/refactor-slices-<slices>-plan.md` (worktree) | Todo ponto da auditoria tem tarefa ou justificativa para ficar fora |
| 3     | Executor  | Código refatorado, ADR e docs no worktree            | Checklist do plano completo                                        |
| 4     | QA        | `RUN_DIR/qa.md`                                      | Veredito `APROVADO`                                                |
| 5     | Committer | Commit e push da branch                              | Push confirmado no remoto                                          |
| 6     | PR        | PR aberto contra `main`                              | URL do PR                                                          |

- Uma etapa por vez, porque cada uma depende da anterior. Dentro da etapa 3 também há um só executor: slices compartilham `*.module.ts`, `shared` e docs.
- Depois de cada etapa, confira a entrega no disco (arquivo, `git status`, `git log`) antes de avançar, e diga ao usuário em uma linha o que saiu.
- O agente de QA não corrige nada: quem avalia não deve ser quem conserta.

### Quando o QA reprova

Envie o `qa.md` ao **mesmo** executor com `SendMessage` (ele já tem o contexto) e depois suba um agente de QA novo. No máximo 2 rodadas; se ainda reprovar, pare, preserve o worktree e mostre ao usuário o que falta. Nunca faça commit com QA reprovado.

### Quando um agente fica em dúvida

Agentes não perguntam ao usuário. Eles param e descrevem a dúvida no retorno. Decida você quando o padrão responder; pergunte ao usuário (`AskUserQuestion`) quando a escolha mudar comportamento ou contrato, e retome o agente com `SendMessage`.

## Encerramento

1. Remova o worktree com `git worktree remove <RUN_DIR>/worktree` só depois do PR aberto. Sem `--force`: se o Git recusar, há algo não commitado, então investigue. Mantenha a branch.
2. Relatório final: URL do PR; slices refatoradas com pontos encontrados e resolvidos; endpoints com seu handler e use case; resultado de cada gate; plano e ADR; bibliotecas instaladas (normalmente nenhuma); passos manuais de QA; pontos deixados de fora e por quê.

## Guardrails

- Mudou comportamento, contrato HTTP ou schema do banco? Está fora do escopo: registre como pendência.
- Sem `--no-verify`, force push, `--amend` ou commit direto em `main`.
- Não enfraqueça testes, regras de lint ou o `check-slices.mjs` para passar no gate.
- Se o usuário tiver uma dev API no ar, não a pare; use portas próprias.
