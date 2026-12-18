---
name: implement-me
description: Executa uma spec do projeto de ponta a ponta seguindo as regras do repositório. Use sempre que o usuário disser "implement-me", pedir para executar/implementar uma spec pelo nome (ex.: "implemente a spec auth-usuarios"), ou solicitar a implementação completa de uma feature já especificada. Lê .docs/AGENTS.md e os documentos do projeto, aciona feature-concept para fechar lacunas, gera o plano em ./.plans/, implementa com TDD e vertical slices, roda QA, registra ADR e entrega o relatório final.
---

# Implement Me

Orquestre a execução completa de uma spec, respeitando as regras do projeto em `.docs/`. A entrada é o **nome da spec** (ou caminho do arquivo); a saída é a feature implementada, verificada, documentada e com ADR registrado.

## Entrada

- Um nome de spec, ex.: `implement-me auth-usuarios` ou "implemente a spec `auth-usuarios`".
- Aceite caminho direto (`./.specs/auth-usuarios.md`) ou nome com/sem `.md`.
- Localize a spec, nesta ordem: caminho informado → `./.specs/<nome>.md` → busca por correspondência em `./.specs/` e `.docs/`. Se houver ambiguidade entre arquivos, pergunte qual usar. Se não existir, não invente uma implementação: use a skill `feature-concept` com o pedido do usuário para criar a spec e confirme antes de prosseguir.

## 1. Adquira contexto obrigatório

Comece lendo `.docs/AGENTS.md` por inteiro e siga a ordem de leitura/referências que ele indicar. Leia pelo menos:

- `.docs/RULES.md` — processo obrigatório (plano, ADR, relatório final).
- `.docs/ARCHITECTURE.md` — estado atual vs. stack-alvo; não use tecnologia planejada como se estivesse instalada.
- `.docs/BUSINESS.md` — linguagem e conceitos do domínio.
- `.docs/DEVELOPMENT.md` — camadas, vertical slices, TDD, O11y, A11y, responsividade.
- `.docs/QA.md` — comandos e gate de qualidade reais.
- Para qualquer mudança de UI: `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`.

Depois leia a spec, planos/ADRs existentes e o código das áreas afetadas.

**Skills contextuais:** conforme `.docs/AGENTS.md`, carregue as skills relevantes ao trabalho antes de agir. Em especial:

- UI/design: `frontend-design` e `web-design-guidelines` (obrigatórias antes de tocar UI).
- Next.js/React: `next-best-practices`, `vercel-react-best-practices`.
- Componentes shadcn: `shadcn`.
- Banco/Postgres/Supabase: `supabase-postgres-best-practices`.
- Testes/fix test-first: `tdd`.
- Automação/E2E no browser: `playwright`.
- Outras surgidas no caminho: identifique pelo contexto.

Se alguma skill prevista nas regras não estiver disponível no ambiente, avise explicitamente e siga os documentos de `.docs/`.

## 2. Aplique `feature-concept` à spec

Invoque a skill `feature-concept` (via ferramenta de skill ou lendo `.agents/skills/feature-concept/SKILL.md`) em modo de auditoria da spec:

- Verifique se a spec cobre objetivo, escopo/fora de escopo, fluxos e erros, dados/permissões, UI/design, critérios de aceite verificáveis e impacto arquitetural.
- Faça ao usuário **apenas** as perguntas bloqueantes ou de alto impacto que restarem, uma por vez, com recomendação.
- Atualize a spec em `./.specs/<spec-name>.md` com as respostas/premissas.
- Se a spec já estiver completa, não faça perguntas cerimoniais: registre que foi validada e siga.

Não avance para a implementação com requisitos bloqueantes ambíguos; pergunte antes.

## 3. Gere o plano

Conforme `.docs/RULES.md`, salve o plano em `./.plans/<spec-file-name>-plan.md` **antes de escrever código**, usando [references/plan-template.md](references/plan-template.md). O plano deve:

- Referenciar a spec e suas decisões/premissas.
- Listar decisões arquiteturais necessárias (e o ADR correspondente).
- Quebrar a execução em tarefas pequenas em fatias verticais, mapeando cada critério de aceite (CA-xx) para tarefas e testes.
- Indicar arquivos/módulos prováveis, bibliotecas a instalar (ou nenhuma), estratégia de testes e comandos de QA.
- Apontar riscos, dependências e pontos de verificação manual.

