# Negócio

## Visão do produto

Plataforma (chat-agents) para criar e gerenciar **agentes customizados** — os "experts" — especializados em uma área ou posição da empresa. Cada expert atua como um profissional daquele cargo, analisando dados reais da empresa para responder demandas e apoiar decisões.

Exemplos de experts:

- **CEO expert**: visão/atuação de CEO — estratégia, visão geral do negócio.
- **CMO expert**: visão/atuação de CMO — marketing.
- **CTO expert**: visão/atuação de CTO — tecnologia.

## Como funciona

A plataforma se conecta a fontes externas de dados (conectores) para puxar informações da empresa. Com esses dados como contexto, os experts realizam seus trabalhos conforme a demanda/pedido do usuário.

Conectores previstos (exemplos, não exaustivo):

- Notion
- Google Drive
- PDF
- Markdown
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

> Os nomes acima são conceituais: ainda não há modelo de dados ou código de domínio implementado.

## Status

Projeto em fase inicial. A fundação técnica está implementada (apps `api` e `app`, ferramental de lint/format/tipos, testes, hooks e infra local); ainda não há implementação de produto. Ver [ARCHITECTURE.md](./ARCHITECTURE.md).

## Pontos em aberto (a definir)

- Modelo de tenancy/workspaces e permissões.
- Quais conectores serão implementados primeiro e seus requisitos de autenticação.
- Como o contexto recuperado dos conectores é isolado por expert/empresa.
- Modelo de cobrança/monetização.
