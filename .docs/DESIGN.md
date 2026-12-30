# Design

## Direção visual

**Conceito: a mesa.** O produto reúne especialistas em torno de uma decisão, com os documentos da empresa na mesa. A mesa redonda vista de cima (`RoundTable`) ilustra as telas fora da área privada, e o lugar da pessoa conta onde ela está no fluxo:

| Cena      | Quando usar                                     | Mesa                                        |
| --------- | ----------------------------------------------- | ------------------------------------------- |
| `open`    | Sign in, sign up, recuperação de senha          | Documentos na mesa; lugar "You" só contorno |
| `mail`    | "Check your email"                              | Uma carta no lugar dos documentos           |
| `joining` | Confirmando a conta                             | Lugar preenchido em `butter`                |
| `empty`   | Link inválido, falha ao verificar a sessão, 404 | Mesa sem documentos; lugar vazio            |

Princípios:

1. A cor da tela é a de quem está com a palavra: na home, a mesa e o seletor usam a cor do expert escolhido. O resto é neutro.
2. Cor tem significado: pastel identifica especialistas e estados; verde-escuro é a mesa e a ação.
3. Há uma ação principal por tela.
4. Conteúdo alinhado à esquerda.
5. O único movimento decorativo é a mesa chegar ao lugar quando a home abre. Escolher um expert encosta a cadeira dele e muda a cor da mesa em 200 ms. Com `prefers-reduced-motion`, nada disso se move.
6. **Somente tema claro (light theme)** — não implementar dark theme nem `prefers-color-scheme: dark`.

As capturas `.screenshots/` da spec `013` ([ADR 0016](../.adrs/0016-ui-redesign.md)) mostram a paleta azul anterior; as `chat-*`, a atual.

## Paleta de cores

| Token          | HEX       | HSL                |
| -------------- | --------- | ------------------ |
| `powder-petal` | `#eddcd2` | `hsl(22 43% 88%)`  |
| `linen`        | `#fff1e6` | `hsl(26 100% 95%)` |
| `soft-blush`   | `#fde2e4` | `hsl(356 87% 94%)` |
| `petal-frost`  | `#fad2e1` | `hsl(338 80% 90%)` |
| `light-cyan`   | `#c5dedd` | `hsl(178 27% 82%)` |
| `mint-cream`   | `#dbe7e4` | `hsl(165 20% 88%)` |
| `parchment`    | `#f0efeb` | `hsl(48 14% 93%)`  |
| `alice-blue`   | `#d6e2e9` | `hsl(202 30% 88%)` |
| `pale-sky`     | `#bcd4e6` | `hsl(206 46% 82%)` |
| `powder-blue`  | `#99c1de` | `hsl(205 51% 74%)` |

### Tokens CSS

```css
:root {
  --powder-petal: #eddcd2;
  --linen: #fff1e6;
  --soft-blush: #fde2e4;
  --petal-frost: #fad2e1;
  --light-cyan: #c5dedd;
  --mint-cream: #dbe7e4;
  --parchment: #f0efeb;
  --alice-blue: #d6e2e9;
  --pale-sky: #bcd4e6;
  --powder-blue: #99c1de;
}
```

### Neutros e ação

Tons de pedra, para a cor do expert se destacar, e o verde de uma mesa de reunião:

| Token       | HEX       | Uso                                        |
| ----------- | --------- | ------------------------------------------ |
| `paper`     | `#f7f7f4` | Fundo da página                            |
| `mist`      | `#ecede7` | Superfície discreta, hover                 |
| `stone`     | `#e2e5dc` | Balão da pessoa, painel do login           |
| `ink`       | `#1b2420` | Texto                                      |
| `slate`     | `#56605a` | Texto secundário                           |
| `felt`      | `#1f4d3f` | Mesa, ação principal, links e anel de foco |
| `felt-deep` | `#143329` | Hover da ação e dos links                  |

Cada especialista tem uma cor fixa, no token `--expert-<id>`: CEO `pale-sky`, CMO `petal-frost`, CTO `light-cyan` e as seis abaixo, criadas só para isso. A cor nunca aparece sozinha: o nome do expert está sempre dentro dela.

| Token       | HEX       | Expert                    |
| ----------- | --------- | ------------------------- |
| `butter`    | `#f6e3a1` | CFO                       |
| `pistachio` | `#d3e4b4` | COO                       |
| `lilac`     | `#d9cdf0` | CPO                       |
| `apricot`   | `#fbcfa8` | Sales Director            |
| `seafoam`   | `#a3dfc0` | Customer Success Director |
| `coral`     | `#f5b5ae` | Customer Hero Director    |

Erro usa `#9b3237` sobre `soft-blush`; sucesso, `ink` sobre `mint-cream`.

Em `apps/app/src/index.css`, esses valores alimentam os tokens semânticos do shadcn/ui (`--background`, `--foreground`, `--primary`, `--muted`, `--border`, `--ring` etc.), expostos ao Tailwind via `@theme inline`. Nos componentes, use sempre os tokens semânticos.

### Contraste medido

