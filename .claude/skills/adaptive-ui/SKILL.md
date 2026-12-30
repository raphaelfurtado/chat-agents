---
name: adaptive-ui
description: Gera interfaces sob medida sem visual genérico de IA. Exige a escolha do grupo de produto (Marketing, Dashboard ou Chat) antes de codar e carrega apenas as regras daquele perfil.
---

# Adaptive UI Router

## Passo 1: Checagem de projeto existente
Antes de perguntar qualquer coisa, verifique se já existe um arquivo `DESIGN.md` na raiz do projeto.
- **Se existir:** leia o `DESIGN.md`, carregue `references/anti-slop-base.md` e o arquivo do grupo indicado nele, e siga direto para a implementação sem repetir perguntas.
- **Se não existir:** siga para o Passo 2.

## Passo 2: Bloqueio obrigatório de escolha
Se o usuário ainda não definiu o grupo nesta sessão, **pare e pergunte** exatamente neste formato antes de gerar código:

> Qual grupo de interface você quer aplicar neste projeto?
> 1. **Marketing / Landing** (narrativa, hero, ritmo visual e conversão)
> 2. **Dashboard / SaaS** (densidade de dados, KPIs, tabelas e operação rápida)
> 3. **Chat / Copiloto** (leitura contínua, histórico, input e estados de streaming)
> *(Opcional: informe também um subtipo, como "editorial", "operacional" ou "minimalista", ou descreva outro contexto.)*

## Passo 3: Carregamento isolado
Após a resposta do usuário:
1. Leia `references/anti-slop-base.md`.
2. Leia **exclusivamente** o arquivo correspondente ao grupo escolhido (`references/grupo-marketing.md`, `references/grupo-dashboard.md` ou `references/grupo-chat.md`).
3. Não misture regras de outros grupos.
4. Crie um `DESIGN.md` enxuto (máx. 40 linhas) na raiz do projeto travando: grupo, paleta (hex), par tipográfico, raio de borda e densidade.

## Passo 4: Autoauditoria antes de entregar
Antes de finalizar o código, revise mentalmente:
- Há algum item da lista proibida de `anti-slop-base.md`? Se sim, remova.
- Os estados de `loading`, `empty` e `error` foram tratados com o mesmo cuidado do estado principal?
- A hierarquia visual deixa claro o que olhar primeiro em até 3 segundos?
