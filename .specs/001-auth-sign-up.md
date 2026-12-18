# Auth — Sign-up

- **Spec:** `001-auth-sign-up`
- **Status:** concluída
- **Data:** 2026-12-18
- **Depende de:** —

## Contexto

Esta spec faz parte da quebra do pedido "fluxo de autenticação completo", dividido em:

- `001-auth-sign-up` (esta): criação de conta e envio do e-mail de confirmação.
- `002-auth-confirm-account`: confirmação da conta, criação de sessão, rotas privadas e home.
- `003-auth-sign-in`: sign-in, sessão única por pessoa, e-mail de nova sessão e sign-out.
- `004-auth-forgot-password`: solicitação de reset de senha por e-mail.
- `005-auth-reset-password`: redefinição de senha via token.

Estado atual do repositório (ver [ARCHITECTURE.md](../.docs/ARCHITECTURE.md)):

- `apps/api` (Nest.js) expõe apenas `GET /` (`app.controller.ts`), sem prefixo global e sem módulos de domínio; `SharedModule` contém `SupabaseService` (cliente lazy com `SUPABASE_URL`/`SUPABASE_ANON_KEY`). `bcrypt` já está instalado.
- `apps/app` (React + Vite) é uma SPA sem roteador (`App.tsx` renderiza um `h1` "Hello World").
- `supabase/migrations/` está vazio; não há tabelas de domínio. As migrações são aplicadas com `bun run db:migrate` (`supabase migration up --local`).
- Não há ORM instalado. O único acesso a dados é o `SupabaseService` (`@supabase/supabase-js` com a chave anônima). `DATABASE_URL` já está documentada em `.env.example`.
- Não há biblioteca nem serviço de envio de e-mail na API.

Por ser a primeira fatia, esta spec também estabelece as convenções compartilhadas por todas as specs de auth: idioma en-US para código/rotas/endpoints/textos de UI, versionamento da API em `/api/v1/*`, acesso a dados com o ORM **Drizzle**, roteador do app com área pública `/auth/*` e o `EmailService` (Mailtrap fora de produção, Resend em produção).

## Necessidade de negócio

Pessoas precisam criar uma conta para usar a plataforma de experts ([BUSINESS.md](../.docs/BUSINESS.md)). Sem cadastro não há identidade, e nenhuma feature de produto pode ser restrita a usuários. O e-mail de confirmação garante que o endereço informado pertence à pessoa antes de liberar o acesso.

## Escopo

### Dentro do escopo

- Convenção de idioma **en-US** para código, nomes de rotas de páginas, endpoints, payloads, mensagens de erro da API e textos de UI, documentada em `.docs/`.
- Versionamento da API: todos os endpoints sob `/api/v1/*`; os de auth sob `/api/v1/auth/*`.
- Roteador no `apps/app` com área pública `/auth/*` (layout de autenticação) e página `/auth/sign-up`.
- Configuração do **Drizzle ORM** na API (`drizzle-orm` + `drizzle-kit` + driver Postgres), conectado ao Postgres do Supabase via `DATABASE_URL`, com schema em TypeScript e migrações SQL geradas em `supabase/migrations/`.
- Tabela `users` (nome, sobrenome, e-mail único case-insensitive, hash de senha, data de confirmação nula até a confirmação, timestamps) e tabela de tokens de confirmação de conta, definidas no schema Drizzle e criadas por migração gerada pelo `drizzle-kit`.
- Endpoint `POST /api/v1/auth/sign-up` com validação de payload.
- `EmailService` compartilhado na API, que abstrai o provedor de envio: **Mailtrap** em ambientes non-production e **Resend** em produção.
- E-mail de confirmação de conta contendo link `<APP_URL>/auth/confirm-account?token=<token>`.
- Logs estruturados do fluxo de sign-up (sem dados sensíveis).

### Fora do escopo