| Combinação                                | Contraste | Mínimo |
| ----------------------------------------- | --------- | ------ |
| Texto `ink` sobre `paper`                 | 14,82     | 4,5    |
| Texto `ink` sobre `mist`                  | 13,51     | 4,5    |
| Texto `ink` sobre `stone`                 | 12,48     | 4,5    |
| Texto `ink` sobre `pale-sky`              | 10,38     | 4,5    |
| Texto `ink` sobre `petal-frost`           | 11,65     | 4,5    |
| Texto `ink` sobre `light-cyan`            | 11,26     | 4,5    |
| Texto `ink` sobre `butter`                | 12,44     | 4,5    |
| Texto `ink` sobre `pistachio`             | 11,76     | 4,5    |
| Texto `ink` sobre `lilac`                 | 10,56     | 4,5    |
| Texto `ink` sobre `apricot`               | 11,06     | 4,5    |
| Texto `ink` sobre `seafoam`               | 10,51     | 4,5    |
| Texto `ink` sobre `coral`                 | 9,17      | 4,5    |
| Texto `ink` sobre `mint-cream` (sucesso)  | 12,55     | 4,5    |
| Texto `slate` sobre `paper`               | 6,08      | 4,5    |
| Texto `slate` sobre `mist`                | 5,54      | 4,5    |
| Texto `slate` sobre branco (placeholder)  | 6,53      | 4,5    |
| Link `felt` sobre `paper`                 | 8,93      | 4,5    |
| Link em hover `felt-deep` sobre `paper`   | 12,74     | 4,5    |
| Branco sobre `felt` (botão)               | 9,58      | 4,5    |
| Branco sobre `felt-deep` (botão em hover) | 13,68     | 4,5    |
| Erro sobre `soft-blush`                   | 5,91      | 4,5    |
| Erro sobre `paper`                        | 6,73      | 4,5    |
| Borda de campo `#7a857e` sobre branco     | 3,83      | 3      |
| Borda de campo `#7a857e` sobre `paper`    | 3,57      | 3      |
| Anel de foco `felt` sobre `paper`         | 8,93      | 3      |
| Anel de foco `felt` sobre `coral`         | 5,52      | 3      |

## Uso e acessibilidade

- Como a paleta é clara e de baixo contraste, use-a em fundos, superfícies, bordas e estados; para texto, garanta contraste mínimo **WCAG AA** (4,5:1 para texto normal). O foreground padrão é `ink` (`#1b2420`). `powder-blue` e os demais pastéis nunca são cor de texto.
- Todo componente deve ser acessível (ver [DEVELOPMENT.md](./DEVELOPMENT.md)) e responsivo (desktop, tablet, mobile).
- A base de componentes e tokens está em [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).

## Tipografia

- **Besley** variável (`--font-display`, utilitário `font-display`): títulos, marca e nome dos experts. Lembra a letra de uma plaquinha de mesa. Licença em `assets/fonts/Besley-LICENSE.txt`.
- **Schibsted Grotesk** variável (`--font-sans`): texto, campos e botões. Licença em `assets/fonts/SchibstedGrotesk-LICENSE.txt`.
- **Geist Mono** (`--font-mono`): código e dados técnicos.
- As duas primeiras usam a SIL OFL 1.1. Os arquivos ficam em `apps/app/src/assets/fonts/`, carregados por `@font-face` em `index.css` com `font-display: swap`. Os subconjuntos `latin` têm preload no `index.html`.

| Utilitário      | Tamanho  | Peso | Uso                   |
| --------------- | -------- | ---- | --------------------- |
| `text-title`    | 2rem     | 700  | `h1` até `lg`         |
| `text-title-lg` | 2.5rem   | 700  | `h1` a partir de `lg` |
| `text-section`  | 1.25rem  | 700  | `h2`                  |
| `text-caption`  | 1.375rem | 600  | Frase abaixo da mesa  |
| `text-base`     | 1rem     | 400  | Texto e campos        |

Esses utilitários não devem passar pelo `cn` junto com `text-<cor>`: o `tailwind-merge` não os reconhece como tamanho e pode descartar um dos dois.

## Chat

- **Regras de referência:** grupo Chat, subtipo Assistente Focado, da skill `adaptive-ui`. O resumo está em [DESIGN.md](../DESIGN.md), na raiz.
- **Home** (`ExpertTable`): a mesa é a interface. As cadeiras são os nove experts, em um grupo de opções que funciona com as setas do teclado. A escolhida se funde à mesa. Sobre ela ficam o nome, a descrição e a pauta, uma folha com as perguntas sugeridas. A barra é o lugar da pessoa, na borda de baixo. Até `lg`, as cadeiras formam uma fileira no topo; em telas pequenas, ela rola para os lados.
- **Conversa em coluna única de 720px**, a mesma largura da barra. A pergunta da pessoa fica à direita, em `secondary`; a resposta não tem balão e começa pelo nome do expert, na cor dele.
- **Barra inferior** (`Composer`): seletor de expert, sempre igual à cadeira escolhida, escopo da busca, fontes anexadas, texto e envio. Durante a resposta, o botão de envio vira o de interromper.
- **Código, citações e cópia:** o bloco de código mostra a linguagem, copia em um clique e rola por dentro. Citações e fontes têm só uma borda lateral. A resposta pode ser copiada depois que termina (`CopyButton`).
- **Botão flutuante:** abre o painel de fontes. Fica acima da barra, e a conversa termina com espaço para ele não cobrir a última mensagem.
- **Estados:** toda resposta que não terminou bem diz o que houve e oferece "Try again".
- **Leitores de tela:** um aviso no início e outro no fim da resposta, nunca a cada trecho.

As capturas estão em `.screenshots/chat-*`.

## Marca

O símbolo é a mesa vista de cima, com quatro lugares: três coloridos e um quase preto, o da pessoa. Use o componente `Brand` (símbolo e nome). O mesmo desenho está em `apps/app/public/favicon.svg`; mude os dois juntos. No cabeçalho privado em telas pequenas, só o símbolo aparece, e o nome continua disponível para leitores de tela.
