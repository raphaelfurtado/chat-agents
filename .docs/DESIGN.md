# Design

## Direção visual

**Conceito: a mesa.** O produto reúne especialistas em torno de uma decisão, com os documentos da empresa na mesa. A mesa redonda vista de cima (`RoundTable`) é o elemento marcante, e o lugar da pessoa conta onde ela está no fluxo:

| Cena      | Quando usar                                     | Mesa                                                                            |
| --------- | ----------------------------------------------- | ------------------------------------------------------------------------------- |
| `open`    | Sign in, sign up, recuperação de senha          | Documentos na mesa; lugar "You" só contorno                                     |
| `mail`    | "Check your email"                              | Uma carta no lugar dos documentos                                               |
| `joining` | Confirmando a conta                             | Lugar preenchido em `powder-blue`                                               |
| `empty`   | Link inválido, falha ao verificar a sessão, 404 | Mesa sem documentos; lugar vazio                                                |
| `seated`  | Home                                            | Lugar ocupado, com o nome da pessoa e os nove experts; o escolhido tem contorno |

Princípios:

1. A mesa é a única ousadia. Formulários, navegação e textos ficam discretos.
2. Cor tem significado: pastel identifica especialistas e estados; azul-escuro é ação.
3. Há uma ação principal por tela.
4. Conteúdo alinhado à esquerda.
5. O único movimento decorativo é a pessoa ocupar o lugar na home. Com `prefers-reduced-motion`, ele não ocorre.
6. **Somente tema claro (light theme)** — não implementar dark theme nem `prefers-color-scheme: dark`.

Os screenshots de antes e depois do redesign estão em `.screenshots/` (spec `013`, [ADR 0016](../.adrs/0016-ui-redesign.md)).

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

Tons frios, mais escuros, da família de `alice-blue` e `powder-blue`:

| Token         | HEX       | Uso                                  |
| ------------- | --------- | ------------------------------------ |
| `paper`       | `#f6f9fb` | Fundo da página                      |
| `mist`        | `#e9f0f4` | Superfície discreta, hover           |
| `ink`         | `#17324a` | Texto                                |
| `slate`       | `#50667a` | Texto secundário                     |
| `harbor`      | `#24577a` | Ação principal, links e anel de foco |
| `harbor-deep` | `#1b4562` | Hover da ação e dos links            |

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

| Combinação                                  | Contraste | Mínimo |
| ------------------------------------------- | --------- | ------ |
| Texto `ink` sobre `paper`                   | 12,48     | 4,5    |
| Texto `ink` sobre `mist`                    | 11,46     | 4,5    |
| Texto `ink` sobre `alice-blue` (painel)     | 10,00     | 4,5    |
| Texto `ink` sobre `pale-sky`                | 8,61      | 4,5    |
| Texto `ink` sobre `petal-frost`             | 9,66      | 4,5    |
| Texto `ink` sobre `light-cyan`              | 9,34      | 4,5    |
| Texto `ink` sobre `butter`                  | 10,32     | 4,5    |
| Texto `ink` sobre `pistachio`               | 9,76      | 4,5    |
| Texto `ink` sobre `lilac`                   | 8,76      | 4,5    |
| Texto `ink` sobre `apricot`                 | 9,17      | 4,5    |
| Texto `ink` sobre `seafoam`                 | 8,72      | 4,5    |
| Texto `ink` sobre `coral`                   | 7,60      | 4,5    |
| Texto `ink` sobre `powder-blue`             | 6,93      | 4,5    |
| Texto `ink` sobre `mint-cream` (sucesso)    | 10,41     | 4,5    |
| Texto `slate` sobre `paper`                 | 5,64      | 4,5    |
| Texto `slate` sobre branco (placeholder)    | 5,96      | 4,5    |
| Link `harbor` sobre `paper`                 | 7,30      | 4,5    |
| Link `harbor` sobre `mist`                  | 6,71      | 4,5    |
| Link em hover `harbor-deep` sobre `paper`   | 9,58      | 4,5    |
| Branco sobre `harbor` (botão)               | 7,72      | 4,5    |
| Branco sobre `harbor-deep` (botão em hover) | 10,12     | 4,5    |
| Erro sobre `soft-blush`                     | 5,91      | 4,5    |
| Erro sobre `paper`                          | 6,84      | 4,5    |
| Borda de campo `#7b8f9f` sobre branco       | 3,35      | 3      |
| Borda de campo `#7b8f9f` sobre `paper`      | 3,17      | 3      |
| Anel de foco `harbor` sobre `paper`         | 7,30      | 3      |

## Uso e acessibilidade

- Como a paleta é clara e de baixo contraste, use-a em fundos, superfícies, bordas e estados; para texto, garanta contraste mínimo **WCAG AA** (4,5:1 para texto normal). O foreground padrão é `ink` (`#17324a`). `powder-blue` e os demais pastéis nunca são cor de texto.
- Todo componente deve ser acessível (ver [DEVELOPMENT.md](./DEVELOPMENT.md)) e responsivo (desktop, tablet, mobile).
- A base de componentes e tokens está em [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).

## Tipografia

- **Schibsted Grotesk** variável (`--font-sans`, pesos 400 a 900) em toda a interface. Licença SIL OFL 1.1, em `assets/fonts/SchibstedGrotesk-LICENSE.txt`.
- **Geist Mono** (`--font-mono`) para código e dados técnicos.
- Arquivos em `apps/app/src/assets/fonts/`, carregados via `@font-face` em `index.css` com `font-display: swap`. Os subconjuntos `latin` e `latin-ext` são separados, e o `latin` tem preload no `index.html`.

| Utilitário      | Tamanho  | Peso | Uso                   |
| --------------- | -------- | ---- | --------------------- |
| `text-title`    | 2rem     | 750  | `h1` até `lg`         |
| `text-title-lg` | 2.5rem   | 750  | `h1` a partir de `lg` |
| `text-section`  | 1.25rem  | 700  | `h2`                  |
| `text-caption`  | 1.375rem | 600  | Frase abaixo da mesa  |
| `text-base`     | 1rem     | 400  | Texto e campos        |

Esses utilitários não devem passar pelo `cn` junto com `text-<cor>`: o `tailwind-merge` não os reconhece como tamanho e pode descartar um dos dois.

## Chat

- **Coluna única.** A pergunta da pessoa fica à direita, em `secondary`; a resposta não tem balão e começa pelo nome do expert, na cor dele.
- **Barra inferior** (`Composer`): seletor de expert, escopo da busca, fontes anexadas, texto e envio. Durante a resposta, o botão de envio vira o de interromper.
- **Botão flutuante:** abre o painel de fontes. Fica acima da barra, e a conversa termina com espaço para ele não cobrir a última mensagem.
- **Estados:** toda resposta que não terminou bem diz o que houve e oferece "Try again".
- **Leitores de tela:** um aviso no início e outro no fim da resposta, nunca a cada trecho.

As capturas estão em `.screenshots/chat-*`.

## Marca

O símbolo é a mesa vista de cima, com quatro lugares: três coloridos e um azul-escuro, o da pessoa. Use o componente `Brand` (símbolo e nome). O mesmo desenho está em `apps/app/public/favicon.svg`; mude os dois juntos. No cabeçalho privado em telas pequenas, só o símbolo aparece, e o nome continua disponível para leitores de tela.
