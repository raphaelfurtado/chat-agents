---
name: commit-and-push
description: Analisa as mudanças pendentes do repositório, gera um único commit em Conventional Commits (pt-BR, validado pelo commitlint) com o Claude Code como co-autor, faz git add, commit (com hooks ativos) e push. Use quando o usuário pedir para commitar e fazer push, disser "commit-and-push", ou ao final da execução de uma spec (fluxo do `implement-me`).
---

# Commit and Push

Analise todas as mudanças pendentes neste repositório e crie um único commit seguindo **Conventional Commits**, com o Claude Code como co-autor, e faça push para o remoto. Contexto opcional do usuário (argumentos da skill): use como pista para escopo/resumo se fizer sentido, mas baseie a mensagem nas mudanças reais.

## Regras

- Mensagem no padrão Conventional Commits validado pelo commitlint do repositório (`commitlint.config.mjs`): `tipo(escopo opcional): descrição` em pt-BR, curto e no imperativo. Tipos permitidos: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`.
- Header com no máximo 100 caracteres e sem ponto final.
- Sempre inclua o trailer de co-autoria no rodapé, separado do corpo por uma linha em branco:
  `Co-authored-by: Claude Code <noreply@anthropic.com>`
- Não use `--no-verify`, `--force`, `--force-with-lease`, `--amend`, `git reset` nem qualquer comando que descarte ou reescreva mudanças. Os hooks `pre-commit` e `commit-msg` devem rodar.
- Não crie commit vazio (`--allow-empty`). Não faça stage de segredos ou arquivos sensíveis não ignorados (ex.: `.env` real, `.pem`, credenciais, `.claude/settings.local.json`).
- Não altere arquivos além do que os hooks (lint-staged/oxfmt) fizerem; se os hooks modificarem arquivos, inclua as correções no mesmo commit.
- Se não houver argumentos, siga apenas com base no diff.

## Passos

1. **Inspecione o repositório**
   - Rode `git status --short --branch`, `git diff --stat`, `git diff`, `git diff --cached`, `git log -5 --oneline`, `git remote -v` e `git branch --show-current` (pode agrupar os independentes em paralelo).
   - Aborte com mensagem clara, sem criar commit, se o HEAD estiver destacado (sem branch) ou se não houver remote configurado (o push não poderá ser feito).
   - Inspecione as mudanças não rastreadas (leia os arquivos relevantes) para resumir corretamente e detectar segredos/arquivos indevidos. Se houver arquivo sensível não ignorado, não faça stage: avise o usuário e pare.

2. **Decida a mensagem**
   - Agrupe as mudanças em um único commit coerente e escolha o tipo principal (`feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `build`, `ci`, `perf`, `style`, `revert`).
   - Use um escopo curto se ajudar (ex.: `api`, `app`, `infra`, `docs`, `tooling`).
   - Monte header + corpo opcional (linhas com até 100 colunas; explique o "quê" e o "porquê" quando útil) + trailer:
     ```text
     <tipo>(<escopo>): <descrição>

     <corpo opcional>

     Co-authored-by: Claude Code <noreply@anthropic.com>
     ```
   - Se não houver mudanças pendentes:
     - Se `git status --short --branch` indicar commits locais à frente do upstream (ex.: `[ahead 1]`), pule o commit e vá para o push.
     - Caso contrário, informe que não há nada para commitar/push e encerre.

3. **Valide a mensagem**
   - Salve a mensagem em um arquivo temporário fora do repositório (use o diretório de scratchpad da sessão ou o diretório temporário do sistema; no PowerShell use `[System.IO.File]::WriteAllText(<caminho>, <conteudo>)`, UTF-8 sem BOM; no Bash, um heredoc).
   - Valide com `bunx commitlint --edit <arquivo>`. Se falhar, corrija a mensagem e valide de novo.

4. **Faça o stage e o commit**
   - Rode `git add -A` (respeita `.gitignore`) e confira `git status --short` e `git diff --cached --stat` para garantir que só entraram mudanças esperadas.
   - Crie o commit com `git commit -F <arquivo-de-mensagem>` (evita problemas de quebra de linha/aspas do shell). Remova o arquivo temporário depois.
   - Se o hook `pre-commit` falhar ou modificar arquivos: leia a saída, corrija o problema real (sem `--no-verify`), rode `git add -A` novamente se preciso e repita o commit.
   - Se o hook `commit-msg` rejeitar a mensagem: ajuste-a, valide com `bunx commitlint` e refaça o commit.
   - Confira com `git show --stat --format=fuller HEAD` que o trailer `Co-authored-by: Claude Code <noreply@anthropic.com>` está no commit.

5. **Faça o push**
   - Verifique o upstream com `git rev-parse --abbrev-ref --symbolic-full-name @{u}`.
   - Se existir upstream: `git push`.
   - Se não existir: use `origin` se existir; senão, o único remote configurado. Se houver múltiplos remotes sem `origin`, pare e informe o usuário. Com o remote escolhido: `git push -u <remote> <branch>`.
   - Nunca use force. Se o push for rejeitado (ex.: non-fast-forward), informe o motivo e pare sem reescrever histórico.

6. **Relate o resultado**
   - Imprima de forma concisa: mensagem completa do commit, hash curto, branch, remote, resultado do push e se houve correções automáticas dos hooks.
