# Plano de Implementação — Experts em chat com conexões de dados

- **Spec:** `./.specs/014-expert-agents.md`
- **Data:** 2026-12-30
- **Status:** concluído; validado com a OpenAI real; Claude, Gemini e LangSmith pendentes de chaves

## Resumo

Entregar nove experts em um chat com streaming, apoiados em fontes da própria pessoa (arquivos e URLs) indexadas no Weaviate, com geração de imagem e vídeo a pedido, LangSmith opcional e o projeto inteiro em Docker.

## Contexto e premissas

- A spec foi auditada com a `feature-concept`; não há lacuna bloqueante.
- O `.env` local não tem chaves de Anthropic, OpenAI, Gemini nem LangSmith. Tudo é testado com provedores falsos; os critérios que exigem serviço real ficam pendentes no relatório.
- `gpt-image-2` tem desligamento anunciado para 2027-02-10. O padrão pedido foi mantido e é trocável por `IMAGE_MODEL`.
- As portas 3000 e 5173 podem estar ocupadas pelo `bun run dev`; as portas publicadas pelo Compose são parametrizáveis.

## Decisões arquiteturais

Todas em `./.adrs/0017-expert-agents.md`.

| ID    | Decisão                                                                              | Alternativas consideradas               | Consequências                                                                 |
| ----- | ------------------------------------------------------------------------------------ | --------------------------------------- | ----------------------------------------------------------------------------- |
| DA-01 | Três slices: `experts`, `sources` e `chat`; provedores e modelos em `shared/ai`      | Um módulo por expert; um módulo único   | `chat` depende só do `domain` das outras duas                                 |
| DA-02 | Um grafo LangGraph com `expertId` como parâmetro, executado dentro da API            | Agent Server; um grafo por expert       | Sessão e isolamento em um lugar; o servidor LangGraph só atende o Studio      |
| DA-03 | Respostas em andamento em memória, com o estado final no PostgreSQL                  | Redis; fila externa                     | Supõe um único processo da API; reinício marca a resposta como interrompida   |
| DA-04 | Um tenant do Weaviate por pessoa, mais filtro pelos ids `ready` vindos do PostgreSQL | Filtro por `userId` na mesma partição   | Uma busca nunca alcança dados de outra pessoa; remover a conta apaga o tenant |
| DA-05 | Deduplicação por índice único `(user_id, content_key)`                               | Consulta antes de inserir               | Envios simultâneos resultam em uma fonte e um processamento                   |
| DA-06 | URL baixada na requisição e guardada como HTML; a extração segue assíncrona          | Baixar no processamento                 | URL recusada não cria fonte; a extração usa o mesmo caminho dos arquivos      |
| DA-07 | Tracing do LangSmith ligado explicitamente só no grafo                               | Variável global lida pelas bibliotecas  | Imagens e áudios lidos na extração não vão para o LangSmith                   |
| DA-08 | SSE com reabertura: `snapshot`, depois `delta`, `media` e `done`                     | WebSocket; streaming no corpo do `POST` | Recarregar a página retoma a resposta em curso                                |

## Desenho

**Endpoints** (todos com `SessionGuard`):

- `GET /experts`
- `GET /sources`, `POST /sources/files`, `POST /sources/urls`, `POST /sources/:id/retry`, `DELETE /sources/:id`
- `POST /chats`, `GET /chats/:id`, `POST /chats/:id/messages`, `GET /chats/:id/stream`, `POST /chats/:id/stop`, `POST /chats/:id/retry`, `GET /media/:id`

**Tabelas:** `sources`, `conversations`, `conversation_sources`, `messages` e `media`, todas apagadas em cascata com a conta.

**Grafo:** `retrieve → respond → generateMedia`.

**UI.** Assunto: uma reunião com um conselho. O elemento marcante continua sendo a mesa redonda da spec 013: na conversa vazia ela ganha nove assentos, e o escolhido fica em destaque. Todo o resto é discreto: conversa em coluna única, resposta sem balão, com o nome e a cor do expert; pergunta da pessoa em superfície neutra; compositor fixo no rodapé.

```
| Brand                     Ada  Sign out |
|        [mesa com 9 assentos]               |
|        Welcome, Ada                        |
|        CFO: Cash, budget, ...              |
|        sugestão / sugestão                 |
|        sugestão / sugestão            (+)  |
| [Expert v] [ textarea            ] [Send]  |
```

Autocrítica: a primeira ideia, uma grade de nove cartões de expert, é o padrão genérico e duplicaria o seletor. Foi descartada em favor da mesa, que já é a identidade do produto.