- Página `/auth/confirm-account`, validação do token, confirmação da conta, criação de sessão, área privada `/app/*` e home → `002-auth-confirm-account`.
- Sign-in, sessão única, e-mail de nova sessão e sign-out → `003-auth-sign-in`.
- Esqueci a senha → `004-auth-forgot-password`.
- Redefinição de senha → `005-auth-reset-password`.
- Reenvio do e-mail de confirmação, login social, MFA, captcha e rate limiting.

## O que fazer

- Documentar em `.docs/DEVELOPMENT.md` (e referenciar em `.docs/AGENTS.md`) a convenção: código, identificadores, rotas de páginas, endpoints, payloads, mensagens de API e textos de UI em **en-US**; documentação em `.docs/` permanece em pt-BR.
- Documentar em `.docs/ARCHITECTURE.md` o versionamento `/api/v1/*` e a divisão de rotas do app (`/auth/*` públicas, `/app/*` privadas).
- Aplicar o prefixo `/api/v1` aos endpoints da API, mantendo um health check acessível e atualizando os testes existentes de `GET /`.
- Configurar o Drizzle na API:
  - cliente/conexão do banco como provider injetável em `apps/api/src/modules/shared/` (lendo `DATABASE_URL`), reutilizável por todos os módulos;
  - schema das tabelas em TypeScript dentro do módulo dono (ex.: `modules/auth/infrastructure/`), com repositórios na camada de infraestrutura usando o Drizzle;
  - `drizzle.config.ts` gerando migrações SQL em `supabase/migrations/` no formato de nomes aceito pela Supabase CLI, para que `bun run db:migrate` continue sendo o comando canônico de aplicação;
  - script para gerar migrações (ex.: `db:generate`) registrado no `package.json`/`turbo.json` e documentado em [QA.md](../.docs/QA.md) e [ARCHITECTURE.md](../.docs/ARCHITECTURE.md).
- Criar o `EmailService` em `apps/api/src/modules/shared/` (injetável e reutilizado por `002`–`005`):
  - expõe uma interface única de envio (destinatário, assunto, conteúdo HTML e texto) independente de provedor;
  - internamente escolhe o provedor pelo ambiente: `NODE_ENV=production` → Resend; qualquer outro valor → Mailtrap (Email Testing/sandbox, de modo que nenhum e-mail real chegue a pessoas fora de produção);
  - cada provedor é um adapter na camada de infraestrutura; nenhum código fora do `EmailService` conhece Mailtrap ou Resend;
  - credenciais ausentes para o provedor ativo geram erro claro na inicialização/primeiro uso, sem expor segredos em logs;
  - falhas de envio são logadas de forma estruturada (provedor, tipo de e-mail, sem conteúdo sensível) e propagadas para quem chamou decidir.
- Criar o módulo de domínio `auth` em `apps/api/src/modules/` seguindo camadas + vertical slices ([DEVELOPMENT.md](../.docs/DEVELOPMENT.md)).
- `POST /api/v1/auth/sign-up` recebe `firstName`, `lastName`, `email`, `password`, `passwordConfirmation`:
  - todos obrigatórios; `email` válido e normalizado (trim + lowercase); `password` com no mínimo 8 caracteres; `password` e `passwordConfirmation` iguais;
  - erros de validação retornam `400` com mensagens em en-US por campo (os erros dizem respeito só ao formato do payload, nunca à existência do e-mail);
  - payload válido retorna **sempre** `202` com o mesmo corpo genérico en-US (ex.: "If this email can be used, you will receive a confirmation link"), exista ou não o e-mail na base;
  - e-mail ainda não cadastrado → persiste o usuário com senha em hash bcrypt (nunca em texto puro), não confirmado, gera token de confirmação (aleatório, armazenado apenas como hash, validade de 24h, uso único) e envia o e-mail de confirmação;
  - e-mail já cadastrado (confirmado ou não, com qualquer variação de maiúsculas) → nenhum dado é criado ou alterado e **nenhum e-mail é enviado**;
  - os dois caminhos não devem ter diferença de tempo de resposta perceptível: o hash bcrypt da senha é calculado em ambos e o envio do e-mail não bloqueia a resposta;
  - a unicidade do e-mail é garantida por índice único no banco; uma corrida entre dois cadastros simultâneos com o mesmo e-mail também resulta em `202` genérico, sem erro exposto.
