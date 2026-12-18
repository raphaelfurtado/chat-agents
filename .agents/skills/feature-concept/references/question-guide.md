# Guia de perguntas — feature-concept

Use como checklist mental, não como roteiro rígido. Pergunte apenas o que ainda não está claro no repositório, na spec ou na conversa. Priorize primeiro as perguntas que mais mudam a solução.

## 1. Problema e valor

- Qual dor concreta ou oportunidade motivou o pedido?
- Quem é o usuário/ator e em que contexto ele usa isso?
- Como é o fluxo hoje (manual ou inexistente) e o que muda depois?
- Como saberemos que deu certo? Qual métrica ou comportamento observável?
- Qual o custo de não fazer isso agora?

## 2. Escopo

- O que obrigatoriamente precisa existir nesta entrega?
- O que explicitamente **não** faz parte agora (e pode virar tarefa futura)?
- Existe uma versão mínima que já entrega valor?
- Há dependências de outras features, dados ou times?

## 3. Fluxos e casos de borda

- Qual o caminho feliz passo a passo, da ótica do usuário/sistema?
- Quais caminhos alternativos existem (sem dados, dado inválido, permissão negada, timeout, duplicidade, concorrência)?
- O que deve acontecer em cada erro: mensagem, retry, rollback, estado parcial?
- Existem limites de volume, paginação, tempo ou idempotência?
- O que acontece na primeira vez do usuário vs. uso recorrente?

## 4. Dados, segurança e integrações

- Quais entidades, campos e relações precisam existir? O que é obrigatório/único?
- Quem pode ver/criar/editar/excluir cada dado (papéis e permissões/RLS)?
- Há dados sensíveis ou requisitos de privacidade/auditoria?
- Quais sistemas externos são integrados? Autenticação, rate limits, falhas, sincronização?
- Retenção, histórico e migração de dados já existentes?

## 5. UI/UX e design

- Quais telas/estados são necessários (vazio, carregando, erro, sucesso)?
- Existe referência visual ou padrão no produto? Lembre: tema claro, paleta pastel de `DESIGN.md`, base shadcn/Tailwind planejada.
- Como fica em mobile/tablet/desktop e para teclado/leitores de tela?
- Há textos, nomenclatura ou microcopy já definidos?

## 6. Critérios de aceite e verificação

- Quais comportamentos precisam ser verdadeiros para considerar a feature concluída?
- Como cada critério será verificado (teste unitário/integração/E2E, validação manual)?
- Quais são os "não pode falhar" (caminhos críticos)?
- Que tipo de teste/ferramenta existe hoje no repo? (Ver `QA.md`: testes podem ainda não estar configurados.)

## 7. Arquitetura, observabilidade e entrega

- Isso cruza domínios existentes? Quais camadas/vertical slices serão afetadas?
- Precisa de decisão arquitetural registrável em ADR? Há trade-offs relevantes?
- O que deve ser logado/medido para investigar problemas depois (O11y)?
- Precisa de feature flag, migração gradual ou rollback?
- Há impacto em performance, custo ou limites de infraestrutura?

## Técnicas de aprofundamento

- **Exemplo concreto:** peça um caso real de entrada e a saída esperada antes de aceitar uma descrição abstrata.
- **Cinco porquês:** diante de uma solução pedida, pergunte "por quê" até chegar ao problema de origem.
- **Inversão:** "o que faria essa feature fracassar?" e "o que não pode acontecer de jeito nenhum?".
- **Fronteira:** "isso precisa ser decidido agora ou pode ficar para depois sem custo?".
- **Trade-off explícito:** quando o usuário escolher uma opção, registre o que está abrindo mão.
