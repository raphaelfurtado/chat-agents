# ADR 0012 — Slices hexagonais com um request handler e um use case por endpoint

- **Data:** 2026-12-22
- **Status:** aceito
- **Plano relacionado:** `./.plans/009-refactor-slices-skill-plan.md` (pedido direto, sem spec)

## Contexto

A API já usa vertical slices em quatro camadas, mas os controllers agrupam endpoints de forma irregular, alguns endpoints não têm use case e nada verifica as dependências entre camadas.

## Decisão

1. As camadas seguem a arquitetura hexagonal: dependências para dentro, portas em `domain`, adapters em `infrastructure` e `interface`.
2. Cada fluxo é uma classe `<Flow>UseCase` com `execute()`.
3. Cada endpoint é uma classe `<Flow>Handler` com `handle()`, no lugar dos controllers. Handler e use case são 1:1, sem exceção para endpoints triviais.
4. A skill `refactor-slices` leva o código existente a esse padrão com um agente por etapa, e o `check-slices.mjs` o verifica.

## Alternativas consideradas

- **Exceção para endpoints triviais:** menos arquivos, mas reabre a discussão a cada endpoint.
- **Agentes em paralelo por slice:** mais rápido, mas slices dividem módulos, `shared` e docs, e o ganho não compensa os conflitos com duas slices.

## Consequências

- **Positivas:** cada endpoint se localiza pelo nome do arquivo; desvios são detectados por comando.
- **Negativas e riscos:** mais arquivos pequenos; até a skill rodar, `auth` e `health` seguem fora do padrão; o verificador lê imports e formas por texto, então regra de negócio no lugar errado ainda depende de revisão.
