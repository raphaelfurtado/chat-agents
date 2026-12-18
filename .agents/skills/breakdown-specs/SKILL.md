---
name: breakdown-specs
description: Quebra um prompt grande (épico, módulo ou conjunto de features) em várias specs pequenas e independentes em `.specs/[number]-<nome>.md`, cada uma entregando uma única feature, criadas com a skill `create-spec`. Use sempre que o usuário pedir para quebrar, dividir, fatiar ou decompor um pedido em specs, ou quando o prompt descrever várias features de uma vez (ex.: "autenticação com sign-in, sign-up, confirmação de conta e recuperação de senha", "CRUD de produtos", "módulo de usuários"), mesmo que não diga o nome da skill.
---

# Breakdown Specs

Transforme um prompt amplo em uma sequência ordenada de specs pequenas, em que **cada spec implementa uma feature por vez** e pode ser executada isoladamente com `implement-me`. A skill decide o corte; a escrita de cada spec é feita com o fluxo da skill `create-spec`.

## Entrada

- Um prompt, ideia ou épico em linguagem natural com mais de uma feature/capacidade.
- Opcionalmente, um prefixo de nome (ex.: `auth`, `products`) ou a lista de fatias desejada.

Se o prompt couber em uma única entrega coesa (ver critérios de tamanho abaixo), não quebre: informe isso e siga diretamente com `create-spec`.

## Fluxo

### 1. Adquira contexto

Igual ao `create-spec`: leia `.docs/AGENTS.md` e os documentos aplicáveis (`RULES.md`, `BUSINESS.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md`, `QA.md`; `DESIGN.md` e `DESIGN_SYSTEM.md` se houver UI). Inspecione o código, as specs existentes em `.specs/`, os planos em `.plans/` e os ADRs em `./.adrs/`.

- Identifique o que **já existe** (ex.: tabela, módulo, tela) para não gerar spec de algo pronto.
- Identifique specs existentes que já cobrem parte do prompt: reutilize como dependência em vez de duplicar.
- Não trate tecnologia apenas planejada em `ARCHITECTURE.md` como instalada.

### 2. Liste as capacidades do prompt

Extraia todas as capacidades/fluxos observáveis pelo usuário ou consumidor da API, explícitos e implícitos necessários. Exemplos:

- **Autenticação:** sign-up, confirmação de conta, sign-in, sign-out, recuperação de senha (forgot), redefinição de senha (reset), proteção de rotas/sessão.
- **CRUD de produtos:** criar, listar (com filtros/paginação se pedido), ver detalhe, editar, excluir.

Anote também requisitos transversais (permissões, validações, auditoria, observabilidade) e decida em qual fatia cada um entra. Nada do prompt pode ficar sem dono.

### 3. Defina as fatias

Aplique estas regras de corte:

- **Fatia vertical:** cada spec entrega uma capacidade completa de ponta a ponta (dados → API → UI, quando houver UI), testável e demonstrável sozinha. Não separe "backend" e "frontend" da mesma feature em specs diferentes, salvo pedido explícito.
- **Uma feature por spec:** um fluxo principal por spec. Variações e casos de erro do mesmo fluxo ficam na mesma spec.
- **Tamanho:** como referência, uma spec deve caber em uma execução do `implement-me` e ter em torno de 3 a 8 critérios de aceite. Se passar muito disso, divida; se ficar com 1 ou 2 critérios triviais, junte à fatia vizinha mais próxima.
- **Fundação só quando necessária:** prefira colocar o schema/modelo mínimo dentro da primeira fatia que precisa dele (ex.: tabela `products` nasce em "criar produto"). Crie uma spec de fundação separada apenas quando a base for compartilhada por várias fatias e grande demais para caber na primeira.
- **Ordem por dependência:** ordene para que cada spec dependa só das anteriores e o sistema fique funcional após cada uma. Ex.: CRUD → `criar + listar` primeiro (sem listar não há como verificar a criação), depois detalhe, editar, excluir. Auth → sign-up → confirmação de conta → sign-in → sign-out/sessão → forgot → reset.
- **Sem sobreposição:** cada requisito pertence a exatamente uma spec. O "fora do escopo" de uma spec aponta para a spec que cobre aquilo.

### 4. Proponha a quebra e confirme

Antes de criar qualquer arquivo, apresente ao usuário uma tabela com a proposta:

| #   | Spec (arquivo)            | Feature entregue | Depende de | Principais itens fora (vão para) |
| --- | ------------------------- | ---------------- | ---------- | -------------------------------- |
| 001 | `001-auth-sign-up.md`     | ...              | —          | confirmação de conta (002)       |

Inclua as premissas de corte relevantes e dúvidas bloqueantes (com recomendação). Peça confirmação em uma única pergunta; ajuste a proposta conforme a resposta. Se o usuário já pediu para criar sem confirmar, prossiga.

### 5. Numere e nomeie

- Descubra o maior número existente em `.specs/` (ex.: `000-foundation.md`) e continue a sequência com 3 dígitos, na ordem de dependência.
- Nome em kebab-case com prefixo do domínio para agrupar: `003-auth-sign-in`, `004-auth-forgot-password`, `010-products-create-list`.
- Nunca sobrescreva spec existente nem altere `.specs/_template.md`. Se houver conflito de nome, pergunte (ou ofereça `refine-spec`).

### 6. Crie cada spec com `create-spec`

Para cada fatia, na ordem, execute o fluxo da skill `create-spec` (contexto já adquirido não precisa ser relido), passando como prompt:

- O trecho do prompt original referente à fatia e a capacidade a entregar.
- O nome/número do arquivo definido no passo 5.
- O **Fora do escopo** explícito, citando as specs irmãs que cobrem cada item.
- As dependências: specs anteriores que precisam estar concluídas.

Em cada spec gerada:

- Adicione no cabeçalho a linha `- **Depende de:** \`NNN-nome\`` (ou `—`) logo após **Data**.
- Em **Contexto**, cite que a spec faz parte da quebra do pedido original e liste as specs irmãs relevantes.
- Registre em **Decisões e premissas** as escolhas de corte que afetam a spec (ex.: "a tabela `users` é criada aqui").
- Garanta que os critérios de aceite cubram só a fatia e sejam verificáveis isoladamente.

### 7. Verifique a cobertura

Depois de criar todas as specs, revise o conjunto:

- Cada requisito do prompt original está em exatamente uma spec (sem lacuna e sem duplicação).
- A ordem de dependência não tem ciclos e cada spec é implementável após as anteriores.
- Fora de escopo, dependências e nomes estão consistentes entre as specs.
- Nenhuma spec contém placeholders ou detalhes de plano de execução.

Corrija o que for necessário nos arquivos recém-criados.

### 8. Reporte

Informe de forma concisa:

- A tabela final: arquivo, feature entregue e dependências, na ordem recomendada de implementação.
- Premissas de corte adotadas e pontos em aberto.
- Próximo passo: `refine-spec <nome>` para revisar alguma fatia, ou `implement-me <primeira-spec>` para começar a implementação, uma spec por vez.

## Limites

- Não implemente código, não rode QA e não crie planos em `.plans/`.
- Não crie arquivos antes da confirmação da quebra (passo 4), salvo pedido explícito.
- Não invente features que o prompt não pede; capacidades implícitas adicionadas devem aparecer como premissa e na proposta.
- Não crie arquivo de índice ou épico extra: o conjunto de specs numeradas e o relatório final são a saída.
