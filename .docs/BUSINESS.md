# Negócio

## Visão do produto

Plataforma (chat-agents) para criar e gerenciar **agentes customizados** — os "experts" — especializados em uma área ou posição da empresa. Cada expert atua como um profissional daquele cargo, analisando dados reais da empresa para responder demandas e apoiar decisões.

Os nove experts disponíveis:

| Expert                    | Atuação                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------- |
| CEO                       | Estratégia, prioridades e visão geral                                                          |
| CTO                       | Tecnologia, arquitetura, segurança e time de engenharia                                        |
| CMO                       | Marca, posicionamento, aquisição e campanhas                                                   |
| CFO                       | Caixa, orçamento, margem, preço e risco financeiro                                             |
| COO                       | Processos, eficiência, capacidade e execução                                                   |
| CPO                       | Descoberta, roadmap, priorização e métricas de uso                                             |
| Sales Director            | Pipeline, processo de vendas, metas, negociação e previsão                                     |
| Customer Success Director | Adoção, saúde das contas, renovação e expansão em toda a base                                  |
| Customer Hero Director    | Atendimento, retenção e encantamento; assume casos críticos, como uma conta prestes a cancelar |

## Como funciona

A plataforma se conecta a fontes externas de dados (conectores) para puxar informações da empresa. Com esses dados como contexto, os experts realizam seus trabalhos conforme a demanda/pedido do usuário.

Conexões disponíveis: arquivos PDF, TXT, Markdown, JPG, PNG, MP3 e MP4, e páginas públicas da web por URL.

Conectores previstos (exemplos, não exaustivo):

- Notion
- Google Drive
- Confluence
- Jira
- Linear
- ClickUp
- Google Docs
- Google Sheets
- Outros conectores sob demanda

## Conceitos-chave

| Conceito        | Descrição                                                                |
| --------------- | ------------------------------------------------------------------------ |
| Expert / agente | Agente customizado especializado em um cargo/área da empresa             |
| Conector        | Integração com fonte externa de dados (ex.: Notion, Google Drive)        |
| Fonte de dados  | Documento/registro importado por um conector (ex.: PDF, página, arquivo) |
| Demanda         | Pedido do usuário executado por um expert usando o contexto disponível   |

Regras em vigor:

- Fontes e conversas pertencem a uma pessoa. Ninguém vê nem pesquisa as de outra.
- O mesmo conteúdo enviado de novo pela mesma pessoa reutiliza a fonte existente, sem novo processamento. Uma URL já importada não é baixada de novo; para atualizá-la, a pessoa a remove e adiciona outra vez.
- Com fontes anexadas (até cinco), a conversa usa só elas; sem anexos, usa todas as prontas.
- O expert cita as fontes que usou e diz quando não tem o dado.

## Status

Autenticação e chat com os nove experts estão implementados (spec `014`). Integrações com Notion, Google Drive e semelhantes ainda não existem. Ver [ARCHITECTURE.md](./ARCHITECTURE.md).

## Pontos em aberto (a definir)

- Modelo de tenancy/workspaces e permissões.
- Quais integrações externas virão primeiro e seus requisitos de autenticação.
- Se as fontes poderão ser compartilhadas por uma empresa ou restritas a alguns experts.
- Modelo de cobrança/monetização.
