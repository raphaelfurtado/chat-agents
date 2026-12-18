---
name: orchestrate-me
description: Implementa várias specs de uma vez, com o agente principal atuando como orquestrador de subagents — um subagent em background por spec, cada um executando o fluxo do `implement-me` de ponta a ponta em um git worktree isolado, em paralelo. Use sempre que o usuário disser "orchestrate-me", passar um range ou lista de specs (ex.: "001-010", "003,005,007", "implemente as specs 001 a 005"), ou pedir para implementar várias specs em paralelo/de uma vez. Para uma única spec, use `implement-me`.
---

# Orchestrate Me

Você é o **orquestrador**. Você não implementa specs: você resolve o conjunto de specs, monta o grafo de dependências, fecha lacunas com o usuário **antes** de disparar o trabalho, sobe **um subagent em background por spec** (cada um em seu próprio git worktree), acompanha o progresso, integra cada entrega na branch principal e entrega um relatório consolidado.

Cada subagent executa o fluxo da skill `implement-me` (`.claude/skills/implement-me/SKILL.md`) para uma única spec, com as adaptações de [references/subagent-prompt.md](references/subagent-prompt.md).

## Entrada

Aceite qualquer combinação de:

- Range: `001-010` → specs 001 a 010 inclusive.
- Lista: `001,003,007` ou `001 003 007`.
- Misto: `001-003,007,010-012`.
- Nomes ou caminhos: `auth-sign-in`, `.specs/003-auth-sign-in.md`.
- Opcional: `--max-paralelo N` (padrão: sem limite — todas as specs prontas sobem juntas). Sugira um limite (ex.: 4–6) se o range for grande, já que cada subagent roda `bun install`, testes e build.

Resolva cada número para o arquivo `./.specs/<NNN>-*.md`. Ignore `_template.md`. Se um número do range não tiver arquivo, liste os faltantes e pergunte se segue sem eles. Se um número casar com mais de um arquivo, pergunte qual usar. Com uma única spec resolvida, sugira `implement-me` (pode seguir com a orquestração se o usuário quiser).

## 1. Pré-voo (orquestrador, em primeiro plano)

1. Leia `.docs/AGENTS.md` e, no mínimo, `.docs/RULES.md`, `.docs/ARCHITECTURE.md` e `.docs/QA.md`, para conhecer o processo, a stack real e o gate de QA. O detalhe de implementação fica com os subagents.
2. Verifique o repositório: `git status --short --branch`, `git branch --show-current`, `git remote -v`.
   - Árvore suja → pare e peça para commitar/stash antes (os worktrees partem do `HEAD`, então mudanças não commitadas não chegariam aos subagents).
   - HEAD destacado ou sem remote → avise: a integração local funciona, mas o push ficará bloqueado.
3. Garanta que `.orchestration/` está no `.gitignore` (adicione se faltar, sem commitar à parte; entra no primeiro commit de integração).
4. Crie o diretório da execução: `.orchestration/<AAAAMMDD-HHMM>/` (o **RUN_DIR**, use caminho absoluto). Ele guarda o estado da orquestração e os arquivos de progresso dos subagents.

## 2. Grafo de dependências e ondas

1. Leia o cabeçalho de cada spec e extraia `**Depende de:**` (`—` = nenhuma).
2. Classifique cada dependência:
   - **No conjunto** → aresta do grafo.
   - **Fora do conjunto** → verifique se já foi implementada (existe `./.plans/<spec>-plan.md` **e** ADR/commit correspondente em `git log --oneline --grep <spec>`). Se não foi, avise e pergunte: incluir no conjunto, seguir assim mesmo (assumindo o risco) ou remover a spec dependente.
3. Detecte ciclos. Se houver ciclo, pare e mostre-o.
4. Calcule as **ondas** (ordenação topológica): onda 1 = specs sem dependências pendentes; onda N = specs cujas dependências estão todas nas ondas anteriores. A execução não espera a onda inteira terminar: uma spec sobe assim que **todas as suas dependências estiverem integradas** na branch principal.
5. Mostre ao usuário o plano de execução (tabela: spec, depende de, onda) e o paralelismo máximo real. Ex.: "001-005 → onda 1: 001 · onda 2: 002, 004 · onda 3: 003 · onda 4: 005".

## 3. Auditoria das specs antes de disparar (feature-concept em lote)

Subagents em background **não conseguem perguntar ao usuário**. Por isso, feche as lacunas agora:

