# ADR 0017 — Experts em chat com conexões de dados

- **Data:** 2026-12-30
- **Status:** aceito
- **Spec relacionada:** `./.specs/014-expert-agents.md`

## Contexto

O produto precisava dos primeiros experts: nove cargos que respondem em chat com base em arquivos e páginas da própria pessoa. O pedido fixou a base LangChain.js, LangGraph, LangSmith e Weaviate, a preferência por modelos Claude e a execução em Docker, com serviços externos só para IA. O LangSmith self-hosted e o servidor de produção do LangGraph exigem licença; o usuário escolheu o LangSmith na nuvem.

## Decisão

1. **Três slices:** `experts`, `sources` e `chat`. Modelos e provedores ficam em `shared/ai`.
2. **Um grafo LangGraph** (`retrieve → respond → generateMedia`) para os nove experts, com `expertId` como parâmetro, executado dentro da API. O servidor LangGraph de desenvolvimento, em Docker, serve só ao Studio.
3. **Conversas em tabelas próprias,** sem o checkpointer do LangGraph. Respostas em curso ficam em memória; o estado final vai ao PostgreSQL.
4. **SSE com reabertura:** cada conexão recebe um `snapshot` e depois os trechos. Fechar a página não interrompe a resposta.
5. **Um tenant do Weaviate por pessoa,** mais o filtro pelos ids de fontes prontas vindos do PostgreSQL.
6. **Deduplicação por índice único** `(user_id, content_key)`, com o hash do conteúdo ou a URL normalizada.
7. **URL baixada na requisição,** só de endereços públicos, com nova checagem a cada redirecionamento e conexão presa ao IP verificado.
8. **Tracing explícito só no grafo.** O implícito das bibliotecas é desligado, para que imagens lidas na extração não cheguem ao LangSmith.
9. **Modelos:** `claude-haiku-5-5` no chat e na leitura de imagens, `text-embedding-3-small`, `gpt-image-2`, `gemini-omni-1.2-flash` e `gemini-3.8-flash`. Todos, menos o de embeddings, mudam por variável de ambiente.
10. **Loaders próprios** para PDF, HTML, imagem e mídia, no contrato `BaseDocumentLoader` e escolhidos pelo `DirectoryLoader`, porque o `@langchain/community` não é mais mantido.
11. **Avaliações pelo LangSmith** com `bun run evals`, no mesmo grafo e com a busca substituída por documentos fictícios versionados.

## Alternativas consideradas

- **Agent Server do LangGraph em produção:** exige licença e Redis e levaria sessão e isolamento para um segundo serviço.
- **Um grafo por expert:** nove cópias que só mudariam nas instruções.
- **Fila externa para respostas e extração:** permitiria várias instâncias, mas acrescenta um serviço que uma única API local não precisa.
- **WebSocket:** o fluxo é de mão única; SSE atravessa o proxy do Vite e reconecta sozinho.
- **Filtro por `userId` em uma partição só do Weaviate:** um filtro esquecido exporia dados de outra pessoa.
- **`gpt-4o-mini` no chat:** atende ao pedido e continua disponível por variável, mas o pedido prioriza o Claude.

## Revisão com `web-design-guidelines`

| Achado                                        | Desfecho                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------ |
| A barra fixa podia cobrir o elemento com foco | Corrigido com `scroll-padding-bottom` e coberto por E2E                        |
| Painel sem `overscroll-behavior`              | Corrigido: `contain`                                                           |
| Rodapé sem área segura                        | Corrigido: `env(safe-area-inset-bottom)`                                       |
| Exclusão de fonte                             | Pede confirmação no próprio item                                               |
| Expert escolhido na URL                       | Adotado na home (`?expert=`)                                                   |
| Imagens geradas sem `width` e `height`        | Não adotado: as dimensões não são conhecidas; a página acompanha o crescimento |
| Aviso ao sair com texto não enviado           | Não adotado: fora da spec                                                      |
| Title Case e apóstrofos curvos                | Não adotado: mantém a regra do ADR 0016                                        |

## Consequências

- **Positivas:** cada camada é testável sem rede; trocar de provedor é configuração; os dados de cada pessoa ficam separados no banco e nos vetores.
- **Negativas e riscos:**
  - A API supõe **uma única instância**. Outra, ligada ao mesmo banco, marca como interrompido o que a primeira tiver em andamento ao iniciar. Isso inclui o `load:test` e o `stack:up` junto do `bun run dev`.
  - Uma interrupção da API perde a resposta em curso; a pessoa pode tentar de novo.
  - O `gpt-image-2` tem desligamento anunciado para 2027-02-10. Antes disso, é preciso testar um sucessor em `IMAGE_MODEL`.
  - Perguntas e trechos de fontes saem da máquina para os provedores e, se ligado, para o LangSmith.
  - **Validado com a OpenAI real:** chat com `gpt-4o-mini`, embeddings, leitura de imagem, `gpt-image-2` e os 56 casos de avaliação, com `gpt-4o` como juiz e sem registro no LangSmith. As médias ficaram entre 0,94 e 1,00.
  - **Ainda não validado, por falta de chaves:** Claude (o modelo padrão), Gemini (áudio, vídeo e geração de vídeo), LangSmith e Studio.
  - Com `gpt-4o-mini`, uma pergunta em inglês depois de mensagens em português às vezes é respondida em português. Repetir a regra de idioma depois da pergunta piorou o resultado; só a regra de citação é repetida.
- **Impacto operacional:** novo serviço Weaviate no `infra:up`; `stack:up` sobe o projeto inteiro em Docker; o Vitest da API passa a usar no máximo quatro workers, porque um por CPU esgotava a memória com as novas bibliotecas.
