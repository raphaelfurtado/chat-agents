# Design System

## Estado atual

- **TailwindCSS v4** instalado em `apps/app` via `@tailwindcss/vite` (plug-in no `vite.config.ts`), sem arquivo de config JS: o tema é definido em CSS com `@import "tailwindcss"`, `:root` e `@theme inline` em `apps/app/src/index.css`.
- **shadcn/ui** configurado como base em `apps/app`:
  - `components.json` (estilo new-york, `rsc: false`, CSS em `src/index.css`, aliases `@/components`, `@/components/ui`, `@/lib/utils`, `@/lib`, `@/hooks`).
  - Utilitário `cn` (`clsx` + `tailwind-merge`) em `src/lib/utils.ts`.
  - `src/components/ui/` (primitivos):
    - `Button`: variantes via `class-variance-authority`, `asChild` via `@radix-ui/react-slot` e `pending`, que desabilita e mostra o `Spinner`. Use `size="lg"` na ação principal da tela.
    - `Input` (48 px de altura) e `Label` (`<label>` nativo).
    - `Alert`: `error` (`role="alert"`) e `success` (`role="status"`). É o único bloco de alerta; não o recrie nas telas.
    - `TextLink`: link de navegação dentro de texto. Para a ação principal, use `buttonVariants` em um `Link`.
    - `Spinner`: decorativo, sempre ao lado de um texto.
  - `src/components/` (composições):
    - `SplitPage`: página inteira fora da área privada, com conteúdo à esquerda e mesa à direita; até `lg`, a mesa vira uma faixa no topo.
    - `RoundTable`: a mesa e suas cenas (ver [DESIGN.md](./DESIGN.md)). É decorativa: o texto da página sempre diz o mesmo.
      Com `experts`, mostra todos os assentos e destaca o ativo.
    - `PageHeading` e `PageIntro`: `h1` e texto de apoio.
    - `Brand` e `SkipLink`. Todo layout começa pelo `SkipLink` e tem `<main id="main" tabIndex={-1}>`.
  - `src/app/app-page.tsx` (`AppPage`): página da área privada com a mesa ao lado do conteúdo.
  - `src/features/auth/`: `FormField` (label, campo e dica ou erro ligados por `aria-describedby`) e `PasswordField` (com botão de mostrar e ocultar; use `toggleName` quando houver duas senhas).
  - `src/features/chat/`: `Composer` (barra inferior), `AnswerView` (uma resposta, com mídias e fontes), `ExpertBadge` (nome do expert na cor dele) e `Markdown`.
    - `Markdown` é o único lugar que exibe texto de modelos. HTML vira texto, links `javascript:` perdem o endereço e imagens não são carregadas. Não use `dangerouslySetInnerHTML` nem outro renderizador.
  - `src/features/sources/`: `SourcesPanel`, um `<dialog>` nativo aberto com `showModal()`.
  - Ícones via `lucide-react`.
- **Tokens**: paleta pastel, neutros e cor de ação de [DESIGN.md](./DESIGN.md) mapeados para tokens semânticos (`--background`, `--primary`, `--primary-hover`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--destructive-surface`, `--success-surface`, `--expert-*`, `--border`, `--input`, `--ring`, `--chart-*`, `--sidebar-*`) e expostos ao Tailwind via `@theme inline`. As 10 cores da paleta também são utilitários (`bg-mint-cream`, `bg-petal-frost` etc.). Cantos: `--radius` de `0.375rem`. Tema **claro apenas** (sem dark mode).
- **Fontes**: Besley (títulos), Schibsted Grotesk (texto) e Geist Mono (código), carregadas via `@font-face` em `src/index.css` a partir de `src/assets/fonts/`.
- **`@repo/ui`** (`packages/ui`): componentes compartilhados, exportados por `@repo/ui/<nome>` → `packages/ui/src/<nome>.tsx`. Hoje contém `button.tsx` (`Button`, que recebe `appName`), `card.tsx` (`Card`) e `code.tsx` (`Code`) como stubs iniciais. O `apps/app` importa `@repo/ui/button` (coberto por teste).
- O app é uma SPA React + Vite: componentes rodam no cliente, sem diretiva `"use client"`.

## Regras para componentes

1. Componentes reutilizáveis entre apps vivem em `packages/ui/src` e são exportados pelo padrão `@repo/ui/<nome>` (fonte TypeScript consumida diretamente pelos apps).
2. Componentes específicos de uma tela vivem no app correspondente (`apps/app/src/components/ui` para primitivos no padrão shadcn/ui e `src/components` para composições da aplicação).
3. Use shadcn/ui como base de componentização: copie/adapte componentes para o app ou para `@repo/ui` quando houver reuso real entre apps.
4. Estilize sempre pelos tokens semânticos do tema (ex.: `bg-primary`, `text-foreground`, `border-border`) e por variantes (`cva`), evitando cores hexadecimais soltas em componentes.
5. Tema **claro apenas**: não adicionar dark mode nem `prefers-color-scheme: dark`.
6. **A11y obrigatória:** HTML semântico, navegação por teclado, foco visível, `aria-*` e labels quando necessários, contraste WCAG AA.
7. **Responsividade obrigatória:** desktop, tablet e mobile.
8. Antes de alterar UI, siga as skills obrigatórias definidas em [AGENTS.md](./AGENTS.md) e valide com [QA.md](./QA.md).
