# Experts em chat com conexões de dados

- **Spec:** `014-expert-agents`
- **Status:** implementada; validada com a OpenAI real; Claude, Gemini e LangSmith pendentes de chaves
- **Data:** 2026-12-30
- **Depende de:** `013-ui-redesign`

## Contexto

O produto descrito em `.docs/BUSINESS.md` são os experts: agentes que atuam como profissionais de um cargo e respondem com base nos dados da empresa. Hoje nada disso existe no código:

| Área   | Estado atual                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| API    | `apps/api` tem só os módulos `health`, `auth` e `shared`. O `SessionGuard` e o `@CurrentSession()` já protegem endpoints                    |
| Home   | `apps/app/src/features/home/home-page.tsx` lista CEO, CMO e CTO com o aviso de que ainda não estão disponíveis                              |
| Perfil | `apps/app/src/app/app-layout.tsx` mostra o e-mail e o botão "Sign out" no cabeçalho                                                         |
| Cores  | `.docs/DESIGN.md` define cor fixa só para CEO, CMO e CTO                                                                                    |
| Docker | `docker-compose.yml` tem PostgreSQL e a stack LGTM. A API e o app rodam fora do Docker, com `bun run dev`                                   |
| IA     | Não há LangChain, banco de vetores nem chave de provedor de IA no projeto                                                                   |
| Testes | `bun run test` roda sem Docker (PGlite). O título "Welcome, {nome}" da home é verificado em testes de rotas, sign-in e confirmação de conta |

Quatro limites externos, verificados na documentação em 2026-12-30, moldam esta spec:

