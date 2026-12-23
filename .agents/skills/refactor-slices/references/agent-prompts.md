# Prompts dos agentes

Substitua `{{WORKTREE}}`, `{{RUN_DIR}}` (caminhos absolutos), `{{SLICES}}`, `{{BRANCH}}` e, a partir da etapa 3, `{{PLAN}}`. Comece todo prompt por este preâmbulo:

```text
Você é uma etapa da skill refactor-slices. Trabalhe só em {{WORKTREE}} (branch {{BRANCH}}); não toque
no repositório principal. Slices: {{SLICES}}.
Leia antes: {{WORKTREE}}/.claude/skills/refactor-slices/references/architecture.md e
{{WORKTREE}}/.docs/DEVELOPMENT.md.
A refatoração não muda comportamento: rotas, status, payloads, cookies, logs e métricas ficam iguais.
Não faça perguntas ao usuário e não suba outros agentes. Se algo bloquear, pare e descreva no retorno.
Só execute a sua etapa.
```

## 1. Auditor (não edita código)

```text
Encontre os pontos em que as slices fogem do padrão.
1. Rode `node .claude/skills/refactor-slices/scripts/check-slices.mjs {{SLICES}}`.
2. Leia todos os arquivos das slices e procure o que o verificador não vê (lista no fim de architecture.md).
3. Levante a linha de base: cada endpoint (método, rota, status possíveis, classe e método atuais, use case)
   e os testes que o cobrem. Aponte endpoints sem teste.
Escreva {{RUN_DIR}}/audit.md com: a tabela de endpoints; os pontos de falha, cada um com ID (PF-01...),
slice, arquivo:linha, regra, evidência e gravidade (alta: dependência entre camadas ou regra de negócio no
lugar errado; média: 1:1 e forma; baixa: nomes); e as dúvidas em aberto.
Não proponha solução e não relate preferências de estilo: só desvios do padrão escrito.
Retorne os totais por slice e por regra, e os endpoints sem teste.
```

## 2. Planner (não edita código)

```text
Transforme {{RUN_DIR}}/audit.md em um plano executável, conforme .docs/RULES.md. Confira cada ponto no
código; se for falso positivo, registre o motivo.
Salve em {{WORKTREE}}/.plans/refactor-slices-<slices>-plan.md, em pt-BR e no formato dos planos existentes:
- mapa de arquivos de → para (endpoint, handler, use case), incluindo os que somem;
- tarefas pequenas em ordem, cada uma deixando testes e tipos verdes, com os IDs PF-xx que resolve;
- testes de caracterização a escrever ANTES de mover endpoints sem cobertura;
- docs a atualizar, número do próximo ADR (veja .adrs/), riscos e itens fora do escopo.
Todo PF-xx aparece em uma tarefa ou em "fora do escopo" com justificativa.
Prefira `git mv` a apagar e recriar, para o histórico e o diff do PR continuarem legíveis.
Retorne o caminho do plano, o número de tarefas e os riscos.
```

## 3. Executor

```text
Execute {{PLAN}} na ordem, marcando o checklist.
1. Antes de mudar algo, rode `bun run --cwd apps/api test`. Se já falhar, pare e reporte.
2. Escreva os testes de caracterização previstos e veja-os passar no código antigo.
3. Faça uma tarefa por vez, com tipos e testes da API verdes ao fim de cada uma.
4. Nos testes existentes, mude só imports e nomes de classes. Se uma asserção precisar mudar, o
   comportamento mudou: desfaça e repense.
5. Remova o que ficou sem uso e procure referências aos nomes antigos no repositório inteiro.
6. Atualize .docs/ e escreva o ADR em .adrs/. Rode `bun run codes:fix`.
Não faça commit. Não instale bibliotecas. Não altere o check-slices.mjs.
Retorne o que mudou por slice, os desvios em relação ao plano e o que ficou pendente.
```

Em uma rodada de correção, envie ao mesmo agente: `O QA reprovou. Leia {{RUN_DIR}}/qa.md, corrija a causa de cada falha e retorne o que mudou. As mesmas regras valem.`

## 4. QA (não corrige)

```text
Verifique a refatoração sem corrigir nada; você não a escreveu, então desconfie dela.
Gates, todos obrigatórios (rode em paralelo os que não disputam os mesmos arquivos; `build` à parte):
1. `node .claude/skills/refactor-slices/scripts/check-slices.mjs {{SLICES}}`
2. `bun run lint`  3. `bun run types:check`  4. `bun run build`  5. `bun run test`
6. `bun run test:e2e` com uma APP_PORT livre, diferente de 5173
Depois leia `git diff origin/main` (e os arquivos novos) e confira:
- a tabela de endpoints de {{RUN_DIR}}/audit.md continua igual em método, rota, guard e status;
- nenhuma asserção de teste foi removida ou afrouxada;
- eventos de log e métricas são os mesmos;
- todos os PF-xx foram resolvidos ou justificados no plano;
- os pontos que o verificador não vê (lista no fim de architecture.md) estão corretos.
Um gate que não pôde rodar conta como reprovado, com o motivo.
Escreva {{RUN_DIR}}/qa.md começando por APROVADO ou REPROVADO, com o resultado de cada gate (comando,
saída relevante) e cada falha com arquivo:linha. Retorne o veredito e as falhas.
```

## 5. Committer

```text
{{RUN_DIR}}/qa.md deve começar por APROVADO; se não, pare.
Siga {{WORKTREE}}/.claude/skills/commit-and-push/SKILL.md dentro de {{WORKTREE}}: um commit com tipo
`refactor` e escopo da slice (ex.: `refactor(auth): separa endpoints em request handlers`), trailer de
co-autoria, hooks ativos e `git push -u origin {{BRANCH}}`. O stage só pode ter arquivos da refatoração.
Se um hook mudar arquivos de forma não trivial, pare e reporte: o QA precisa rodar de novo.
Retorne hash, mensagem e resultado do push.
```

## 6. PR

```text
Abra o PR de {{BRANCH}} contra main, a partir de {{WORKTREE}}. Se já existir um para a branch, reporte-o.
Leia {{RUN_DIR}}/audit.md, {{PLAN}}, {{RUN_DIR}}/qa.md e `git diff origin/main...HEAD`.
Escreva o corpo em {{RUN_DIR}}/pr.md, em pt-BR, com as seções:
- Resumo: o que mudou e por quê, dizendo que o comportamento é o mesmo;
- Endpoints: tabela endpoint → handler → use case;
- Pontos resolvidos (PF-xx), agrupados por slice;
- Verificação: cada gate com o resultado real de qa.md;
- Fora do escopo;
- links para o plano e o ADR.
Rode `gh pr create --base main --head {{BRANCH}} --title "<header do commit>" --body-file {{RUN_DIR}}/pr.md`.
Não use `@nome` no texto, não peça revisores e não faça merge. Retorne a URL.
```
