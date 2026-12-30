# Regras Universais Anti-Slop (Obrigatório em Todos os Grupos)

## Proibições Estritas ("Cara de IA")
- **Zero roxo/azul neon padrão:** Nunca use gradientes roxo-indigo-ciano como paleta principal sem pedido explícito. Prefira bases neutras reais (branco quente, off-white, cinza pedra, ardósia escuro) com 1 cor de destaque intencional.
- **Zero brilho decorativo (`glow`):** Proibido usar `box-shadow` colorido difuso atrás de cards, botões ou mockups. Use bordas finas (`1px solid`) com contraste sutil ou sombras neutras quase imperceptíveis.
- **Zero "Card Trio" genérico:** Nunca crie uma seção com exatamente 3 cards idênticos lado a lado contendo `[ícone dentro de quadrado colorido + título curto + 2 linhas de texto]`. Varie ritmo, assimetria e formato.
- **Zero numeração decorativa:** Não coloque `01`, `02`, `03` gigantes e apagados no fundo de blocos nem etiquetas em caixa alta monoespaçada genérica (`// FEATURES`) acima de todo título.
- **Zero texto de preenchimento vago:** Nunca escreva "Revolucione seu fluxo", "Potencializado por IA", "Solução tudo-em-um" ou "Próxima geração". Escreva microcopy concreta, direta e específica do domínio.

## Fundamentos de Qualidade
- **Tipografia com contraste real:** Combine uma fonte de exibição/título com personalidade (serifa editorial, geométrica forte ou grotesca limpa) com uma fonte altamente legível para UI/corpo. Use `tabular-nums` em qualquer número, preço, métrica ou horário.
- **Escala de espaçamento rígida:** Trabalhe estritamente em múltiplos de `4px` (`4, 8, 12, 16, 24, 32, 48, 64, 96`).
- **Estados reais:** Todo componente interativo deve ter `:hover`, `:focus-visible`, `:disabled` e estados de carregamento/vazio desenhados intencionalmente.
- **Contraste e acessibilidade:** Texto principal com contraste mínimo WCAG AA (4.5:1) e áreas clicáveis com no mínimo `36px` de altura (ou `44px` em toque).
