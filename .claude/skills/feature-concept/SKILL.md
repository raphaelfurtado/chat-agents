---
name: feature-concept
description: Entrevista profunda de descoberta para transformar uma ideia, pedido ou spec vaga em uma especificação precisa antes de planejar ou codar. Use sempre que o usuário pedir para conceituar uma feature, levantar requisitos, "me faça perguntas", "grill me", refinar uma spec, definir escopo, ou quando a skill implement-me precisar auditar/preencher lacunas de uma spec. Também dispara para pedidos ambíguos ou complexos que exijam entendimento completo antes da implementação.
---

# Feature Concept

Transforme uma ideia ou spec em um entendimento compartilhado e verificável antes de escrever qualquer plano ou código. O objetivo não é preencher um formulário: é reduzir o risco de construir a coisa errada, expondo suposições, decisões e casos de borda enquanto ainda são baratos de mudar.

## Entradas

- Uma ideia, pedido em linguagem natural ou rascunho de feature.
- Opcionalmente, o nome/caminho de uma spec existente (ex.: `auth-usuarios` ou `./.specs/auth-usuarios.md`).
- Opcionalmente, o modo **auditoria** (quando invocada por `implement-me`): a spec já existe e o foco é encontrar e fechar lacunas bloqueantes.

## 1. Baseie-se no repositório antes de perguntar

Antes da primeira pergunta, leia o contexto disponível para não desperdiçar o tempo do usuário com o que já está respondido:

- `.docs/AGENTS.md` e os documentos aplicáveis: `RULES.md`, `BUSINESS.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md`, `QA.md` e, se houver UI, `DESIGN.md` e `DESIGN_SYSTEM.md`.
- A spec existente, se houver (procure em `./.specs/`), além de planos em `./.plans/` e ADRs em `./.adrs/` relacionados.
- O código relevante ao domínio tocado.

Diferencie o que está instalado do que está apenas planejado (ver `ARCHITECTURE.md`). Se a resposta estiver no repositório, decida ou proponha em vez de perguntar.

## 2. Conduza a entrevista

Regras da conversa:

1. **Uma pergunta por vez.** Faça a pergunta mais importante para desbloquear a próxima, aguarde a resposta e só então siga. (Agrupe apenas se o usuário pedir ou se forem confirmações não bloqueantes no resumo final.)
2. **Dê contexto e recomendação.** Em cada pergunta, explique por que ela importa, apresente opções com trade-offs quando existirem e recomende uma resposta.
3. **Cave fundo, não largo.** Questione termos vagos pedindo exemplos concretos ("rápido" para quem? "simples" em quê?). Pergunte "por quê" até chegar ao problema real, não à solução pedida. Inverta suposições: o que acontece se isso falhar, se o dado não existir, se o usuário não tiver permissão, se houver concorrência?
4. **Não terceirize decisões técnicas.** Decida com o usuário o que é produto/negócio; proponha você mesmo as escolhas de implementação coerentes com `.docs` e confirme só o que tiver impacto real de produto, prazo ou risco.
5. **Registre premissas.** Se o usuário não souber ou delegar, registre a premissa adotada, o impacto e o que revisitar depois. Nunca deixe uma lacuna invisível.
6. **Adapte a profundidade ao risco.** Tarefas pequenas não precisam de inquérito exaustivo; features com dados, autenticação, integrações ou múltiplas telas exigem mais rigor.
7. **No modo auditoria/spec pronta:** verifique a spec contra o checklist abaixo e pergunte apenas lacunas bloqueantes ou de alto impacto. Se não houver nenhuma, declare que a spec está pronta e vá direto ao resumo, sem perguntas cerimoniais.

Use o checklist em [references/question-guide.md](references/question-guide.md) para não deixar buracos importantes. Cubra no mínimo:

- Problema, usuário e valor esperado.
- Escopo e, principalmente, **fora de escopo**.
- Fluxos principais, alternativos e casos de borda/erro.
- Dados, contratos, permissões/segurança e integrações.
- UX/UI e restrições de design (tema claro, paleta pastel, A11y, responsividade) quando aplicável.
- Critérios de aceite testáveis e como serão verificados.
- Impacto arquitetural, observabilidade e operação.

## 3. Feche o entendimento

Quando não houver mais lacunas relevantes, consolide e apresente um resumo conciso para confirmação:

- Objetivo e valor
- Escopo / fora de escopo
- Regras de negócio e requisitos funcionais
- Casos de borda e tratamento de erros
- Critérios de aceite verificáveis
- Decisões técnicas e premissas
- Pontos em aberto (idealmente nenhum bloqueante)

Pergunte se o resumo está correto ou se algo precisa ajustar. Só depois de confirmado, salve a spec.

## 4. Salve a spec

- Caminho padrão: `./.specs/<spec-name>.md`, com `spec-name` em kebab-case (crie a pasta `.specs/` se não existir). Se o usuário indicou outro caminho, use-o.
- Use o template canônico em `.specs/_template.md`.
- Se a spec já existir, atualize-a preservando histórico útil e registrando as decisões tomadas; evite sobrescrever decisões anteriores sem sinalizar.
- Informe o caminho salvo e sugira executar `implement-me` com o nome da spec para gerar o plano e implementar.

## Limites

- Esta skill não implementa código. Ela produz entendimento e a spec.
- Não crie o plano de execução detalhado aqui: isso é responsabilidade da `implement-me` (e das regras em `.docs/RULES.md`).
- Se o usuário quiser apenas conversar sobre a ideia sem gerar arquivo, pergunte antes de salvar; ainda assim entregue o resumo estruturado.
