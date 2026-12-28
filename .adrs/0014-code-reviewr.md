# ADR 0014 — Revisão de PR com a skill e o agent `code-reviewr`

- **Data:** 2026-12-28
- **Status:** aceito
- **Plano relacionado:** `./.plans/011-code-reviewr-plan.md` (pedido direto, sem spec)

## Contexto

Queremos revisar PRs do GitHub com critérios fixos (padrões, performance, funcionalidade, legibilidade, acessibilidade, i18n, testes e observabilidade) e um veredito claro, sem revisões neutras.

## Decisão

1. **Papéis separados:** o agent analisa e grava `review.json`; a skill prepara, confere e publica.
2. **Veredito calculado por script:** um `issue` ou qualquer `blocking` gera `REQUEST_CHANGES`; do contrário, `APPROVE`. O modelo classifica os achados, mas não escolhe o veredito.
3. **Uma única chamada à API do GitHub:** comentários inline, comentário geral e veredito entram juntos ou nada entra. O script recusa publicar se o PR recebeu commits durante a revisão.
4. **Código do PR só é lido:** o checkout é isolado em `.orchestration/` e nada dele é executado. As regras do projeto são lidas da base, para o PR não mudar a própria revisão.
5. **PR do próprio autor:** o GitHub não aceita aprovação nem reprovação do autor. A skill pergunta se deve usar outra conta logada ou só mostrar o resultado; não publica revisão neutra.

## Consequências

- `issue` é sempre bloqueante; o que não bloqueia usa `suggestion` ou outro rótulo.
- Achados fora das linhas do diff vão para o comentário geral e contam para o veredito.
- Os testes do PR não são executados; isso fica escrito na revisão.
- Depende do GitHub CLI (`gh`) autenticado.