## Estratégia de testes

- **Fronteiras:** HTTP da API com PGlite, armazenamento em pasta temporária, `ChunkStore` em memória e modelo falso; `ChunkStore` real em comando próprio; componentes com `fetch` e `EventSource` falsos; Playwright com a API simulada.
- **Sem rede:** `vitest` e Playwright rodam com as chaves vazias e o tracing desligado.

## Tarefas (fatias verticais)

- [x] **T1 — Experts e chat na API** (CA-01 a CA-07, CA-30, CA-31)
- [x] **T2 — Fontes na API** (CA-17 a CA-25)
- [x] **T3 — Busca e citações no grafo** (CA-08, CA-21, CA-26)
- [x] **T4 — Geração de imagem e vídeo** (CA-27 a CA-29)
- [x] **T5 — Home, chat e conexões no app** (CA-05, CA-06, CA-07, CA-09 a CA-16, CA-25)
- [x] **T6 — LangSmith, avaliações e Studio** (CA-08, CA-26, CA-28, CA-32 a CA-34) — código e testes prontos; avaliações executadas com a OpenAI, sem registro no LangSmith; tracing real e Studio pendentes de chaves
- [x] **T7 — Docker e comandos** (CA-03, CA-35, CA-36, CA-39, CA-40)
- [x] **T8 — Observabilidade e carga** (CA-37, CA-42)
- [x] **T9 — Documentação, ADR e QA final** (CA-38, CA-41)

## Rastreabilidade dos critérios de aceite

| Critério                   | Tarefa | Verificação                                                            |
| -------------------------- | ------ | ---------------------------------------------------------------------- |
| CA-01, CA-02               | T1, T2 | Integração da API                                                      |
| CA-03                      | T1, T7 | Integração e stack em Docker com provedor falso                        |
| CA-04, CA-06, CA-07, CA-31 | T1     | Integração com modelo falso                                            |
| CA-05                      | T1, T5 | Integração, componente e Playwright                                    |
| CA-08, CA-21               | T3     | Integração; avaliações com `gpt-4o-mini`; Claude pendente              |
| CA-09 a CA-15              | T5     | Componente e Playwright                                                |
| CA-16                      | T5     | Medição registrada em `DESIGN.md`                                      |
| CA-17                      | T2     | Integração com leitores falsos; smoke real com OpenAI; Gemini pendente |
| CA-18, CA-19, CA-22 a 25   | T2     | Integração                                                             |
| CA-20                      | T2     | `bun run test:weaviate`                                                |
| CA-26, CA-28, CA-33        | T6     | Casos executados com a OpenAI; registro no LangSmith pendente          |
| CA-27, CA-29               | T4     | Integração com provedor falso; imagem real gerada; vídeo pendente      |
| CA-30                      | T1     | Teste da fábrica de modelos                                            |
| CA-32, CA-34               | T6     | Teste do tracing; validação no LangSmith pendente de chave             |
| CA-35, CA-36, CA-39, CA-40 | T7     | Execução dos comandos, `docker compose config` e `docker compose ps`   |
| CA-37                      | T8     | Teste com exportador em memória                                        |
| CA-38, CA-41               | T9     | Gate de `.docs/QA.md`                                                  |
| CA-42                      | T8     | `bun run load:test smoke`                                              |

## Bibliotecas a instalar

- **API:** `@langchain/{core,langgraph,anthropic,openai,classic,textsplitters,weaviate}` e `langsmith` (stack pedida); `weaviate-client`, `openai` e `@google/genai` (clientes oficiais); `unpdf` (texto de PDF), `cheerio` (texto de HTML), `undici` e `ipaddr.js` (download de URL sem alcançar a rede interna), `music-metadata` (duração de áudio e vídeo). Dev: `@langchain/langgraph-cli` e `@types/multer`.
- **App:** `react-markdown` e `remark-gfm`.

## QA e verificação manual

- `bun run codes:fix`, `lint`, `types:check`, `build`, `test`, `test:e2e`, `test:weaviate` e `node .claude/skills/refactor-slices/scripts/check-slices.mjs`.
- `bun run stack:up` com portas alternativas e provedor falso; `bun run load:test smoke`.
- Capturas da home em 1440×900 e 375×812, antes e depois.

## Riscos e pontos em aberto

- Sem as chaves da Anthropic, do Gemini e do LangSmith, o modelo padrão, o áudio, o vídeo, o tracing e o Studio não podem ser comprovados.
- O processamento em memória não escala para mais de uma instância da API.
