# Design System

## Estado atual

- **TailwindCSS v4** instalado em `apps/app` via `@tailwindcss/vite` (plug-in no `vite.config.ts`), sem arquivo de config JS: o tema é definido em CSS com `@import "tailwindcss"`, `:root` e `@theme inline` em `apps/app/src/index.css`.
- **shadcn/ui** configurado como base em `apps/app`:
  - `components.json` (estilo new-york, `rsc: false`, CSS em `src/index.css`, aliases `@/components`, `@/components/ui`, `@/lib/utils`, `@/lib`, `@/hooks`).
  - Utilitário `cn` (`clsx` + `tailwind-merge`) em `src/lib/utils.ts`.
  - Componente base `Button` em `src/components/ui/button.tsx` (variantes via `class-variance-authority`, suporte a `asChild` via `@radix-ui/react-slot`, foco visível e estados desabilitados).
  - `Input` (`src/components/ui/input.tsx`, borda `border-input`, anel de foco `ring-ring`, estado `aria-invalid`) e `Label` (`src/components/ui/label.tsx`, `<label>` nativo, sem Radix).
  - Composições de formulário por feature (ex.: `FormField` em `src/features/auth/sign-up/form-field.tsx`: label + input + dica/erro ligados por `aria-describedby`).
  - Ícones via `lucide-react`.
- **Tokens**: paleta pastel de [DESIGN.md](./DESIGN.md) mapeada para tokens semânticos (`--background`, `--primary`, `--secondary`, `--muted`, `--accent`, `--border`, `--ring`, `--chart-*`, `--sidebar-*`) e exposta ao Tailwind via `@theme inline`. As 10 cores da paleta também ficam disponíveis como utilitários (`bg-mint-cream`, `bg-petal-frost`, `from-alice-blue` etc.). `--input` (`#8f8279`) e `--ring` (`#3f6f91`) são mais escuros que a paleta para atingir contraste 3:1 em bordas de campos e anéis de foco (WCAG 1.4.11). Tema **claro apenas** (sem dark mode).
- **Fontes**: Geist Sans e Geist Mono carregadas via `@font-face` em `src/index.css` a partir de `src/assets/fonts/`.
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
