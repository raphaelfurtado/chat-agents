# Design

## Direção visual

- Interface **clean, minimalista e elegante**.
- Cores em **tons pastéis**.
- **Somente tema claro (light theme)** — não implementar dark theme nem `prefers-color-scheme: dark`.

> Estado atual: o tema claro e os tokens da paleta já estão aplicados em `apps/app/src/index.css` (Tailwind v4 + `@theme inline`).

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

Em `apps/app/src/index.css`, esses tokens alimentam os tokens semânticos do shadcn/ui (`--background`, `--foreground`, `--primary`, `--secondary`, `--muted`, `--accent`, `--border`, `--ring`, `--chart-1..5` etc.) e são expostos ao Tailwind via `@theme inline` (ex.: `bg-primary`, `text-foreground`, `font-sans`, `font-mono`).

### Gradientes

Quando necessário, use gradientes lineares/radiais percorrendo a paleta na ordem acima (`powder-petal` → `linen` → `soft-blush` → `petal-frost` → `light-cyan` → `mint-cream` → `parchment` → `alice-blue` → `pale-sky` → `powder-blue`).

## Uso e acessibilidade

- Como a paleta é clara e de baixo contraste, use-a em fundos, superfícies, bordas e estados; para texto, garanta contraste mínimo **WCAG AA** (4,5:1 para texto normal). O foreground padrão é `#171717`.
- Todo componente deve ser acessível (ver [DEVELOPMENT.md](./DEVELOPMENT.md)) e responsivo (desktop, tablet, mobile).
- A base de componentes e tokens está em [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).

## Tipografia

- **Geist Sans** (`--font-sans`) para interface e **Geist Mono** (`--font-mono`) para código/dados técnicos.
- As fontes estão em `apps/app/src/assets/fonts/` (`GeistVF.woff` e `GeistMonoVF.woff`) e são carregadas via `@font-face` em `apps/app/src/index.css`, com `font-display: swap`.
- No Tailwind v4, as famílias são expostas em `@theme inline` (`--font-sans` e `--font-mono`).