- Página `/auth/sign-up` com campos First name, Last name, Email, Password e Confirm password; validação no cliente equivalente à da API (incluindo senhas iguais); exibe erros de validação da API; após `202`, mostra sempre a mesma mensagem genérica orientando a pessoa a verificar o e-mail.
- Rota `/` do app redireciona para `/auth/sign-up` enquanto a área privada não existir (a `002` muda o destino).
- Variáveis novas documentadas em `.env.example`: remetente (ex.: `EMAIL_FROM`), credenciais do Mailtrap (ex.: `MAILTRAP_API_TOKEN` e identificador da inbox de teste), chave do Resend (ex.: `RESEND_API_KEY`) e `APP_URL` para os links. Documentar em `.docs/ARCHITECTURE.md` a regra de escolha do provedor.

## O que não fazer

- Não usar o Supabase Auth (`auth.users`) para contas; o modelo é próprio.
- Não acessar as tabelas de domínio pelo `@supabase/supabase-js`; todo acesso a dados passa pelo Drizzle. O `SupabaseService` existente não é removido.
- Não escrever migrações SQL à mão para tabelas que existem no schema Drizzle; elas são geradas pelo `drizzle-kit`.
- Não criar sessão nem autenticar a pessoa no sign-up.
- Não revelar dados além do necessário nas respostas (nunca retornar hash ou token).
- Não revelar se um e-mail já está cadastrado: nem por status HTTP, corpo da resposta, mensagem na UI, tempo de resposta perceptível ou envio de e-mail para a conta existente.
- Não registrar senha, hash ou token em logs.
- Não chamar SDKs/APIs do Mailtrap ou do Resend fora do `EmailService`; casos de uso dependem só da abstração.
- Não enviar e-mails reais pelo Resend fora de produção, nem e-mails pelo Mailtrap em produção.
- Não chamar provedores reais nos testes automatizados: os testes usam um `EmailService` mockado/fake.
- Não adicionar dark mode nem fugir de [DESIGN.md](../.docs/DESIGN.md)/[DESIGN_SYSTEM.md](../.docs/DESIGN_SYSTEM.md).
- Não criar telas ou endpoints das specs irmãs.

## Critérios de aceite

| ID    | Critério verificável                                                                                                                                                                                                             | Como verificar                                                                            |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| CA-01 | Dado payload válido com e-mail não cadastrado, quando `POST /api/v1/auth/sign-up`, então responde `202` com o corpo genérico, cria usuário não confirmado com senha em hash bcrypt e um token de confirmação com validade de 24h | Teste de integração/E2E (Supertest) + consulta ao banco                                   |
| CA-02 | Dado `password` diferente de `passwordConfirmation`, campos ausentes, e-mail inválido ou senha com menos de 8 caracteres, então responde `400` com mensagens em en-US e nada é persistido                                        | Testes Vitest/Supertest                                                                   |
| CA-03 | Dado e-mail já cadastrado (confirmado ou não, inclusive com variação de maiúsculas), então responde `202` com status e corpo idênticos aos do CA-01, nenhum dado da conta existente é alterado e nenhum e-mail é enviado         | Teste Supertest comparando as duas respostas + `EmailService` mockado + consulta ao banco |
| CA-04 | Após sign-up com e-mail novo, um e-mail de confirmação é enviado pelo `EmailService` com link `<APP_URL>/auth/confirm-account?token=<token>`; com e-mail existente, nada é enviado                                               | Teste com `EmailService` mockado + validação manual na inbox de teste do Mailtrap         |
| CA-05 | A página `/auth/sign-up` exibe os 5 campos com labels acessíveis, bloqueia envio quando as senhas não batem, mostra erros de validação da API e, após `202`, exibe a mesma mensagem genérica para e-mail novo ou existente       | Vitest + Testing Library e Playwright                                                     |
| CA-06 | Todos os endpoints respondem sob `/api/v1`; o `GET /` antigo foi migrado e seus testes atualizados                                                                                                                               | `bun run test` e `bun run test:e2e`                                                       |
| CA-07 | A convenção en-US e o versionamento `/api/v1` estão documentados em `.docs/` e as novas variáveis em `.env.example`                                                                                                              | Revisão dos arquivos                                                                      |
| CA-08 | As tabelas `users` e de tokens de confirmação estão definidas no schema Drizzle; a migração gerada pelo `drizzle-kit` fica em `supabase/migrations/` e é aplicada por `bun run db:migrate`; os repositórios usam Drizzle         | `bun run db:migrate` em banco local limpo + revisão do código + testes de integração      |
| CA-09 | O `EmailService` usa o adapter Resend quando `NODE_ENV=production` e o adapter Mailtrap em qualquer outro ambiente; nenhum outro código importa os SDKs dos provedores; falta de credencial do provedor ativo gera erro claro    | Testes unitários do `EmailService` com adapters mockados + busca no código                |
| CA-10 | Gate de QA completo passa                                                                                                                                                                                                        | Checklist de [QA.md](../.docs/QA.md)                                                      |