1. Para cada spec, aplique a skill `feature-concept` em modo de auditoria (objetivo, escopo, fluxos/erros, dados/permissões, UI, critérios de aceite verificáveis, impacto arquitetural). Com muitas specs, você pode delegar a auditoria a subagents somente leitura (`Explore`) em paralelo, pedindo de volta apenas a lista de perguntas bloqueantes com uma recomendação para cada.
2. Junte **todas** as perguntas bloqueantes ou de alto impacto, agrupadas por spec, e faça-as ao usuário de uma vez (use `AskUserQuestion` com até 4 perguntas por chamada; repita se precisar). Nada de perguntas cerimoniais.
3. Atualize cada spec em `./.specs/` com as respostas e premissas, e commite essas atualizações antes de disparar (use o procedimento da skill `commit-and-push`, ex.: `docs(specs): ...`), para que os worktrees já partam delas.
4. Se uma spec continuar com bloqueio sem resposta, marque-a como `bloqueada` (e as dependentes dela como `bloqueada-por-dependência`) e siga com as demais.

## 4. Reserve recursos compartilhados

Para evitar colisões entre subagents paralelos, pré-aloque e registre em `RUN_DIR/state.md`:

- **Número do ADR** por spec: a partir do maior `./.adrs/NNNN-*.md`, atribua números sequenciais na ordem das specs (ex.: 001 → 0005, 002 → 0006...).
- **Branch** por spec: `orchestrate/<spec-name>`.
- **Portas** por spec, para dev server/E2E: base + índice (ex.: app `3100 + i*10`, api `3101 + i*10`). Nunca as portas padrão usadas pelo usuário.
- **Arquivo de progresso**: `RUN_DIR/<spec-name>.md`.

`state.md` é a fonte da verdade da orquestração: tabela com spec, onda, status (`pendente` → `rodando` → `concluída` | `falhou` | `bloqueada` → `integrada`), agent id, branch, worktree, commit e observações. Atualize-o a cada mudança de estado.

## 5. Dispare os subagents

Para cada spec pronta (dependências integradas), suba um subagent com a ferramenta **Agent**:

- `subagent_type`: `general-purpose`
- `isolation`: `"worktree"`, que dá a cada subagent uma cópia isolada do repositório a partir do `HEAD` atual
- `run_in_background`: `true`
- `description`: `implementa spec <NNN>`
- `prompt`: o template de [references/subagent-prompt.md](references/subagent-prompt.md), com todas as variáveis preenchidas (spec, ADR, branch, portas, RUN_DIR, caminho absoluto do repositório principal, decisões da auditoria).

**Envie todas as specs prontas na mesma mensagem, com várias chamadas Agent**, para que rodem de fato em paralelo, respeitando `--max-paralelo` se informado. Registre o agent id de cada uma em `state.md`.

Logo após disparar, informe ao usuário: quais specs subiram, quais aguardam dependência e quais estão bloqueadas.

## 6. Acompanhe o progresso

- Cada subagent atualiza `RUN_DIR/<spec-name>.md` a cada etapa (contexto → auditoria → plano → implementação com X/Y tarefas → QA → ADR → commit). Veja o formato no template.
- Você é notificado automaticamente quando um subagent termina. **Não faça polling com sleep.** Se quiser um acompanhamento contínuo, use `Monitor` sobre os arquivos de progresso do `RUN_DIR`.
- A cada notificação, e sempre que o usuário perguntar, leia os arquivos de progresso e mostre um painel curto:

  ```text
  001-auth-sign-up         ✅ integrada (a1b2c3d)
  002-auth-confirm-account 🔄 implementação 4/7 · QA pendente
  004-auth-forgot-password 🔄 plano gerado
  003-auth-sign-in         ⏳ aguardando 002
  005-auth-reset-password  ⏳ aguardando 003, 004
  ```

- Se um subagent precisar de orientação (ele registra `bloqueado` no progresso ou termina reportando dúvida), pergunte ao usuário e continue o mesmo subagent com `SendMessage` (pelo agent id), em vez de subir outro do zero.
- Nunca invente o resultado de um subagent que ainda está rodando.

## 7. Integre cada entrega (sequencial, na branch principal)

Quando um subagent terminar com sucesso, integre **um de cada vez**, na ordem em que terminaram (com empate, menor número de spec primeiro):

