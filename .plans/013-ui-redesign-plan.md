# Plano de Implementação — Redesign da UI de todas as páginas

- **Spec:** `./.specs/013-ui-redesign.md`
- **Data:** 2026-12-28
- **Status:** em andamento — implementado; aguardando a aprovação final do usuário (CA-05)

## Resumo

Dar às oito telas do app uma identidade própria, legível e consistente, sem mudar o comportamento. A evidência são pares de screenshots de antes e depois.

## Contexto e premissas

- A spec foi validada com `feature-concept`: não há lacuna bloqueante além da aprovação da direção (CA-01).
- **Nenhum arquivo de `apps/app` muda antes de duas condições:** direção aprovada e todos os `_before` capturados.
- As ferramentas do MCP só aparecem para o agente em uma sessão nova. A captura usou o mesmo servidor do `.mcp.json`, chamado pelo protocolo MCP.

## Direção de design

Prévia: [`013-ui-redesign-direction/`](./013-ui-redesign-direction/) (`sign-in.png`, `sign-in-mobile.png`, `home.png`, `home-mobile.png`). É um esboço da direção, não a tela final.

**Conceito: a mesa.** O produto reúne especialistas em torno de uma decisão, com os documentos da empresa na mesa. A mesa redonda vista de cima é o elemento marcante, e o lugar da pessoa conta onde ela está no fluxo:

| Momento                            | Mesa                                              |
| ---------------------------------- | ------------------------------------------------- |
| Sign in, sign up, recuperar senha  | O lugar "You" está vazio, só com contorno         |
| "Check your email"                 | Há uma carta no lugar dos documentos              |
| Confirmando a conta                | O lugar está sendo ocupado                        |
| Link inválido, erro de sessão, 404 | A mesa está sem documentos, e o lugar segue vazio |
| Home                               | O lugar está ocupado, com o nome da pessoa        |

**Cor** (os tons pastéis já existem em `DESIGN.md`; cada especialista tem o seu)

| Papel            | Cor                                                 |
| ---------------- | --------------------------------------------------- |
| Fundo            | `#f6f9fb`                                           |
| Texto            | `#17324a` (12,5:1 no fundo)                         |
| Ação e links     | `#24577a` (7,3:1 no fundo; branco sobre ela, 7,7:1) |
| Texto secundário | `#50667a` (5,6:1 no fundo)                          |
| Painel           | `alice-blue` `#d6e2e9`                              |
| CEO, CMO, CTO    | `pale-sky`, `petal-frost`, `light-cyan`             |
| Borda de campo   | `#7b8f9f` (3,35:1 no branco)                        |
| Erro             | `#9b3237` sobre `soft-blush` (5,9:1)                |

**Tipografia:** Schibsted Grotesk variável, uma família só, servida pelo app (OFL 1.1). Títulos grandes, pesados e com espaçamento apertado; texto de 16 px. Substitui a Geist Sans.

**Layout:** alinhado à esquerda. Em desktop, formulário à esquerda e mesa à direita. Em mobile, uma faixa no topo com a marca e parte da mesa.

```
desktop                          mobile
┌──────────┬─────────────┐       ┌────────────┐
│ marca    │     CMO     │       │ marca  (mesa
│          │ CEO ( ) CTO │       ├────────────┤
│ título   │    mesa     │       │ título     │
│ campos   │     You     │       │ campos     │
│ [ação]   │   frase     │       │ [ação]     │
└──────────┴─────────────┘       └────────────┘
```

**Princípios**

1. A mesa é a única ousadia; formulários e navegação ficam discretos.
2. Cor tem significado: pastel é especialista, azul-escuro é ação.
3. Há uma ação principal por tela.
4. Há um só movimento: a ocupação do lugar. Com `prefers-reduced-motion`, ele não ocorre.

**Autocrítica e o que mudou**

- O fundo creme atual (`linen`) é um dos padrões mais repetidos em páginas geradas por IA e disputava com os pastéis. Trocado por um branco frio, derivado de `alice-blue`.
- A Geist é a fonte padrão dos templates. Trocada por uma família com mais personalidade nos títulos.
- A primeira prévia tinha assentos retangulares girados, e as siglas transbordavam. Os assentos viraram arcos que acompanham a mesa.
- No mobile, a mesa passava por trás da marca. Foi deslocada para a direita.
- Os documentos têm nomes genéricos (Budget, Roadmap, Campaign), sem logos de conectores, para não prometer integrações que não existem.