## Decisões e premissas

- **Auth própria (tabelas `users` e tokens no Postgres do Supabase) em vez do Supabase Auth.**
  - **Motivo:** o pedido exige e-mail a cada nova sessão, e-mail de sucesso no reset e sessão única por pessoa, comportamentos que o Supabase Auth não oferece nativamente; `bcrypt` já está instalado.
  - **Impacto se mudar:** todas as specs de auth (001–005) precisariam ser revistas.
- **Drizzle ORM para acesso a dados, configurado nesta spec e usado por todas as specs de auth (001–005).**
  - **Motivo:** decisão do usuário; consultas tipadas em TypeScript, sem depender da `SUPABASE_SERVICE_ROLE_KEY` para tabelas próprias. Conexão direta ao Postgres via `DATABASE_URL`.
  - **Impacto se mudar:** schema, repositórios e geração de migrações de todas as specs de auth precisariam ser refeitos; registrar em ADR.
- **Migrações geradas pelo `drizzle-kit` em `supabase/migrations/`, aplicadas pela Supabase CLI (`bun run db:migrate`).**
  - **Motivo:** mantém um único diretório e um único comando de migração, já documentados em [QA.md](../.docs/QA.md), sem dois mecanismos concorrentes.
  - **Impacto se mudar:** usar `drizzle-kit migrate` exigiria trocar o script `db:migrate` e a documentação.
- **Driver Postgres (ex.: `postgres` ou `pg`) escolhido na implementação e registrado em ADR.**
  - **Motivo:** ambos são suportados pelo Drizzle; a escolha não muda o comportamento observável.
  - **Impacto se mudar:** apenas o provider de conexão.
- **Tabela `users` e tokens de confirmação nascem nesta spec.**
  - **Motivo:** fundação só quando necessária; sign-up é a primeira fatia que precisa deles.
  - **Impacto se mudar:** `002` passaria a criar os tokens.
- **`EmailService` abstrato com Mailtrap (non-production) e Resend (production).**
  - **Motivo:** decisão do usuário. Fora de produção os e-mails caem numa inbox de teste do Mailtrap, sem atingir pessoas reais; em produção o Resend faz a entrega. A abstração isola casos de uso do provedor e é reutilizada por `002`–`005`.
  - **Impacto se mudar:** trocar ou adicionar provedor afeta só os adapters do `EmailService`.
- **Escolha do provedor por `NODE_ENV` (`production` → Resend; demais → Mailtrap).**
  - **Motivo:** padrão de ambiente do Node; default seguro (Mailtrap) quando a variável não está definida.
  - **Impacto se mudar:** usar outra variável (ex.: `APP_ENV`) exige ajustar a regra e a documentação.
- **Integração com o Mailtrap (API/SDK ou SMTP da sandbox) e SDK do Resend (`resend`) instalados na implementação e registrados em ADR.**
  - **Motivo:** ambos atendem ao requisito; a escolha não muda o comportamento observável.
  - **Impacto se mudar:** apenas o adapter correspondente.