1. Confira o relatório do subagent: commit na branch `orchestrate/<spec>`, QA verde e critérios de aceite com evidência. Se o QA não passou, trate como falha (passo 8).
2. No repositório principal: `git merge --no-ff orchestrate/<spec-name> -m "<mensagem>"`. A mensagem segue Conventional Commits em pt-BR e as regras da skill `commit-and-push`, ex.: `chore(orchestrate): integra spec 002-auth-confirm-account`, com o trailer de co-autoria. Hooks ativos, sem `--no-verify`.
3. **Conflitos**: resolva preservando o comportamento das duas specs. Casos típicos:
   - Docs e índices (`.docs/*`, barrels, rotas): una os dois lados.
   - Lockfile: aceite um lado e rode `bun install` para regenerar.
   - Artefatos sequenciais gerados (ex.: migrations do Drizzle e seu journal): não edite o journal à mão. Regenere a migration da spec sendo integrada a partir do schema já mesclado.

   Se o conflito for grande ou ambíguo, continue o subagent da spec com `SendMessage` pedindo que ele faça o merge da branch principal na própria branch e resolva; depois tente a integração de novo.
4. Rode o gate de QA de `.docs/QA.md` na branch principal integrada (lint, check-types, testes, build). Se quebrar por causa da integração, corrija (ou delegue ao subagent da spec) antes de seguir. Nunca integre a próxima spec sobre uma branch principal vermelha.
5. Faça o push conforme a skill `commit-and-push` (sem force). Se estiver bloqueado, registre e siga integrando localmente.
6. Atualize `state.md` (`integrada`, hash do commit), remova o worktree (`git worktree remove <caminho>`) e apague a branch local (`git branch -d orchestrate/<spec-name>`).
7. **Desbloqueie dependentes**: dispare imediatamente (passo 5) toda spec cujas dependências agora estão todas integradas. Ela parte do `HEAD` atualizado.
8. Informe ao usuário: spec integrada, commit, e quais specs subiram em seguida.

## 8. Falhas

- Um subagent que falhou (QA vermelho sem conserto, erro, critério de aceite sem evidência) fica com status `falhou`. As specs que dependem dela ficam `bloqueada-por-dependência`. As specs independentes **continuam normalmente**.
- Ofereça uma nova tentativa: continue o mesmo subagent via `SendMessage` com o diagnóstico (preferível) ou suba outro. No máximo 1 nova tentativa automática por spec; depois, pergunte ao usuário.
- Nunca integre uma branch com QA vermelho. Nunca marque uma spec como concluída sem evidência.
- Se o usuário pedir para parar, interrompa só os subagents que você subiu (`TaskStop` pelo id), registre o estado em `state.md` e reporte o que ficou pendente. Os worktrees com trabalho são preservados.

## 9. Relatório final consolidado

Quando não restar spec `rodando` nem `pendente` desbloqueável, imprima:

- **Resumo da execução**: tabela com spec, status final, commit de integração, ADR, duração aproximada.
- **Ondas executadas** e o paralelismo atingido.
- **Por spec** (condensado do relatório de cada subagent): ADR e decisões, critérios de aceite (status + evidência), bibliotecas instaladas, arquivos principais, pendências e limitações.
- **Integração**: conflitos encontrados e como foram resolvidos, resultado do QA após cada merge.
- **Passos manuais de QA** consolidados.
- **Commit e push**: branch, commits de integração e resultado do push (ou motivo do bloqueio).
- **Falhas e bloqueios**: specs `falhou` / `bloqueada` / `bloqueada-por-dependência`, causa e próximo passo recomendado.
- **Caminhos**: specs, planos (`./.plans/`), ADRs (`./.adrs/`) e `RUN_DIR/state.md`.

## Guardrails

- O orquestrador não implementa specs diretamente. Ele coordena, integra, resolve conflitos de integração e corrige quebras causadas pela integração.
- Um subagent por spec, sempre em `isolation: "worktree"` e `run_in_background: true`. Nunca dois subagents na mesma árvore de trabalho.
- Respeite as dependências: nenhuma spec sobe antes de suas dependências estarem integradas.
- Perguntas ao usuário acontecem no orquestrador (pré-voo e bloqueios), nunca nos subagents.
- Integração sequencial, com QA verde a cada merge. Sem `--no-verify`, force push, `--amend` ou reescrita de histórico da branch principal.
- Todas as regras do `implement-me` e do `.docs/RULES.md` valem para cada spec: plano em `./.plans/`, TDD, ADR em `./.adrs/` e relatório.
- Não exponha segredos. Arquivos `.env*` copiados para worktrees nunca são commitados.
