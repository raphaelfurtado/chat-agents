# Plano de Implementação — Comando `commit-and-push`

- **Data:** 2026-12-17
- **Origem:** solicitação direta (sem spec em `.specs/`)
- **Status:** concluído

## Resumo

Criar o comando do OpenCode `/commit-and-push` (`.opencode/commands/commit-and-push.md`) que inspeciona o estado do Git, analisa todas as mudanças pendentes, gera uma mensagem de commit no padrão **Conventional Commits**, adiciona as mudanças com `git add`, cria o commit com co-autoria do OpenCode e executa o `git push`. Integrar o fluxo à skill `implement-me` para que toda spec executada termine com commit e push.

## Decisões e premissas

- **Tipo de comando:** comando customizado do OpenCode (v2), em `.opencode/commands/commit-and-push.md`, invocado como `/commit-and-push` (a geração da mensagem exige análise das mudanças pelo agente). A documentação do OpenCode V2 foi consultada em `https://opencode.ai/docs/commands`.
- **Formato do commit:** Conventional Commits validado por commitlint (já configurado no hook `commit-msg`): `tipo(escopo opcional): descrição`, header/corpo <= 100 caracteres, tipos permitidos pelo `@commitlint/config-conventional`.
- **Co-autoria:** trailer obrigatório `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>` no rodapé da mensagem, separado do corpo por linha em branco.
- **Escopo do stage/push:** `git add -A` (todas as mudanças pendentes, respeitando `.gitignore`), commit único e `git push`; sem `--no-verify`, sem `--force`/`--force-with-lease`, sem commit vazio.
- **Ausência de mudanças:** se não houver mudanças pendentes, não cria commit; se houver commits locais à frente do upstream, apenas faz push; caso contrário, informa que não há nada a fazer.
- **Remote/upstream ausente:** validar `git remote -v` e upstream antes de commitar; sem remote (ou sem remoto determinável), aborta com mensagem clara, sem commit. Se houver remote mas a branch não tiver upstream, usa `origin` (ou o único remoto) com `git push -u <remoto> <branch>`.
- **Integração com specs:** atualizar `.agents/skills/implement-me/SKILL.md` para executar o fluxo do `commit-and-push` ao final da execução de toda spec, registrar no relatório final e incluir guardrail.
- **Documentação:** atualizar `.docs/RULES.md`, `.docs/AGENTS.md`, `.docs/DEVELOPMENT.md`, `.docs/QA.md`, `.docs/ARCHITECTURE.md` e `README.md`.
- **Validação neste ambiente:** não há remote configurado no clone; o comando será validado por revisão, teste de mensagem com trailer via `bunx commitlint` e verificação de que o arquivo está no local correto. Não haverá commit/push real nesta tarefa (sem remote e sem pedido explícito de execução da spec atual).

## Tarefas

- [x] **T1 — Criar o comando `/commit-and-push`**
  - Ação: criar `.opencode/commands/commit-and-push.md` com frontmatter (`description`) e template detalhado (inspeção do git, geração da mensagem, validação com commitlint, `git add -A`, `git commit`, `git push`, tratamento de erros/guardrails, relatório final).
  - Teste/verificação: revisão do arquivo; validar mensagem de exemplo com trailer via `bunx commitlint`.

- [x] **T2 — Integrar ao fluxo de execução de spec (`implement-me`)**
  - Ação: atualizar `.agents/skills/implement-me/SKILL.md` para executar o fluxo do `commit-and-push` ao final de cada spec e reportar commit/push; atualizar guardrails.
  - Teste/verificação: revisão da skill e do descritivo.

- [x] **T3 — Atualizar documentação do projeto**
  - Ação: documentar Conventional Commits + co-autoria OpenCode + comando `/commit-and-push` em `.docs/RULES.md`, `.docs/AGENTS.md`, `.docs/DEVELOPMENT.md`, `.docs/QA.md`, `.docs/ARCHITECTURE.md` e `README.md`.
  - Teste/verificação: `rg` por `commit-and-push` e `Co-authored-by`.

- [x] **T4 — QA final e ADR**
  - Ação: rodar `bun run codes:fix`, `bun run lint`, `bun run types:check` (e testes se aplicável); criar `.adrs/0003-commit-and-push.md`; concluir checklist.
  - Teste/verificação: comandos com saída 0 e ADR revisado.

## QA e verificação manual

- `bunx commitlint` com mensagem válida contendo `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>` → exit 0.
- `bunx commitlint` com mensagem fora do padrão → exit 1.
- Revisão de `.opencode/commands/commit-and-push.md` e de `.agents/skills/implement-me/SKILL.md`.
- `bun run codes:fix`, `bun run lint`, `bun run types:check`.
- Em ambiente com remote: executar `/commit-and-push` no OpenCode e conferir commit no `git log` (incluindo trailer) e push no remoto; sem mudanças, confirmar que não cria commit vazio; sem remote, confirmar bloqueio claro.

## Resultado

- `.opencode/commands/commit-and-push.md` criado (comando `/commit-and-push` do OpenCode V2) com inspeção do Git, geração de mensagem Conventional Commits, validação via `bunx commitlint`, trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`, `git add -A`, commit com hooks ativos e push seguro (sem force/`--no-verify`), além de bloqueio claro sem remote/branch ou com arquivo sensível.
- `.agents/skills/implement-me/SKILL.md` atualizada: toda spec termina com `/commit-and-push` e o relatório final inclui a seção **Commit e push**; guardrail adicionado.
- Documentação atualizada em `.docs/RULES.md`, `.docs/AGENTS.md`, `.docs/DEVELOPMENT.md`, `.docs/QA.md`, `.docs/ARCHITECTURE.md` e `README.md`.
- ADR criado em `.adrs/0003-commit-and-push.md`.
- Validação: mensagem de exemplo com trailer aceita por `bunx commitlint` (exit 0); `bun run codes:fix`, `bun run lint`, `bun run types:check` e `bun run test` passaram (exit 0). Push real não testado porque o clone local não possui remote configurado (`git remote -v` vazio).

## Riscos

- **Sem remote local:** o push não pode ser testado neste clone; documentar e tratar o bloqueio no próprio comando.
- **Hooks no commit:** `pre-commit` (lint-staged) pode alterar arquivos e `commit-msg` (commitlint) pode rejeitar a mensagem; o comando deve corrigir e tentar novamente sem `--no-verify`.
- **Mensagem gerada pelo agente:** o template exige validação prévia com `bunx commitlint --edit` e resumo coerente das mudanças para reduzir risco de mensagem imprecisa.
- **Stage amplo (`git add -A`):** inclui todas as mudanças pendentes, inclusive deleções; o comando deve revisar `git status`/`git diff` antes e não commitar segredos/arquivos ignorados.
