# ADR 0016 — Identidade visual e base de componentes do app

- **Data:** 2026-12-28
- **Status:** aceito
- **Spec relacionada:** `./.specs/013-ui-redesign.md`
- **Substitui:** a tipografia, o fundo e as cores de ação definidos na fundação (ADR 0001)

## Contexto

As telas funcionavam, mas pareciam um template: marca só em texto, painel genérico, home vazia e links com contraste de 1,72:1. O mesmo bloco de alerta estava copiado em seis arquivos.

## Decisão

1. **Conceito da mesa.** Uma mesa redonda com especialistas e um lugar para a pessoa. A cena muda com a etapa do fluxo. É um SVG em React (`RoundTable`), colorido pelos tokens e oculto para leitores de tela.
2. **Paleta pastel mantida, com função.** Cada especialista tem uma cor. Neutros frios e um azul-escuro novo cuidam de fundo, texto e ação.
3. **Schibsted Grotesk no lugar da Geist Sans,** servida pelo app.
4. **Cada página monta o próprio `SplitPage`.** O `AuthLayout` só verifica a sessão. Assim a cena acompanha a etapa sem estado compartilhado entre layout e página.
5. **Componentes únicos** para alerta, campo de senha, link, título e marca.
6. **MCP do Playwright no `.mcp.json`,** com versão fixa, para os screenshots.

## Alternativas consideradas

- **Manter o fundo creme e a Geist:** é a combinação mais comum em páginas geradas, e o creme disputava com os pastéis.
- **Ilustração em imagem:** não usa os tokens e exigiria um arquivo por estado.
- **Cena controlada pelo layout, por contexto:** exigiria efeitos para sincronizar página e layout.

## Revisão com `web-design-guidelines`

| Achado                                               | Desfecho                                                                                                 |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Não havia link para pular ao conteúdo                | Corrigido: `SkipLink` em todos os layouts                                                                |
| Botão enviava sem indicador de progresso             | Corrigido: `pending` mostra o `Spinner`                                                                  |
| Mensagens de erro dependiam da cor                   | Corrigido: ícone junto do texto                                                                          |
| Fonte principal sem preload                          | Corrigido no `index.html`                                                                                |
| `theme-color` diferente do fundo                     | Corrigido                                                                                                |
| Botões e links sem `touch-action: manipulation`      | Corrigido em `index.css`                                                                                 |
| `outline-none` em `main` e `h1`                      | Mantido: só recebem foco por código, nunca por Tab                                                       |
| Title Case em títulos e botões                       | Não adotado: a spec mantém a maiúscula só no início                                                      |
| Aspas e apóstrofos curvos                            | Não adotado: os textos existentes usam apóstrofo reto e não podiam mudar; os novos seguem o mesmo padrão |
| `translate="no"` no nome do produto dentro de frases | Não adotado: está na marca; nas frases, dividiria textos que a spec preserva                             |
| Espaço não separável em "1 hour" e "24 hours"        | Não adotado: textos preservados                                                                          |
| Áreas seguras (`env(safe-area-inset-*)`)             | Não se aplica: a página não usa `viewport-fit=cover`                                                     |

## Consequências

- **Positivas:** as próximas telas têm layout, componentes e tokens prontos; todas as combinações de texto passam no WCAG AA.
- **Negativas e riscos:** o símbolo está em dois lugares (`Brand` e `favicon.svg`); a metáfora precisará de revisão quando houver mais de três especialistas.
- **Impacto operacional:** `.screenshots/` passa a ser versionada (3,8 MB). As ferramentas do MCP só aparecem para o agente em uma sessão nova; nesta entrega, a captura usou o mesmo servidor, chamado pelo protocolo MCP.
