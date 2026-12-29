# Redesign da UI de todas as páginas

- **Spec:** `013-ui-redesign`
- **Status:** em implementação
- **Data:** 2026-12-28

## Contexto

O `apps/app` tem oito telas, definidas em `apps/app/src/app/routes.tsx`: cinco de autenticação, a home e duas de "página não encontrada". Elas funcionam e têm testes, mas o visual não passa a imagem de um produto profissional.

Problemas encontrados no código:

| Problema                | Onde                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Links quase ilegíveis   | A variante `link` do `Button` usa `text-primary` (`#99c1de`) sobre o fundo `#fff1e6`: contraste de **1,72:1**, abaixo dos 4,5:1 do WCAG AA |
| Sem identidade          | A marca é só o texto `chat-agents`; não há símbolo nem favicon                                                                             |
| Composição genérica     | O painel do `AuthLayout` é um gradiente com três círculos de iniciais e some abaixo de `lg`, onde resta um formulário sem apoio visual     |
| Pouca hierarquia        | Todas as telas repetem título, parágrafo e formulário com os mesmos tamanhos e espaços                                                     |
| Home vazia              | `home-page.tsx` tem só um título e uma frase                                                                                               |
| Estados sem tratamento  | "Check your email", link inválido, carregamento, erro de sessão e 404 são texto solto na página                                            |
| Padrões repetidos à mão | O mesmo bloco de alerta está copiado em seis arquivos; não há componente de alerta                                                         |
| Navegação por teclado   | Não há link para pular ao conteúdo principal                                                                                               |

Sobre as skills `frontend-design` e `web-design-guidelines`: os planos `001` e `004` previam carregá-las, mas os outros planos de tela não as citam, e nenhum documento registra o resultado do uso. Por isso, esta spec exige evidência.

Sobre o Playwright: o projeto tem o `@playwright/test` e uma skill de linha de comando, mas o **MCP do Playwright não está configurado** no `.mcp.json`.

## Necessidade de negócio

As telas de autenticação são o primeiro contato com um produto que pedirá acesso a dados internos de empresas. Uma aparência amadora reduz a confiança justamente no cadastro. Os links ilegíveis também atrapalham quem precisa recuperar a senha ou criar a conta.

Sem uma base visual consistente, as próximas telas (experts, conectores e demandas) herdarão os mesmos problemas, e corrigi-los ficará mais caro.

## Escopo

### Dentro do escopo