- **Tokens aleatórios armazenados apenas como hash, uso único, validade de 24h para confirmação.**
  - **Motivo:** evita uso de token vazado do banco e limita janela de ataque.
  - **Impacto se mudar:** ajustar `002`.
- **Senha mínima de 8 caracteres, sem outras regras de complexidade.**
  - **Motivo:** o pedido não define política; 8 é o mínimo usual.
  - **Impacto se mudar:** mesma regra é reutilizada em `005`.
- **Resposta genérica (`202`) sempre no sign-up; e-mail de confirmação só é enviado quando o e-mail não existe na base.**
  - **Motivo:** decisão do usuário, para impedir que alguém descubra se um e-mail está cadastrado (anti-enumeração). Segue o mesmo princípio da `004-auth-forgot-password`.
  - **Impacto se mudar:** voltar a um `409` expõe quais e-mails estão cadastrados.
- **E-mail já cadastrado não recebe nenhum e-mail no sign-up, nem mesmo se a conta ainda não foi confirmada.**
  - **Motivo:** regra definida pelo usuário ("e-mail de confirmação só se o e-mail não existir").
  - **Impacto se mudar:** reenviar confirmação ou avisar a conta existente exigiria um template novo e entraria no escopo.
- **Quem se cadastra com um e-mail já existente fica sem retorno na tela.**
  - **Motivo:** custo aceito da anti-enumeração; a pessoa dona do e-mail pode entrar pela `003-auth-sign-in` ou recuperar a senha pela `004-auth-forgot-password`.
  - **Impacto se mudar:** reenvio de confirmação para contas não confirmadas fica para uma spec futura, se necessário.
- **Textos de UI e de e-mails em en-US; `.docs/` permanece em pt-BR.**
  - **Motivo:** pedido explícito para páginas, endpoints e código em en-US; [DEVELOPMENT.md](../.docs/DEVELOPMENT.md) define a documentação em pt-BR.
  - **Impacto se mudar:** atualizar a convenção documentada.
- **Biblioteca de roteamento do app (ex.: React Router) é escolhida e instalada nesta spec.**
  - **Motivo:** o app ainda não tem roteador e todas as specs dependem de rotas.
  - **Impacto se mudar:** registrar em ADR.

- **Decisões de implementação (registradas no ADR `0004-auth-sign-up`):**
  - driver `postgres` (postgres.js) com conexão aberta sob demanda; validação com `zod` na API e no app; Mailtrap pelo SDK `mailtrap` em modo sandbox (`MAILTRAP_API_TOKEN` + `MAILTRAP_SANDBOX_ID`) e Resend pelo SDK `resend`;
  - o antigo `GET /` virou o health check `GET /api/v1/health`;
  - o app chama `/api/v1/...` por caminho relativo, com proxy do Vite para `API_URL` (sem CORS nesta fatia);
  - tabelas criadas com RLS habilitado e sem políticas, para não expor hashes pela Data API do Supabase;
  - senha também limitada a 72 bytes (limite do bcrypt);
  - testes de banco em PGlite com as migrações reais; `bun run db:migrate` validado no Supabase local.
  - **Motivo:** escolhas técnicas sem impacto de produto, feitas na auditoria `feature-concept` (spec validada sem lacunas bloqueantes).
  - **Impacto se mudar:** ver alternativas no ADR.

## Pontos em aberto

- [ ] Nenhum bloqueante.

## Resultado esperado

Uma pessoa acessa `/auth/sign-up`, informa nome, sobrenome, e-mail, senha e confirmação, e vê sempre a mesma mensagem genérica. Se o e-mail for novo, recebe (na inbox de teste do Mailtrap, fora de produção; pelo Resend, em produção) um e-mail em en-US com link para `/auth/confirm-account?token=...` e a conta fica registrada como não confirmada; se o e-mail já existir, nada muda e nenhum e-mail é enviado, sem que a resposta denuncie isso. A API responde sob `/api/v1`, acessa o banco pelo Drizzle (com migrações geradas em `supabase/migrations/`), e as convenções de idioma, versionamento e acesso a dados estão documentadas.
