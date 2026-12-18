# ADR 0003 — Comando `commit-and-push` com Conventional Commits e co-autoria do OpenCode

- **Data:** 2026-12-17
- **Status:** aceito
- **Spec relacionada:** N/A (solicitação direta)

## Contexto

O repositório já valida mensagens de commit com commitlint + Conventional Commits no hook `commit-msg` (ADR 0002), mas o fluxo de stage, geração de mensagem, commit e push ao final de cada spec ainda era manual. Era necessário padronizar e automatizar esse encerramento para que toda spec entregue pelo agente termine com um commit coerente no histórico e enviado ao remoto, registrando o OpenCode como co-autor.

## Decisão

1. Criar o comando de projeto do OpenCode `/commit-and-push` em `.opencode/commands/commit-and-push.md` (formato de comandos do OpenCode V2), com `description` no frontmatter e instruções executáveis para o agente.
2. O comando deve:
   - inspecionar `git status`, diffs staged/unstaged, arquivos não rastreados, `git log` e remotes;
   - abortar sem commitar quando não houver remote configurado, quando o HEAD estiver destacado (sem branch) ou houver arquivo sensível não ignorado em stage;
   - gerar uma mensagem em **Conventional Commits** (`tipo(escopo opcional): descrição`) em pt-BR, com header/corpo até 100 colunas, validada previamente com `bunx commitlint --edit <arquivo>`;
   - incluir o trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>` no rodapé, separado do corpo por linha em branco;
   - executar `git add -A`, commit com `git commit -F <arquivo>` (hooks `pre-commit` e `commit-msg` ativos, sem `--no-verify`) e `git push`; se a branch não tiver upstream, usar `origin` (ou o único remote) com `git push -u <remote> <branch>`;
   - não usar `--no-verify`, `--force`, `--force-with-lease`, `--amend`, `--allow-empty` nem reescrever histórico; em falha de hook, corrigir o problema real e tentar novamente;
   - sem mudanças pendentes, pular o commit e só fazer push se a branch estiver à frente do upstream; caso contrário, informar que não há nada a fazer.
3. Integrar o comando à skill `implement-me` (`.agents/skills/implement-me/SKILL.md`): ao final de toda spec, executar `/commit-and-push` (ou o procedimento equivalente, se o comando não estiver disponível), registrar commit/branch/remote/push no relatório final e incluir os guardrails correspondentes.
4. Documentar o fluxo em `.docs/RULES.md`, `.docs/AGENTS.md`, `.docs/DEVELOPMENT.md`, `.docs/QA.md`, `.docs/ARCHITECTURE.md` e `README.md`.

## Alternativas consideradas

- **Script `bun run commit-and-push` com mensagem fixa/gerada por regras:** descartado; a mensagem precisa analisar semanticamente as mudanças (tipo, escopo, resumo e corpo coerentes), o que exige o agente. Um comando do OpenCode mantém o fluxo no ambiente em que as specs são executadas.
- **Usar `git commit -m` com o trailer inline:** descartado; `-F` com arquivo temporário fora do repositório evita problemas de quoting/quebra de linha (especialmente no PowerShell) e permite validar a mensagem com commitlint antes do commit.
- **Usar `--no-verify` para evitar atrito com os hooks:** descartado; os hooks `pre-commit` (lint-staged) e `commit-msg` (commitlint) são a garantia de qualidade e devem rodar também nos commits gerados pelo comando.
- **Push forçado ou automático para qualquer remote em caso de divergência:** descartado; o comando nunca reescreve histórico remoto e para em rejeições non-fast-forward.
- **Identidade de co-autor `opencode <noreply@opencode.ai>`:** descartada porque o GitHub associava esse e-mail a uma conta pessoal desconhecida; adotou-se `OpenCode Agent <opencode-agent@opencode.invalid>`, usando o domínio reservado `.invalid` para evitar associação com contas do GitHub.

## Consequências

- **Positivas:** encerramento padronizado de specs com mensagem consistente (Conventional Commits), co-autoria explícita do OpenCode e push automático seguro; less rework manual de stage/commit; guardrails evitam `--no-verify`, force push e commits em estado inválido (sem remote/branch ou com segredos).
- **Negativas/riscos:** o comando depende do OpenCode V2 para ser invocado como `/commit-and-push` (fora dele, seguir o procedimento do arquivo manualmente); o push exige remote configurado e credenciais de Git válidas; `git add -A` inclui todas as mudanças pendentes (por design), então o agente deve revisar o status antes; commits gerados passam a depender dos hooks locais instalados (`bun install` → `prepare`).
- **Impacto em documentação, código, testes e operação:** apenas um novo comando em `.opencode/commands/`, atualização da skill `implement-me`, documentação e ADR; nenhum código de runtime dos apps foi alterado. Neste clone não há remote configurado (`git remote -v` vazio), então a validação local cobriu a mensagem com trailer via `bunx commitlint` e a revisão do comando; o push real deverá ser validado em ambiente com remote.
