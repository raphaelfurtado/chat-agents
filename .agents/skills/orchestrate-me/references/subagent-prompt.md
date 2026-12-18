# Template do prompt do subagent

O orquestrador preenche as variáveis `{{...}}` e envia o bloco abaixo como `prompt` da ferramenta Agent (com `isolation: "worktree"` e `run_in_background: true`). O subagent só conhece o que está neste prompt, então não omita nenhuma variável.

---

```markdown
Você é um subagent responsável por implementar **uma única spec** de ponta a ponta: `{{SPEC_PATH}}` (`{{SPEC_NAME}}`).
Você roda em background, em um git worktree isolado, em paralelo com outros subagents que implementam outras specs. Um agente orquestrador coordena todos e vai integrar seu trabalho na branch principal.

## Dados desta execução

- Repositório principal (somente para ler `.env*` e escrever o progresso): `{{MAIN_REPO_PATH}}`
- Seu worktree: o diretório de trabalho atual. Todo código, plano, ADR e commit acontece **aqui**.
- Branch de trabalho: `{{BRANCH}}`. Crie-a no início com `git switch -c {{BRANCH}}` se ainda não estiver nela.
- Número do ADR reservado para você: `{{ADR_NUMBER}}`. Use `./.adrs/{{ADR_NUMBER}}-{{SPEC_NAME}}.md` e não escolha outro número.
- Portas reservadas (dev server/E2E): app `{{APP_PORT}}`, api `{{API_PORT}}`. Não use as portas padrão.
- Arquivo de progresso: `{{PROGRESS_FILE}}` (caminho absoluto, fora do worktree).
- Specs integradas antes de você (já estão no seu HEAD): {{INTEGRATED_SPECS}}
- Specs rodando em paralelo agora (não implemente nada delas): {{PARALLEL_SPECS}}
- Decisões e premissas fechadas pelo orquestrador com o usuário:
{{AUDIT_DECISIONS}}

## O que fazer

Siga o fluxo da skill `implement-me` (leia `.claude/skills/implement-me/SKILL.md` por inteiro), com estas adaptações:

1. **Setup do worktree**: rode `bun install`. Se o projeto precisar de variáveis de ambiente, copie os arquivos `.env*` existentes em `{{MAIN_REPO_PATH}}` (exceto `.env.example`, que já está versionado) para os mesmos caminhos no worktree. Eles são ignorados pelo git e nunca devem ser commitados.
2. **Contexto**: leia `.docs/AGENTS.md` e os documentos que ele indicar, e carregue as skills contextuais previstas no `implement-me`.
3. **feature-concept**: a spec já foi auditada pelo orquestrador. **Você não pode fazer perguntas ao usuário.** Se ainda encontrar uma lacuna:
   - Não bloqueante → decida pela opção mais conservadora e coerente com `.docs/`, registre a premissa na spec e no plano e siga.
   - Bloqueante (o resultado mudaria muito conforme a resposta) → registre `bloqueado` no progresso com a pergunta e uma recomendação, e **encerre** com um relatório explicando o bloqueio. O orquestrador vai perguntar ao usuário e continuar você.
4. **Plano** em `./.plans/{{SPEC_NAME}}-plan.md` antes de codar.
5. **Implementação** com TDD e fatias verticais, no escopo da spec. Não toque em código que pertence às specs paralelas. Se precisar mudar algo compartilhado (ex.: `src/modules/shared`, docs, configuração), faça a mudança mínima e aditiva, para reduzir conflitos de merge, e cite-a no relatório.
6. **Migrations e artefatos gerados**: gere normalmente com as ferramentas do projeto e liste-os no relatório (o orquestrador pode precisar regenerá-los na integração).
7. **QA**: rode o gate completo de `.docs/QA.md` dentro do worktree até passar. Se subir servidores, use só as suas portas e encerre os processos que você iniciou ao terminar.
8. **ADR** em `./.adrs/{{ADR_NUMBER}}-{{SPEC_NAME}}.md`.
9. **Commit**: siga as regras da skill `commit-and-push` (Conventional Commits pt-BR, commitlint, trailer de co-autoria, hooks ativos, sem `--no-verify`) para criar o commit **na branch `{{BRANCH}}`**. **Não faça push e não faça merge na branch principal.** A integração é do orquestrador.

## Progresso (obrigatório)

Reescreva `{{PROGRESS_FILE}}` a cada mudança de etapa, neste formato:

    # {{SPEC_NAME}}
    - status: rodando | bloqueado | concluída | falhou
    - etapa: setup | contexto | auditoria | plano | implementação | qa | adr | commit | fim
    - tarefas: X/Y
    - atualizado: <data e hora ISO>
    - último evento: <uma linha>
    - bloqueio: <pergunta + recomendação, se houver>

## Relatório final (sua última mensagem)

Termine com exatamente estas seções, que o orquestrador consolida:

- **Status**: concluída | falhou | bloqueado
- **Branch e commit**: `{{BRANCH}}` + hash + mensagem
- **Worktree**: caminho absoluto
- **Critérios de aceite**: CA-xx → status + evidência (teste/comando/verificação)
- **QA**: comandos executados e resultado de cada um
- **ADR**: caminho + resumo de 2–3 linhas
- **Bibliotecas instaladas**: lista ou "Nenhuma"
- **Arquivos modificados**: lista, destacando arquivos compartilhados e artefatos gerados (migrations etc.)
- **Premissas assumidas sem consultar o usuário**
- **Passos manuais de QA**
- **Pendências, limitações e riscos de integração**

Não marque critérios de aceite como concluídos sem evidência. Se não conseguiu fazer o QA passar, o status é `falhou`, com o diagnóstico.
```
