# Regras

Regras de processo obrigatórias para qualquer desenvolvimento neste repositório.

## 1. Antes de desenvolver: plano

1. Monte um plano e salve em `./.plans/<spec-file-name>-plan.md` (crie a pasta `.plans/` se não existir).
2. Para construir o plano, utilize a skill `feature-concept` para fazer todas as perguntas necessárias e obter entendimento completo da tarefa. Se a skill não estiver disponível no ambiente, avise e faça as perguntas de esclarecimento manualmente, registrando premissas no plano.
3. Só inicie a implementação após o plano estar definido.

## 2. Durante o desenvolvimento

- Siga [DEVELOPMENT.md](./DEVELOPMENT.md), [AGENTS.md](./AGENTS.md), [DESIGN.md](./DESIGN.md)/[DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) (para UI) e [QA.md](./QA.md).
- Mantenha a documentação de `.docs/` coerente com o que foi implementado.

## 3. Ao final de cada interação

1. **Registrar decisões arquiteturais**
   - Crie um ADR em `./.adrs/*.md` (a pasta `.adrs/` já existe na raiz). Sugestão de nome: `NNNN-titulo-em-kebab-case.md`.
   - Estrutura mínima do ADR: título, data, status, contexto, decisão e consequências.
   - Imprima um resumo das decisões arquiteturais tomadas.
2. **Lista de passos manuais de QA** da tarefa.
3. **Lista de arquivos modificados**.
4. **Lista de bibliotecas instaladas** (ou informar que nenhuma foi instalada).
5. **Racionais** das decisões, implementações e mudanças feitas.
6. **Commit e push (ao final de cada spec)**
   - Ao concluir a execução de uma spec, rode o comando `/commit-and-push` do OpenCode (fluxo em `.opencode/commands/commit-and-push.md`): analise `git status`/diffs, gere uma mensagem em **Conventional Commits** (validada pelo commitlint), faça `git add`, commit e push.
   - Inclua o trailer de co-autoria `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`.
   - Não use `--no-verify`, force push nem commit vazio. Sem remote configurado ou fora de uma branch, pare e reporte o bloqueio sem commitar.