- Redesign das oito telas e de todos os seus estados, listados em [Telas e estados](#telas-e-estados).
- Redesign dos layouts `AuthLayout` e `AppLayout`.
- Revisão dos tokens, da escala tipográfica e dos componentes de `apps/app/src/components/ui`, com a criação dos que faltarem para estas telas.
- Marca simples do produto: símbolo em SVG, uso junto ao nome e favicon.
- Controle para mostrar ou ocultar a senha nos campos de senha.
- Configuração do MCP do Playwright no projeto.
- Screenshots de antes e depois em `.screenshots/`.
- Atualização de `.docs/DESIGN.md`, `.docs/DESIGN_SYSTEM.md` e do que mais ficar desatualizado em `.docs/`.

### Fora do escopo

- Páginas, rotas ou funcionalidades novas (experts, conectores, chat, perfil, configurações).
- Mudanças em `apps/api`, contratos, validações ou regras de sessão.
- Templates de e-mail e dashboards do Grafana.
- Tema escuro.
- Troca de idioma ou internacionalização.
- Login social e "lembrar de mim".
- Reescrita dos stubs de `packages/ui`.
- Testes automatizados de regressão visual.

### Telas e estados

O nome é usado nos arquivos de screenshot.

| Nome                           | Rota                              | Estado                            |
| ------------------------------ | --------------------------------- | --------------------------------- |
| `sign-in`                      | `/auth/sign-in`                   | Inicial                           |
| `sign-in-error`                | `/auth/sign-in`                   | Credenciais inválidas             |
| `sign-in-password-changed`     | `/auth/sign-in`                   | Aviso após a redefinição de senha |
| `sign-up`                      | `/auth/sign-up`                   | Inicial                           |
| `sign-up-errors`               | `/auth/sign-up`                   | Erros de validação nos campos     |
| `sign-up-check-email`          | `/auth/sign-up`                   | Cadastro enviado                  |
| `confirm-account`              | `/auth/confirm-account?token=…`   | Confirmando                       |
| `confirm-account-invalid-link` | `/auth/confirm-account`           | Link inválido ou expirado         |
| `forgot-password`              | `/auth/forgot-password`           | Inicial                           |
| `forgot-password-check-email`  | `/auth/forgot-password`           | Pedido enviado                    |
| `reset-password`               | `/auth/reset-password?token=…`    | Inicial                           |
| `reset-password-invalid-link`  | `/auth/reset-password`            | Link inválido ou expirado         |
| `home`                         | `/app`                            | Com sessão                        |
| `session-loading`              | `/app`                            | Verificando a sessão              |
| `session-error`                | `/app`                            | Falha ao verificar a sessão       |
| `not-found`                    | Qualquer rota pública inexistente | 404 público                       |
| `not-found-app`                | `/app/<rota inexistente>`         | 404 dentro da área privada        |

Os estados de envio, falha de rede e falha ao sair também recebem o novo visual, mas não exigem screenshot.

## O que fazer

**Processo de design**

- Carregar `frontend-design` antes de desenhar. O plano em `.plans/` registra a direção proposta (cores, tipografia, layout, princípios e o elemento marcante), a autocrítica pedida pela skill e o que mudou depois dela.
- Apresentar essa direção ao usuário e obter aprovação **antes** de alterar as telas.
- Ao final, revisar todos os arquivos de UI alterados com `web-design-guidelines` e registrar no ADR os achados, com a correção ou o motivo de não corrigir.

**Resultado visual**

- Uma identidade própria, ligada ao tema do produto: especialistas que trabalham com os dados da empresa. Um elemento marcante concentra a ousadia; o resto fica discreto.
- Todas as telas seguem a mesma escala de tipografia, espaçamento, cantos e sombras, definida em tokens e documentada.
- Cada tela tem uma única ação principal, visualmente mais forte que as demais.
- Links, ações secundárias, campos e mensagens de erro, sucesso e informação se distinguem sem depender só da cor.
- A marca e a identidade aparecem também em mobile, não só no painel de desktop.
- Estados de confirmação, erro, carregamento e 404 usam uma composição comum, com o próximo passo visível.
- A home acolhe a pessoa pelo nome e explica o que é o produto com base em `.docs/BUSINESS.md`, deixando claro o que ainda não está disponível.
- O cabeçalho privado identifica a pessoa e mantém o "Sign out" acessível.

**Componentes**

- Alertas, campos de formulário, campo de senha, marca e telas de estado são componentes únicos e reutilizados.
- O controle de senha é um botão operável por teclado, com nome acessível que indica a ação, e não apaga o valor digitado.

**Screenshots**

- Adicionar o servidor `playwright` ao `.mcp.json`, com versão fixa.
- Tirar os screenshots com o MCP do Playwright, em `.screenshots/`:
  - desktop (1440 × 900): `<nome>_before.png` e `<nome>_after.png`;
  - mobile (375 × 812): `<nome>-mobile_before.png` e `<nome>-mobile_after.png`.
- Capturar todos os `_before` antes da primeira alteração de UI.
- Usar os mesmos dados fictícios e o mesmo tamanho de tela no antes e no depois.
- Usar os screenshots durante o trabalho para criticar e ajustar o resultado, não só como registro final.

## O que não fazer

- Não alterar chamadas à API, validações, redirecionamentos, foco após erro nem o envio único do token de confirmação.
- Não alterar rotas, títulos `h1`, rótulos de campos, textos de botões e mensagens de erro ou sucesso existentes. Textos de apoio podem ser reescritos ou adicionados.
- Não enfraquecer nem remover testes para acomodar o visual.
- Não inventar depoimentos, clientes, números, métricas ou dados de uso.
- Não criar botões ou links para funcionalidades que não existem.
- Não usar cores hexadecimais soltas nos componentes; usar tokens.
- Não adicionar biblioteca de componentes concorrente do shadcn/ui nem carregar fontes ou imagens de serviços externos.
- Não usar dados reais, tokens válidos ou e-mails de pessoas reais nos screenshots.
- Não substituir o MCP do Playwright por outro meio de captura sem avisar o usuário.

## Critérios de aceite

| ID    | Critério verificável                                                                                                                                                                           | Como verificar                                                                                          |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| CA-01 | O plano contém a direção de design, a autocrítica e a aprovação do usuário, anterior à primeira alteração de tela                                                                              | Leitura do plano em `.plans/`                                                                           |
| CA-02 | O `.mcp.json` tem o servidor `playwright` com versão fixa, ele conecta, e o servidor `grafana` continua configurado                                                                            | `claude mcp list` e leitura do `.mcp.json`                                                              |
| CA-03 | Cada um dos 17 nomes da tabela tem os quatro arquivos em `.screenshots/` (68 no total), com o padrão de nome definido                                                                          | Listagem da pasta comparada com a tabela                                                                |
| CA-04 | Os arquivos `_before` mostram a UI atual, e cada par foi capturado com o mesmo estado e o mesmo tamanho de tela                                                                                | Comparação visual dos pares                                                                             |
| CA-05 | O usuário aprova o resultado final ao comparar os pares de screenshots                                                                                                                         | Validação manual do usuário                                                                             |
| CA-06 | Todo texto, inclusive links e estados de hover, tem contraste de pelo menos 4,5:1 (3:1 para texto grande); bordas de campos, ícones informativos e anéis de foco têm pelo menos 3:1            | Medição das combinações de cor, registrada em `.docs/DESIGN.md`                                         |
| CA-07 | Em 375, 768 e 1440 px de largura, nenhuma tela tem rolagem horizontal nem conteúdo cortado, inclusive com nome e e-mail longos                                                                 | Testes no Playwright para a rolagem e revisão visual                                                    |
| CA-08 | Só com o teclado é possível pular para o conteúdo, preencher e enviar cada formulário, alternar a senha e sair, com foco sempre visível                                                        | Teste no Playwright para o link de pular e o controle de senha; validação manual do restante            |
| CA-09 | Dado um campo de senha preenchido, quando a pessoa aciona o controle, então o texto fica visível, o nome acessível do botão muda e o valor é mantido; ao acionar de novo, volta a ficar oculto | Teste de componente no Vitest                                                                           |
| CA-10 | Com `prefers-reduced-motion: reduce`, nenhuma animação decorativa é executada                                                                                                                  | Emulação no Playwright                                                                                  |
| CA-11 | Os testes existentes passam sem mudança no comportamento verificado; só é permitido tornar um seletor mais específico (ex.: `exact: true` em "Password")                                       | `bun run test`, `bun run test:e2e` e diff dos testes                                                    |
| CA-12 | O bloco de alerta existe em um só componente, e nenhum componente do app usa cor hexadecimal solta                                                                                             | Busca por `bg-soft-blush` e por `#[0-9a-fA-F]{3,8}` nos `.tsx` de `apps/app/src`, exceto o SVG da marca |
| CA-13 | A marca aparece em todas as telas de `/auth/*` e `/app` em desktop e mobile, e o navegador mostra o favicon                                                                                    | Screenshots `_after` e validação manual                                                                 |
| CA-14 | A home não contém dados inventados nem ações sem destino, e indica o que ainda não está disponível                                                                                             | Revisão de `home-page.tsx` e do screenshot `home_after.png`                                             |
| CA-15 | O ADR lista os achados da revisão com `web-design-guidelines` e o desfecho de cada um                                                                                                          | Leitura do ADR                                                                                          |
| CA-16 | `DESIGN.md` e `DESIGN_SYSTEM.md` descrevem os tokens, a tipografia, a marca e os componentes que estão no código                                                                               | Comparação dos documentos com `index.css` e `components/`                                               |
| CA-17 | Lint, tipos e build passam sem erros                                                                                                                                                           | `bun run codes:fix`, `bun run lint`, `bun run types:check` e `bun run build`                            |

## Decisões e premissas

- **Decisão:** manter o tema claro e a paleta pastel de `DESIGN.md` como base, com liberdade para criar tons neutros e tons mais escuros da mesma família para texto, links e ação principal.
  - **Motivo:** a paleta é uma definição do projeto, e o pedido não a rejeita. O problema é usar tons claros onde é preciso contraste.
  - **Impacto se mudar:** uma paleta nova exige reescrever `DESIGN.md` e refazer a direção antes de implementar.
- **Decisão:** a tipografia pode mudar, desde que as fontes tenham licença aberta e sejam servidas pelo próprio app.
  - **Motivo:** a tipografia é parte central da identidade, e a skill `frontend-design` pede que ela seja uma escolha deliberada.
  - **Impacto se mudar:** se a Geist for obrigatória, a diferenciação dependerá mais de escala, peso e composição.
- **Decisão:** exigir aprovação da direção antes de implementar.
  - **Motivo:** "elegante" e "profissional" são avaliações do usuário; validar cedo evita refazer as telas.
  - **Impacto se mudar:** sem essa etapa, o risco de retrabalho passa para o CA-05.
- **Decisão:** versionar `.screenshots/` no git.
  - **Motivo:** os pares servem de evidência na revisão do PR e contêm só dados fictícios.
  - **Impacto se mudar:** basta incluir a pasta no `.gitignore`; as evidências ficam só na máquina local.
- **Decisão:** incluir o sufixo `-mobile` no nome da página, mantendo `_before` e `_after` no fim.
  - **Motivo:** preserva o padrão pedido e registra também a versão responsiva.
  - **Impacto se mudar:** só com desktop, seriam 34 arquivos, e a evidência de mobile ficaria restrita aos testes.
- **Decisão:** preservar os textos principais e usar maiúscula só no início da frase, mesmo que `web-design-guidelines` recomende Title Case.
  - **Motivo:** é o padrão atual do produto, coincide com a `frontend-design` e mantém os testes válidos.
  - **Impacto se mudar:** seria preciso alterar textos e testes de todas as telas.
- **Premissa:** o usuário aprovará o servidor MCP e reiniciará a sessão do Claude Code depois que o `.mcp.json` mudar.
  - **Motivo:** servidores de projeto precisam de aprovação e são carregados no início da sessão.
  - **Impacto se mudar:** sem o MCP ativo, os `_before` não podem ser capturados, e a alteração das telas não deve começar.

## Pontos em aberto

Nenhum bloqueante. A direção visual será decidida na aprovação prevista no CA-01.

## Resultado esperado

As oito telas e seus estados têm uma identidade única, legível e consistente em desktop, tablet e mobile, com o mesmo comportamento de hoje. A pasta `.screenshots/` permite comparar cada tela antes e depois, e a documentação de design descreve a base que as próximas telas devem seguir.