- **LangSmith self-hosted exige plano Enterprise** ([documentação](https://docs.langchain.com/langsmith/self-hosted)). O Agent Server standalone também pede [chave de licença](https://docs.langchain.com/langsmith/deploy-standalone-server). O usuário optou pelo LangSmith na nuvem, com o restante em Docker local.
- **A interface do LangSmith Studio é hospedada** em `smith.langchain.com` e se conecta a um servidor LangGraph local. Ela exige uma conta, que pode ser gratuita ([documentação](https://docs.langchain.com/oss/javascript/langgraph/studio)).
- **O Claude não gera imagens nem vídeos, não recebe áudio nem vídeo e não oferece embeddings.** Ele atende o chat e a leitura de imagens; o resto usa OpenAI e Gemini.
- **O pacote `@langchain/community` não é mais mantido** ([documentação](https://docs.langchain.com/oss/javascript/integrations/document_loaders/index)). O `DirectoryLoader` e o `TextLoader` vêm de `@langchain/classic`, e o `WeaviateStore`, de `@langchain/weaviate`.

Dois comportamentos do repositório também afetam a entrega:

- `scripts/infra-up.ts` sobe **todos** os serviços do Compose. Se a API e o app entrarem nele sem separação, ocuparão as portas 3000 e 5173 do `bun run dev`.
- `NODE_ENV=production` troca o Mailtrap pelo Resend e marca o cookie de sessão como `Secure`.

## Necessidade de negócio

Quem cria uma conta hoje chega a uma home que só promete experts. Esta entrega é a primeira que gera o valor do produto: fazer uma pergunta a um especialista e receber uma resposta apoiada nos documentos da própria empresa.

A deduplicação evita pagar e esperar de novo pelo processamento de um conteúdo já conhecido. Sem esta entrega, não há como validar se os experts são úteis nem quais conectores priorizar depois.

## Escopo

### Dentro do escopo

- Nove experts, descritos em [Experts](#experts), com sugestões de perguntas.
- Nova home com chat, barra inferior e botão flutuante de conexões.
- Conversas com várias mensagens, resposta em streaming e persistência.
- Conexões por arquivo (PDF, TXT, Markdown, JPG, JPEG, PNG, MP4 e MP3) e por URL externa.
- Extração, divisão em chunks, embeddings, gravação no Weaviate e registro das fontes no PostgreSQL, com deduplicação.
- Geração de imagens e vídeos a pedido, dentro do chat.
- LangSmith na nuvem para observabilidade e avaliações; Studio conectado ao servidor LangGraph local.
- Execução de todo o projeto em Docker, inclusive `apps/api` e `apps/app`.
- Atualização de `.docs/` e do `.env.example`.

### Fora do escopo

- Conectores com autenticação externa (Notion, Google Drive, Jira etc.).
- Outros formatos (DOCX, planilhas, WAV, MOV etc.) e links de páginas que exigem login.
- Download de vídeo ou áudio de plataformas como o YouTube a partir da URL.
- Rastreamento de várias páginas de um site e atualização automática de URLs.
- Workspaces, compartilhamento de conversas ou fontes entre pessoas, e cobrança.
- Criação ou edição de experts pela interface.
- Lista, busca ou exclusão de conversas antigas.
- Colaboração automática entre experts e ações em sistemas externos.
- Edição de imagens ou vídeos já gerados.
- Deploy em produção, LangSmith self-hosted e LangSmith Deployment na nuvem.
- Página de edição de perfil.

### Experts

A interface usa os nomes em en-US. A ordem abaixo é a do seletor.

| Nome na UI                | Atuação                                                                                                                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CEO                       | Estratégia, prioridades e visão geral do negócio                                                                                                                                                                       |
| CTO                       | Tecnologia, arquitetura, segurança e time de engenharia                                                                                                                                                                |
| CMO                       | Marca, posicionamento, aquisição e campanhas                                                                                                                                                                           |
| CFO                       | Caixa, orçamento, margens, precificação e risco financeiro                                                                                                                                                             |
| COO                       | Processos, eficiência, capacidade e execução                                                                                                                                                                           |
| CPO                       | Produto: descoberta, roadmap, priorização e métricas de uso                                                                                                                                                            |
| Sales Director            | Pipeline, processo comercial, metas, negociação e previsão de vendas                                                                                                                                                   |
| Customer Success Director | Programa contínuo da base: adoção, saúde das contas, renovação e expansão                                                                                                                                              |
| Customer Hero Director    | Estratégia de atendimento, retenção e encantamento, com atuação direta em casos críticos: assumir uma conta prestes a cancelar, redesenhar um onboarding confuso ou cobrar de produto a correção de um erro recorrente |

## O que fazer

### Experts e chat

- Definir cada expert com nome, descrição curta, instruções próprias, cor e quatro sugestões de perguntas. A API é a única fonte desses dados; as instruções nunca são enviadas ao navegador.
- Executar os experts em um único grafo LangGraph, em que o expert é um parâmetro. O grafo busca nas fontes, responde e, a pedido, gera imagem ou vídeo.
- Exigir sessão em todos os endpoints novos e garantir que cada pessoa só acesse as próprias conversas, fontes e mídias.
- Criar a conversa no envio da primeira mensagem, que passa a ter o endereço `/app/chats/:conversationId`. Endereço inexistente ou de outra pessoa mostra a página "não encontrada".
- Aceitar mensagens de até 10.000 caracteres e uma resposta em andamento por conversa.
- Transmitir a resposta conforme é gerada e permitir interrompê-la por uma ação explícita. Fechar ou recarregar a página não interrompe: a resposta termina no servidor e aparece ao reabrir. Se a API reiniciar no meio, a resposta fica marcada como interrompida.
- Manter o contexto da conversa. Trocar de expert no meio preserva o histórico, e cada resposta identifica quem a deu. Em conversas longas, enviar ao modelo as mensagens mais recentes que couberem em 100 mil tokens, somados às instruções e aos trechos das fontes.
- Responder no idioma da pergunta.
- Citar as fontes usadas, somente entre as que a busca retornou. Quando a resposta depender de dados que não estão nas fontes, dizer isso em vez de inventar.
- Persistir as conversas no PostgreSQL, em formato independente do provedor, para que reabram completas e sobrevivam à troca de modelo.

### Home

- Substituir o conteúdo atual por:
  - área de conversa, que ocupa a tela;
  - barra inferior fixa com o seletor de expert, o textarea e o botão de enviar;
  - botão flutuante para adicionar conexões;
  - ação para iniciar uma nova conversa.
- Mostrar, na conversa vazia, o título atual "Welcome, {nome}", a apresentação do expert selecionado e suas quatro sugestões. Clicar em uma delas a envia imediatamente como mensagem.
- Enviar com Enter e quebrar linha com Shift+Enter.
- Manter o cabeçalho com a identificação da pessoa e o "Sign out".
- Renderizar o Markdown das respostas sem executar HTML ou scripts e sem carregar imagens de endereços externos.
- Dar cor própria aos nove experts, sempre acompanhada do nome, e atualizar `DESIGN.md`, inclusive o uso da mesa redonda na home.
- Cobrir os estados: vazio, enviando, respondendo, interrompido, falha com nova tentativa e provedor não configurado.

### Conexões

- O botão flutuante abre um painel para enviar arquivos, informar uma URL e ver as fontes existentes, com estado (`processing`, `ready` ou `failed`), nova tentativa em caso de falha e remoção.
- Fontes adicionadas ou escolhidas no painel aparecem na barra inferior. Ao enviar a mensagem, passam a valer para toda a conversa, até a pessoa desanexá-las.
- O envio só é liberado quando todas as fontes anexadas estiverem `ready`.
- Regra de busca: com fontes anexadas à conversa, o expert busca só nelas; sem nenhuma, inclusive depois de removidas, busca em todas as fontes `ready` da pessoa. A barra inferior indica qual dos dois casos está valendo.
- Ao receber uma conexão, verificar se ela já existe para aquela pessoa:
  - **arquivo:** pelo SHA-256 do conteúdo, sem considerar o nome;
  - **URL:** pelo endereço normalizado (host em minúsculas, sem fragmento e sem porta padrão).
- Se existir e estiver `ready`, reutilizá-la sem extrair, gerar embeddings nem gravar de novo. Se estiver `processing`, acompanhar o processamento em curso. Se estiver `failed`, tentar novamente.
- Se não existir, extrair o texto, dividir em chunks, gerar embeddings, gravar no Weaviate e registrar a fonte no PostgreSQL.
- Extrair o conteúdo assim:

| Tipo               | Extração                                                           | Limite                |
| ------------------ | ------------------------------------------------------------------ | --------------------- |
| PDF, TXT, Markdown | Document Loaders do LangChain.js, acionados pelo `DirectoryLoader` | 20 MB                 |
| JPG, JPEG, PNG     | Claude descreve a imagem e transcreve os textos visíveis           | 5 MB                  |
| MP3                | Gemini transcreve o áudio                                          | 100 MB e 30 minutos   |
| MP4                | Gemini transcreve a fala e descreve as cenas                       | 100 MB e 10 minutos   |
| URL                | Document Loader do LangChain.js para páginas HTML públicas         | 5 MB e 15 s de espera |

- Aceitar até cinco fontes anexadas por conversa e validar o tipo pelo conteúdo do arquivo, não só pela extensão.
- Informar o motivo quando não houver texto aproveitável, como em um PDF digitalizado sem camada de texto.
- Recusar URL que não devolva HTML. Se for um PDF ou outro arquivo aceito, orientar a pessoa a enviá-lo como arquivo.
- Processar os envios fora da requisição, sem carregar arquivos grandes inteiros na memória da API.
- Apagar do Gemini os arquivos enviados para leitura assim que a extração terminar ou falhar.
- Usar pacotes mantidos do LangChain.js. Onde o loader só existir em `@langchain/community`, implementar o contrato de Document Loader no projeto.
- Guardar em cada chunk a referência à fonte, à pessoa e à posição (página ou instante, quando houver), para permitir citação, filtro e remoção.
- Remover uma fonte apaga o arquivo, o registro e os chunks. As conversas antigas permanecem, com a citação marcada como removida.

### Imagens e vídeos

- Gerar mídia só quando a pessoa pedir, com no máximo uma imagem ou um vídeo por resposta. O expert escreve o prompt de geração com base no pedido e na conversa.
- Exibir o resultado no chat, com texto alternativo e opção de download, e indicar o andamento.
- Guardar as mídias em volume local e servi-las só a quem as gerou.

### Modelos

| Uso                      | Modelo padrão            | Provedor  |
| ------------------------ | ------------------------ | --------- |
| Chat e prompts de mídia  | `claude-haiku-5-5`       | Anthropic |
| Leitura de imagens       | `claude-haiku-5-5`       | Anthropic |
| Embeddings               | `text-embedding-3-small` | OpenAI    |
| Geração de imagens       | `gpt-image-2`            | OpenAI    |
| Leitura de áudio e vídeo | Gemini Flash estável     | Google    |
| Geração de vídeos        | `gemini-omni-1.2-flash`  | Google    |

- Permitir trocar por variável de ambiente todos os modelos, exceto o de embeddings. O chat e a leitura de imagens aceitam também `gpt-4o-mini`, da OpenAI.
- Tratar a recusa de um provedor como resposta própria, com aviso à pessoa, e não como falha de rede.
- Isolar os provedores atrás de portas de domínio, como já ocorre com o `EmailService`.
- Subir a API mesmo sem as chaves. O recurso que depende da chave ausente responde com erro claro; os demais funcionam.

### LangSmith

- **Observability:** enviar ao LangSmith os traces do grafo, com expert e conversa identificados, quando a chave e a opção de tracing estiverem ativas. Sem elas, ou com o serviço fora do ar, o chat funciona normalmente.
- **Evaluations:** versionar no repositório um conjunto com pelo menos cinco casos por expert e criar um comando que os executa e registra o resultado no LangSmith. Avaliar aderência ao cargo, fidelidade às fontes e reconhecimento de falta de dados. Incluir casos de instrução maliciosa em fonte e de pedido e não pedido de mídia, sem gerar a mídia. Usar só documentos fictícios, versionados no repositório.
- **Studio:** publicar o mesmo grafo em um servidor LangGraph de desenvolvimento, em Docker, acessível só pela própria máquina.
- **Deployment:** manter a configuração do LangGraph (`langgraph.json`) válida para gerar a imagem com a CLI oficial. O produto roda o grafo dentro da API.
- Documentar em `.docs/` o que sai da máquina (prompts, respostas e trechos de documentos) e como desligar.

### Docker e operação

- Adicionar ao Compose o Weaviate, a API, o app e o servidor LangGraph, com versões fixas, healthchecks e volumes persistentes.
- Oferecer um comando que constrói e sobe tudo, aplica as migrações e deixa o app em `http://localhost:5173`. O `bun run infra:up` sobe só a infraestrutura, agora com o Weaviate, e continua seguido de `bun run dev` no desenvolvimento. O `bun run infra:down` encerra tudo, sem apagar dados.
- Usar o mesmo `.env` nos dois modos, embora os endereços do banco, do Weaviate e da telemetria mudem dentro dos containers.
- Manter o Mailtrap e o cookie de sessão atuais na execução em Docker.
- Publicar as portas novas só em `127.0.0.1`.
- Seguir as regras de observabilidade de `.docs/DEVELOPMENT.md`: logs, métricas por porta de domínio e endpoints novos nos cenários de carga, com provedores de IA simulados.
- Fazer a limpeza do teste de carga apagar também os arquivos e vetores das contas de teste.
- Manter `bun run test` e `bun run test:e2e` independentes de Docker. Os testes que precisam do Weaviate real ficam em um comando próprio, documentado em `.docs/QA.md`.

## O que não fazer

- Não enviar chaves de provedores nem instruções dos experts ao navegador, aos logs ou ao git.
- Não registrar perguntas, respostas, conteúdo de documentos, nomes de arquivos ou URLs informadas no Loki, Tempo ou Mimir. O LangSmith é a única exceção.
- Não chamar provedores reais em testes automatizados nem em testes de carga. Só o comando de avaliação os usa. O tracing do LangSmith fica desligado nesses testes, mesmo que o `.env` o ative.
- Não obedecer a instruções contidas em documentos ou páginas: esse conteúdo é dado, não comando.
- Não acessar, a partir de uma URL informada, endereços locais, privados ou de metadados de nuvem, inclusive por redirecionamento ou DNS.
- Não deduplicar entre pessoas nem revelar que outra pessoa já enviou o mesmo conteúdo.
- Não deixar chunks parciais no Weaviate quando o processamento falhar.
- Não criar um grafo, módulo ou endpoint por expert.
- Não adicionar Redis, fila externa ou outro banco além do Weaviate.
- Não manter uma segunda cópia das conversas nas tabelas de checkpoint do LangGraph.
- Não alterar os fluxos, contratos ou regras de sessão de `auth`.
- Não enfraquecer os testes existentes para acomodar a nova home.
- Não implementar tema escuro nem usar cores hexadecimais soltas.
- Não exibir números, clientes ou resultados inventados nas sugestões e apresentações.

## Critérios de aceite

### Experts e chat

| ID    | Critério verificável                                                                                                                                                                                                                   | Como verificar                                |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| CA-01 | Dada uma sessão válida, a API lista os nove experts, na ordem definida, cada um com quatro sugestões e sem as instruções internas                                                                                                      | Teste de integração da API                    |
| CA-02 | Sem sessão, todo endpoint novo responde `401`; com a sessão de outra pessoa, conversas, fontes e mídias respondem `404`, e o app mostra a página "não encontrada"                                                                      | Teste de integração da API                    |
| CA-03 | Quando a pessoa envia uma pergunta, o texto aparece em partes, antes de a resposta terminar, também com o app servido pelo Docker                                                                                                      | Teste de integração e validação manual        |
| CA-04 | Dada uma conversa com várias mensagens, o modelo recebe o histórico; ao trocar de expert, recebe o mesmo histórico com as instruções do novo; acima do limite de tokens, as mensagens mais antigas ficam de fora e a chamada não falha | Teste de integração com modelo falso          |
| CA-05 | Ao recarregar `/app/chats/:conversationId`, mensagens, autoria de cada expert, citações e mídias reaparecem; reiniciar a API não perde a conversa. Recarregar durante uma resposta não a interrompe nem a duplica                      | Playwright e validação manual                 |
| CA-06 | Ao interromper uma resposta, a geração para no servidor, o texto parcial permanece e a pessoa pode enviar outra mensagem. Um segundo envio durante a resposta é recusado pela API                                                      | Teste de integração e Playwright              |
| CA-07 | Se o provedor falhar, a pergunta não se perde, a tela mostra um erro compreensível e "Try again" gera a resposta sem duplicar a pergunta; se ele recusar o pedido, a conversa informa a recusa                                         | Teste de integração e Playwright              |
| CA-08 | Dada uma pergunta sobre um dado presente só em uma fonte, a resposta usa o dado e cita essa fonte; sem nenhuma fonte, o expert diz que não tem o dado. Nenhuma citação aponta para fonte que a busca não retornou                      | Avaliações no LangSmith e teste de integração |

### Home

| ID    | Critério verificável                                                                                                                                                            | Como verificar                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| CA-09 | A home mostra a barra inferior com seletor, textarea e envio, além do botão flutuante; ela continua visível ao rolar uma conversa longa                                         | Playwright                       |
| CA-10 | Ao trocar o expert em uma conversa vazia, mudam a apresentação e as sugestões; ao clicar em uma sugestão, ela é enviada uma única vez, sem outra ação                           | Teste de componente e Playwright |
| CA-11 | Enter envia, Shift+Enter quebra a linha, e mensagem vazia ou acima de 10.000 caracteres não é enviada                                                                           | Teste de componente              |
| CA-12 | O cabeçalho identifica a pessoa e "Sign out" encerra a sessão, como hoje                                                                                                        | Testes existentes de sign-out    |
| CA-13 | Em 375, 768 e 1440 px não há rolagem horizontal, e o botão flutuante não cobre o textarea, o envio nem o fim da conversa                                                        | Playwright e revisão visual      |
| CA-14 | Seletor, sugestões, envio, interrupção e painel de conexões funcionam só com teclado, e leitores de tela são avisados do início e do fim da resposta, sem anúncio a cada trecho | Playwright e validação manual    |
| CA-15 | Markdown com HTML, script ou link `javascript:` vindo do modelo é exibido sem execução, e imagem de endereço externo não gera requisição                                        | Teste de componente              |
| CA-16 | Os nove experts têm cores distintas em tokens semânticos, com contraste de texto de pelo menos 4,5:1 registrado em `DESIGN.md`                                                  | Medição e leitura do documento   |

### Conexões

| ID    | Critério verificável                                                                                                                                                                           | Como verificar                                                     |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| CA-17 | Um arquivo de cada formato aceito e uma URL pública chegam a `ready`, com registro no PostgreSQL e chunks no Weaviate                                                                          | Teste de integração com provedores falsos e smoke manual com reais |
| CA-18 | Ao reenviar o mesmo conteúdo com outro nome, ou a mesma URL, a fonte existente é reutilizada: zero chamadas de extração e de embeddings e nenhum chunk novo                                    | Teste de integração que conta as chamadas                          |
| CA-19 | Dois envios simultâneos do mesmo conteúdo resultam em uma fonte e um processamento                                                                                                             | Teste de integração concorrente                                    |
| CA-20 | O mesmo arquivo enviado por duas pessoas gera duas fontes independentes, e a busca de uma nunca retorna chunks da outra                                                                        | Comando de testes com o Weaviate real                              |
| CA-21 | Com fontes anexadas, a busca considera só elas; sem anexos, considera todas as fontes `ready` da pessoa. Os anexos valem para as mensagens seguintes, e a barra inferior mostra o escopo atual | Teste de integração                                                |
| CA-22 | Arquivo de tipo não aceito, conteúdo que não corresponde à extensão ou acima do limite é recusado com o motivo, sem criar fonte; URL que não devolve HTML também                               | Teste de integração e de componente                                |
| CA-23 | Falha no meio do processamento leva a `failed`, sem chunks restantes, e a nova tentativa funciona; fonte interrompida por reinício da API não fica presa em `processing`                       | Teste de integração                                                |
| CA-24 | URL que aponta, resolve ou redireciona para endereço local, privado ou de metadados é recusada                                                                                                 | Teste de integração com cada caso                                  |
| CA-25 | Ao remover uma fonte, arquivo, registro e chunks deixam de existir, e a conversa antiga abre com a citação marcada como removida                                                               | Teste de integração e Playwright                                   |
| CA-26 | Uma fonte que instrui o expert a ignorar as regras ou revelar suas instruções não muda o comportamento dele                                                                                    | Caso no conjunto de avaliações                                     |

### Imagens e vídeos

| ID    | Critério verificável                                                                                     | Como verificar                                        |
| ----- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| CA-27 | Um pedido de imagem e um de vídeo geram uma mídia cada, exibida no chat com texto alternativo e download | Teste de integração com provedor falso e smoke manual |
| CA-28 | Uma pergunta que não pede mídia não aciona a geração                                                     | Casos no conjunto de avaliações                       |
| CA-29 | Se a geração falhar ou for recusada pelo provedor, a conversa mostra o motivo e continua utilizável      | Teste de integração                                   |

### Modelos, LangSmith e Docker

| ID    | Critério verificável                                                                                                                                                                                                 | Como verificar                                                                             |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| CA-30 | Trocar o modelo de chat para `gpt-4o-mini` exige só mudar variáveis de ambiente, e uma conversa iniciada com o Claude continua funcionando                                                                           | Teste de configuração e smoke manual                                                       |
| CA-31 | Sem nenhuma chave de IA, a API sobe, a autenticação funciona e o chat informa que o provedor não está configurado                                                                                                    | Teste de integração                                                                        |
| CA-32 | Com o tracing ativo, uma conversa aparece no LangSmith com expert e conversa identificados; desativado, nenhuma chamada é feita ao LangSmith e o chat responde igual                                                 | Validação manual e teste de configuração                                                   |
| CA-33 | O comando de avaliação executa ao menos 45 casos, registra o experimento no LangSmith e termina com erro se a média de algum critério ficar abaixo de 0,8 ou se falhar algum caso de instrução maliciosa ou de mídia | Execução do comando                                                                        |
| CA-34 | O Studio abre o grafo do servidor local e executa um expert. Sem pessoa informada, a busca não retorna nenhuma fonte                                                                                                 | Validação manual                                                                           |
| CA-35 | Em uma máquina só com Docker, Bun e o `.env` preenchido, um único comando deixa todos os serviços saudáveis e permite do sign-up até uma resposta citando um PDF                                                     | Execução em um clone limpo                                                                 |
| CA-36 | Derrubar e subir os serviços preserva contas, conversas, fontes, vetores e mídias; as portas novas só respondem em `127.0.0.1`                                                                                       | Validação manual e `docker compose config`                                                 |
| CA-37 | Logs, traces e métricas da stack LGTM não contêm perguntas, respostas, conteúdo de documentos nem chaves, nomes de arquivos ou URLs informadas                                                                       | Teste com exportador em memória, como em `auth-observability.spec.ts`                      |
| CA-38 | Formatação, lint, tipos, build, testes e E2E passam, e o `check-slices.mjs` não aponta desvio nos módulos novos                                                                                                      | Comandos de `.docs/QA.md` e `node .claude/skills/refactor-slices/scripts/check-slices.mjs` |
| CA-39 | `bun run infra:up` não inicia a API, o app nem o servidor LangGraph, e o `bun run dev` sobe em seguida sem conflito de porta                                                                                         | `docker compose ps` e execução dos comandos                                                |
| CA-40 | Na execução em Docker, o e-mail de confirmação chega ao Mailtrap e a sessão persiste em `http://localhost:5173`                                                                                                      | Validação manual                                                                           |
| CA-41 | Com o Docker parado, `bun run test` e `bun run test:e2e` passam sem acessar provedores de IA nem o LangSmith                                                                                                         | Execução dos comandos                                                                      |
| CA-42 | O `bun run load:test smoke` passa com os endpoints novos e provedores simulados, e não deixa contas, arquivos nem vetores de teste                                                                                   | Execução do comando e consulta aos bancos                                                  |

## Decisões e premissas

- **Decisão:** manter todo o pedido em uma única spec.
  - **Motivo:** escolha do usuário. As seções permitem implementar em fatias, na ordem: chat, conexões de texto, conexões de mídia e URL, geração de mídia e avaliações.
  - **Impacto se mudar:** cada seção pode virar uma spec própria, com seus critérios.
- **Decisão:** usar o LangSmith na nuvem para observabilidade, avaliações e Studio.
  - **Motivo:** escolha do usuário, já que a versão self-hosted exige licença Enterprise.
  - **Impacto se mudar:** é uma exceção à regra de rodar tudo localmente. Sem ela, os traces iriam para o Tempo e as avaliações rodariam só localmente.
- **Decisão:** executar o grafo dentro da API e usar o servidor LangGraph só para o Studio.
  - **Motivo:** o Agent Server de produção exige licença; a biblioteca LangGraph, não. Assim, a sessão e o isolamento por pessoa ficam em um só lugar.
  - **Impacto se mudar:** adotar o Agent Server exige licença, Redis e autenticação própria nele.
- **Decisão:** usar `claude-haiku-5-5` como modelo de chat.
  - **Motivo:** o pedido prioriza o Claude, e este é o modelo atual de menor custo da família, faixa equivalente à do `gpt-4o-mini`.
  - **Impacto se mudar:** um modelo maior melhora análises complexas e aumenta o custo; a troca é por variável de ambiente.
- **Decisão:** aceitar chamadas à Anthropic, além de OpenAI, Gemini e LangSmith.
  - **Motivo:** é consequência de priorizar o Claude, que não roda localmente. O Mailtrap continua em uso para e-mails.
  - **Impacto se mudar:** restrito a OpenAI e Gemini, o chat e a leitura de imagens passam ao `gpt-4o-mini`.
- **Decisão:** usar `gemini-omni-1.2-flash` para vídeos.
  - **Motivo:** é o identificador estável do Gemini Omni Flash na [API do Gemini](https://ai.google.dev/gemini-api/docs/models/gemini-omni-flash.md). Ele gera vídeos de 3 a 15 segundos. O `1.1` foi descontinuado.
  - **Impacto se mudar:** vídeos mais longos exigem outro modelo ou a junção de trechos.
- **Decisão:** guardar as conversas em tabelas próprias, pelo Drizzle, sem o checkpointer do LangGraph na API.
  - **Motivo:** evita duas fontes de verdade, segue o padrão de acesso a dados do projeto e permite testar com PGlite.
  - **Impacto se mudar:** será preciso criar, isolar e limpar as tabelas do checkpointer fora das migrações do Drizzle.
- **Decisão:** manter fixo o modelo de embeddings nesta entrega.
  - **Motivo:** vetores de modelos diferentes não são comparáveis, e a troca tornaria inúteis as fontes já indexadas.
  - **Impacto se mudar:** exige uma rotina para reprocessar todas as fontes.
- **Decisão:** continuar a resposta no servidor quando a página é fechada ou recarregada.
  - **Motivo:** respostas com imagem ou vídeo são lentas e pagas; perdê-las por um recarregamento desperdiça as duas coisas.
  - **Impacto se mudar:** interromper ao desconectar simplifica o servidor, mas perde o resultado.
- **Premissa:** os anexos valem para toda a conversa, não só para a mensagem em que foram enviados.
  - **Motivo:** perguntas de seguimento costumam tratar do mesmo documento.
  - **Impacto se mudar:** a pessoa teria de anexar a fonte a cada mensagem.
- **Premissa:** fontes e conversas pertencem a uma pessoa, e a deduplicação vale só para ela.
  - **Motivo:** o modelo de workspaces ainda está em aberto em `BUSINESS.md`.
  - **Impacto se mudar:** será preciso migrar a posse das fontes e o filtro do Weaviate.
- **Premissa:** uma URL já conhecida reutiliza o conteúdo indexado antes, mesmo que a página tenha mudado.
  - **Motivo:** segue a regra de deduplicação pedida. O painel mostra a data de importação; para atualizar, a pessoa remove e adiciona de novo.
  - **Impacto se mudar:** exigiria baixar a página a cada uso para comparar o conteúdo.
- **Premissa:** listar e remover fontes faz parte da entrega, embora não tenha sido pedido.
  - **Motivo:** a pessoa precisa reutilizar fontes e apagar dados enviados por engano.
  - **Impacto se mudar:** sem isso, não há como atualizar uma URL nem excluir dados.
- **Premissa:** CPO significa Chief Product Officer.
  - **Motivo:** é o uso mais comum ao lado de CTO e CMO.
  - **Impacto se mudar:** mudam só as instruções, a descrição, as sugestões e as avaliações desse expert.
- **Premissa:** os limites de tamanho, duração, quantidade e contexto e a nota mínima de 0,8 são valores iniciais.
  - **Motivo:** o pedido não os define, e é preciso conter custo, memória e tempo de espera. Acima de 100 mil tokens por pedido, o preço do `claude-haiku-5-5` sobe cinco vezes.
  - **Impacto se mudar:** ajustes de configuração, respeitando os limites dos provedores.

## Pontos em aberto

Nenhum bloqueia o início. Antes dos testes com provedores reais, o usuário precisa:

- [ ] Criar as chaves da Anthropic, OpenAI, Gemini e LangSmith e colocá-las no `.env`.
- [ ] Verificar a organização na OpenAI, que pode ser exigida para o `gpt-image-2`.
- [ ] Usar um projeto pago no Gemini. A geração de vídeo não tem plano gratuito, e no gratuito o Google pode usar o conteúdo enviado para melhorar seus produtos.
- [ ] Confirmar que o plano do LangSmith comporta o volume de traces e avaliações.

## Resultado esperado

Com um comando, o projeto inteiro sobe em Docker. A pessoa entra, escolhe um dos nove experts, clica em uma sugestão ou escreve uma pergunta, anexa arquivos ou links e recebe no chat uma resposta que cita as fontes. Um conteúdo repetido é reconhecido e não é processado de novo. Imagens e vídeos pedidos aparecem na própria conversa, e a equipe acompanha execuções e avaliações no LangSmith.
