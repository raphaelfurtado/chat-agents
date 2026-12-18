---
name: create-spec
description: Cria uma spec refinada e pronta para implementação na pasta `.specs/[number]-<nome>.md` a partir de um prompt, ideia ou pedido em linguagem natural. Use sempre que o usuário pedir para criar, gerar, escrever ou montar uma spec a partir de um prompt ou ideia, mesmo que não diga "spec" explicitamente (ex.: "documenta essa feature", "transforma isso em spec", "cria a spec de X"). Usa o template canônico `.specs/_template.md` e o contexto real do repositório.
---

# Create Spec

Transforme um prompt em uma spec clara, delimitada e verificável em `.specs/<spec-name>.md`, usando o template canônico `.specs/_template.md`. O objetivo é produzir uma spec pronta para implementação, sem criar plano de execução nem código.

## Entrada

- Um prompt, ideia ou pedido em linguagem natural.
- Opcionalmente, um nome/caminho de arquivo desejado.

## Fluxo

### 1. Adquira contexto antes de escrever

Leia `.docs/AGENTS.md` e os documentos aplicáveis ao domínio:

- `.docs/RULES.md`, `.docs/BUSINESS.md`, `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md`, `.docs/QA.md`.
- Para qualquer UI: `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`.

Inspecione também o código relevante, specs existentes em `.specs/`, planos em `.plans/` e ADRs em `./.adrs/` relacionados. Diferencie o que já existe no repositório do que está apenas planejado em `.docs/ARCHITECTURE.md` — não trate tecnologias planejadas como instaladas.

### 2. Extraia a intenção do prompt

Identifique, no mínimo:

- Problema/oportunidade e valor de negócio.
- Escopo obrigatório e, principalmente, fora de escopo.
- Entregáveis e restrições ("o que fazer" / "o que não fazer").
- Critérios de aceite observáveis e como verificá-los.
- Dados, permissões, integrações, riscos e decisões técnicas relevantes.

Se houver alguma ambiguidade bloqueante (duas interpretações com impactos opostos de escopo, produto ou arquitetura), faça apenas as perguntas mínimas necessárias antes de salvar. Para lacunas menores, adote uma premissa razoável coerente com `.docs` e registre-a em **Decisões e premissas** com motivo e impacto. Nunca deixe uma lacuna invisível.

### 3. Defina o arquivo

- Nome em kebab-case derivado do tema (ex.: `auth-usuarios`), salvo se o usuário indicar outro.
- Destino: `.specs/[number]-<spec-name>.md` (crie a pasta `.specs/` se não existir).
- Se o arquivo já existir, não sobrescreva silenciosamente: pergunte se deve atualizar usando `refine-spec` ou escolher outro nome.
- Nunca altere `.specs/_template.md` nem specs existentes de outro assunto.

### 4. Preencha o template canônico

Use `.specs/_template.md` como estrutura base e remova instruções/placeholders (`...`, `TODO`, `<...>`), mantendo apenas seções úteis ao caso. Regras de escrita:

- Escreva em **pt-BR**, com frases objetivas e vocabulário do domínio do projeto.
- **Contexto:** situação atual real, citando arquivos/módulos quando relevante.
- **Necessidade de negócio:** problema, impactado e valor observável.
- **Escopo:** liste explicitamente o que está dentro e fora.
- **O que fazer:** entregáveis verificáveis; não detalhe tarefas de implementação nem crie o plano.
- **O que não fazer:** restrições e guardrails contra over-engineering/regressões.
- **Critérios de aceite:** tabela com IDs (`CA-01`, `CA-02`...), critérios testáveis (Dado/Quando/Então ou comportamento verificável) e como verificar (comando, teste ou validação manual).
- **Decisões e premissas:** cada decisão com motivo e impacto se mudar.
- **Pontos em aberto:** apenas dúvidas reais; idealmente nenhuma bloqueante.
- **Resultado esperado:** estado final observável quando a spec for concluída.

### 5. Autorrefine antes de salvar

Revise a spec com olhar crítico (o mesmo checklist da skill `refine-spec`):

- Escopo delimitado e sem contradições internas.
- Nenhum termo vago ("rápido", "simples", "melhorar") sem definição verificável.
- Critérios de aceite cobrindo todo o "dentro do escopo" e sendo verificáveis.
- Aderente ao estado real do repositório e às regras de `.docs/`.
- Sem duplicação, placeholders ou detalhes de plano de execução.

### 6. Salve e reporte

Salve a spec e informe de forma concisa:

- Caminho criado.
- Resumo do escopo e dos principais critérios de aceite.
- Premissas adotadas e pontos em aberto.
- Próximo passo sugerido: `refine-spec` para uma revisão independente ou `implement-me <spec-name>` para planejar e implementar.

## Limites

- Não implemente código, não rode QA e não crie plano em `.plans/`.
- Não invente requisitos que contradigam o prompt ou `.docs`; premissas devem ser explícitas.
- Se o usuário quiser apenas discutir a ideia sem gerar arquivo, pergunte antes de salvar.
