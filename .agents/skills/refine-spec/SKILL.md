---
name: refine-spec
description: Refina uma spec existente em `.specs/` (ou caminho informado), tornando-a mais clara, coerente com o repositório, delimitada e com critérios de aceite verificáveis, atualizando o próprio arquivo. Use sempre que o usuário pedir para refinar, melhorar, revisar, ajustar, completar, criticar ou "passar um pente fino" em uma spec, mesmo que não diga o nome da skill ou informe apenas o nome do arquivo.
---

# Refine Spec

Refine uma spec existente sem perder a intenção original: torne-a precisa, consistente com o estado real do repositório e pronta para planejar/implementar. A saída é o próprio arquivo atualizado e um relatório conciso das mudanças.

## Entrada e localização

- Receba um caminho de arquivo ou nome de spec (ex.: `foundation` ou `.specs/foundation.md`).
- Localize nesta ordem: caminho informado → `.specs/<nome>.md` → `.specs/<nome>` → busca por correspondência única em `.specs/`.
- Se houver ambiguidade, pergunte qual usar. Se não existir, não invente: ofereça criar com a skill `create-spec`.
- Nunca trate `.specs/_template.md` como spec a refinar; ele é o template canônico.
- Se o usuário colar uma spec sem arquivo, pergunte o nome desejado e salve em `.specs/`.

## Fluxo

### 1. Leia a spec e o contexto

- Leia a spec inteira e identifique seu objetivo original antes de mudar qualquer coisa.
- Leia `.docs/AGENTS.md` e os documentos aplicáveis ao domínio (`RULES.md`, `BUSINESS.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md`, `QA.md` e, se houver UI, `DESIGN.md` e `DESIGN_SYSTEM.md`).
- Verifique o código relevante, outras specs em `.specs/`, planos em `.plans/` e ADRs em `./.adrs/` relacionados.
- Compare a spec com o estado real do repositório: não valide suposições sobre ferramentas/bibliotecas planejadas como se já existissem (ver `.docs/ARCHITECTURE.md`).

### 2. Diagnostique os problemas

Avalie a spec contra o template `.specs/_template.md` e o checklist:

- **Objetivo e negócio:** o problema, o impactado e o valor estão claros? O custo de não fazer está explícito quando relevante?
- **Escopo:** dentro e fora do escopo estão delimitados? Há itens vagos, genéricos ou que na verdade são tarefas de implementação?
- **Completude:** "o que fazer", "o que não fazer" e "resultado esperado" cobrem o necessário para implementar sem adivinhação?
- **Critérios de aceite:** são observáveis e verificáveis? Têm ID e forma de verificação (comando, teste ou validação manual)? Converta "funcionar bem", "ser rápido" etc. em condições concretas ou premissas mensuráveis.
- **Coerência:** há contradições internas, requisitos que conflitam com `.docs`/código atual, termos com significados diferentes ou tecnologia planejada tratada como instalada?
- **Decisões e premissas:** decisões relevantes têm motivo e impacto? Lacunas estão assumidas explicitamente em vez de invisíveis?
- **Pontos em aberto:** existem dúvidas reais listadas? Alguma é bloqueante?
- **Clareza e forma:** há repetição, inconsistência de idioma/nomenclatura, placeholders (`TODO`, `...`, `<...>`) ou seções vazias? O texto é objetivo para humanos e agentes?
- **Granularidade:** a spec representa uma entrega coesa ou deveria ser dividida? Sinalize sem dividir sem confirmação.
- **Alinhamento ao template:** a estrutura atual permite encontrar cada informação rapidamente? Preserve seções extras que agreguem valor, mas remova ruído.

### 3. Refine o arquivo

Atualize a spec **no mesmo arquivo**, preservando nome, título, intenção original, requisitos e decisões úteis. Reorganize conforme `.specs/_template.md` quando necessário, mantendo conteúdo relevante que já existia.

- Resolva o que for possível consultando o repositório e `.docs/`.
- Se uma ambiguidade de produto/escopo mudar a solução e não puder ser resolvida pelo contexto, faça ao usuário apenas a pergunta bloqueante (com recomendação). O restante pode virar premissa explícita em **Decisões e premissas**.
- Substitua termos vagos por comportamentos concretos e critérios verificáveis.
- Remova placeholders, duplicações e contradições.
- Não altere o escopo silenciosamente: se for necessário expandir, reduzir ou mudar uma decisão relevante, sinalize no relatório (e pergunte quando impactar produto/arquitetura).
- Mantenha a spec em **pt-BR**, no estilo do projeto.

### 4. Revise e reporte

Relena o diff/arquivo final para confirmar que não restaram placeholders nem contradições e que todos os critérios de aceite são verificáveis. Depois informe de forma concisa:

- Caminho da spec atualizada.
- Principais melhorias (clareza, escopo, critérios, coerência).
- Decisões/premissas adicionadas e eventuais pontos em aberto.
- Se houve mudança de escopo ou decisão relevante que precisa de confirmação.

## Limites

- Não implemente código, não rode QA e não crie plano em `.plans/`.
- Não reescreva a spec a partir do zero ignorando o conteúdo original.
- Não remova requisitos, decisões ou restrições sem explicação.
- Não altere `.specs/_template.md` como parte do refinamento de uma spec.