**Aprovação do usuário:** aprovada em 2026-12-28, antes de qualquer alteração em `apps/app`.

## Decisões arquiteturais

| ID    | Decisão                                                     | Alternativas consideradas                    | Consequências                                                            | ADR                           |
| ----- | ----------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------- |
| DA-01 | MCP `@playwright/mcp@0.0.88` via `bunx`, headless e isolado | Skill de linha de comando; testes E2E        | Versão reproduzível; arquivos auxiliares em `test-results/`, já ignorada | `./.adrs/0016-ui-redesign.md` |
| DA-02 | Mesa em um componente SVG com variantes por estado          | Imagens exportadas; biblioteca de ilustração | Sem requisições extras; usa os tokens                                    | `./.adrs/0016-ui-redesign.md` |
| DA-03 | Schibsted Grotesk no lugar da Geist Sans                    | Manter a Geist; Hanken Grotesk               | Arquivo novo em `assets/fonts/`, com a licença                           | `./.adrs/0016-ui-redesign.md` |

## Estratégia de testes

- **Vitest, com TDD:** campo de senha (alternar, nome acessível, valor mantido), alerta e tela de estado.
- **Playwright:** rolagem horizontal em 375, 768 e 1440 px com nome e e-mail longos, link de pular, controle de senha e movimento reduzido.
- **Existentes:** só podem mudar seletores que ficarem ambíguos, como "Password".

## Tarefas (fatias verticais)

- [x] **T1 — MCP do Playwright** (CA-02): configurado no `.mcp.json`; testado por protocolo, com navegação real. `claude mcp list` mostra o servidor conectado.
- [x] **T2 — Aprovação da direção** (CA-01).
- [x] **T3 — Screenshots `_before`** (CA-03, CA-04): 34 arquivos, pelo MCP, com a API interceptada e dados fictícios.
- [x] **T4 — Base** (CA-06, CA-12, CA-13): tokens, fonte, marca, favicon, botão, campo, alerta, campo de senha, mesa e tela de estado.
- [x] **T5 — Autenticação** (CA-07 a CA-11): `AuthLayout` e as cinco telas, com todos os estados.
- [x] **T6 — Área privada e 404** (CA-07, CA-08, CA-14): `AppLayout`, home, carregamento, erro de sessão e 404.
- [x] **T7 — Screenshots `_after` e ajustes** (CA-03 a CA-05): comparar os pares, criticar e corrigir. Resultado aprovado pelo usuário (CA-05).
- [x] **T8 — Revisão com `web-design-guidelines`** (CA-15).
- [x] **T9 — Documentação, ADR e gate** (CA-16, CA-17).

## Rastreabilidade dos critérios de aceite

| Critério            | Tarefa(s)  | Verificação                            |
| ------------------- | ---------- | -------------------------------------- |
| CA-01               | T2         | Aprovação registrada neste plano       |
| CA-02               | T1         | `claude mcp list`                      |
| CA-03, CA-04, CA-05 | T3, T7     | Listagem e comparação; aprovação final |
| CA-06               | T4         | Contrastes calculados e documentados   |
| CA-07, CA-08, CA-10 | T5, T6     | Playwright                             |
| CA-09               | T4         | Vitest                                 |
| CA-11, CA-17        | T5, T6, T9 | Gate completo e diff dos testes        |
| CA-12, CA-13, CA-14 | T4, T5, T6 | Busca no código e screenshots          |
| CA-15, CA-16        | T8, T9     | Leitura do ADR e de `.docs/`           |

## Bibliotecas a instalar

- Nenhuma no `package.json`. O MCP roda por `bunx`, e a fonte entra como arquivo.

## QA e verificação manual

- Gate de `.docs/QA.md`, com lint, tipos, testes e build em paralelo quando não dependerem um do outro.
- Percorrer os formulários só com o teclado e comparar os pares de screenshots.

## Riscos e pontos em aberto

- O usuário pode reprovar a direção: nesse caso, refazer a prévia, sem custo de código.
- Nomes longos no lugar da home: truncar no desenho; o nome completo fica no título.