Se já existir plano para a spec, revise-o contra a spec atual e atualize-o em vez de sobrescrever sem critério. Com o plano salvo e sem bloqueios em aberto, prossiga autonomamente para a execução; só pare para perguntar se surgir ambiguidade bloqueante ou decisão fora do escopo da spec.

## 4. Implemente

Execute o plano em fatias verticais, atualizando o checklist do plano:

- Siga `.docs/DEVELOPMENT.md`: TDD (teste falhando → implementação mínima → refatoração), camadas + vertical slices, `src/modules/shared`, Clean Code/SOLID/DRY sem abstração prematura, TypeScript estrito.
- Não presuma ferramentas/scripts inexistentes; instale bibliotecas somente quando o plano justificar e registre-as. Se a spec exigir uma tecnologia planejada (ex.: Tailwind/shadcn, Vitest), trate a configuração como parte das tarefas do plano.
- UI segue `DESIGN.md` (tema claro, paleta pastel, A11y, responsividade) e as skills de UI obrigatórias.
- Mantenha as mudanças no escopo da spec; se descobrir necessidade de mudar escopo, registre a decisão/atualização e informe.
- Para cada decisão arquitetural relevante, registre o ADR em `./.adrs/`.

## 5. Rode o QA

Use os comandos reais documentados em `.docs/QA.md` (ex.: `bun run lint`, `bun run check-types`, `bun run build`; e testes quando configurados):

- Rode o gate completo aplicável, incluindo testes unitários/integração/E2E se existirem.
- Corrija falhas causadas pela mudança e rode novamente até passar.
- Se algo não existir/não puder ser executado no ambiente, não finja que passou: registre claramente o que não foi verificado e por quê.
- Se a spec tocar UI ou fluxo de usuário, defina passos manuais de QA e, quando possível, valide no browser.

## 6. Encerre conforme `RULES.md`

Atualize a documentação de `.docs/` se comportamento, comandos, arquitetura ou design mudarem. Depois:

1. Crie o ADR em `./.adrs/NNNN-<spec-name>.md` (numere a partir do maior existente; a pasta `.adrs/` já existe na raiz) usando [references/adr-template.md](references/adr-template.md) e imprima um resumo.
2. **Ao final de toda spec, execute o comando `/commit-and-push`** (fluxo definido em `.opencode/commands/commit-and-push.md`): inspecione `git status` e os diffs, gere a mensagem em Conventional Commits com o trailer `Co-authored-by: OpenCode Agent <opencode-agent@opencode.invalid>`, rode `git add -A`, crie o commit (com os hooks ativos) e faça `git push`. Se o comando não estiver disponível no ambiente, execute o mesmo procedimento manualmente. Se o push estiver bloqueado (ex.: sem remote ou branch sem upstream), registre o bloqueio no relatório sem usar `--no-verify` ou force.
3. Imprima o relatório final com estas seções:
   - **ADRs e decisões arquiteturais** (caminho do ADR + resumo)
   - **Passos manuais de QA**
   - **Arquivos modificados**
   - **Bibliotecas instaladas** (ou "Nenhuma")
   - **Racionais** (decisões, implementação e mudanças)
   - **Commit e push** (mensagem/hash do commit, branch/remote e resultado do push, ou motivo do bloqueio)
   - **Status dos critérios de aceite** e pendências/limitações
   - **Caminhos** da spec e do plano atualizados

## Guardrails

- Não pule a leitura de `.docs/AGENTS.md`, o plano em `./.plans/` nem o ADR em `./.adrs/`.
- Não implemente além da spec sem sinalizar e atualizar escopo/spec.
- Não marque critérios de aceite como concluídos sem evidência (teste, comando ou verificação manual).
- Não encerre a execução de uma spec sem rodar `/commit-and-push` (ou o procedimento equivalente) e reportar o commit/push; não use `--no-verify` nem force push.
- Não exponha segredos nem altere arquivos de ambiente sem necessidade.
