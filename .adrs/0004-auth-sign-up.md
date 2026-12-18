# ADR 0004 — Sign-up: convenções de API, dados, e-mail e rotas do app

- **Data:** 2026-12-18
- **Status:** aceito
- **Spec relacionada:** `./.specs/001-auth-sign-up.md`

## Contexto

A spec `001-auth-sign-up` é a primeira fatia do fluxo de autenticação (specs 001 a 005) e a primeira feature de produto. Até aqui a API só tinha `GET /`, sem prefixo, sem ORM e sem e-mail, e o app não tinha roteador. As próximas specs dependem de decisões tomadas agora: como versionar endpoints, como acessar o banco e gerar migrações, como enviar e-mails sem acoplar casos de uso ao provedor, como validar entradas e como organizar rotas públicas e privadas. Requisitos de produto que pesam: auth própria (sem Supabase Auth), anti-enumeração no sign-up e e-mails pelo Mailtrap fora de produção e pelo Resend em produção.

## Decisão

1. **Versionamento:** prefixo global `api/v1` aplicado por `configureApp()` (`apps/api/src/app.setup.ts`), usado tanto pelo `main.ts` quanto pelos testes. O antigo `GET /` vira o health check `GET /api/v1/health`.
2. **Acesso a dados:** Drizzle ORM (`drizzle-orm` 0.45) com o driver `postgres` (postgres.js), exposto pelo `DatabaseService` do `SharedModule`, que abre a conexão só no primeiro uso. O schema de cada tabela fica no módulo dono (`modules/<domínio>/infrastructure/*.schema.ts`).
3. **Migrações:** `drizzle-kit generate` grava em `supabase/migrations/` com `migrations.prefix: "supabase"` (nomes `<timestamp>_<nome>.sql`), e a aplicação continua sendo `bun run db:migrate` (Supabase CLI). A pasta `meta/` do drizzle-kit fica em `supabase/migrations/meta/` e é ignorada pela CLI.
4. **Segurança do banco:** as tabelas `users` e `account_confirmation_tokens` têm RLS habilitado e nenhuma política. A API conecta com o papel `postgres` (ignora RLS), e a Data API do Supabase com a chave anônima não lê os dados.
5. **Modelo do sign-up:** `users` tem índice único em `lower(email)`. O cadastro faz `INSERT ... ON CONFLICT DO NOTHING` e, só quando a linha é criada, insere o token de confirmação na mesma transação. O token é `randomBytes(32)` em base64url, guardado só como SHA-256, com validade de 24h. A senha usa bcrypt custo 12, calculado em todo pedido válido (inclusive para e-mail existente). O e-mail é disparado sem `await`, fora do caminho da resposta, que é sempre `202` com o mesmo corpo.
6. **E-mail:** `EmailService` (`modules/shared/email`) com a interface `EmailMessage` e a porta `EmailProvider`. Os adapters `MailtrapEmailProvider` (SDK `mailtrap`, modo sandbox com `sandboxId`) e `ResendEmailProvider` (SDK `resend`) são os únicos que importam SDKs. O provedor é escolhido no primeiro envio: `NODE_ENV=production` usa Resend; qualquer outro valor usa Mailtrap. Credencial ausente gera erro com mensagem clara.
7. **Validação:** `zod` 4. Na API, um `ZodValidationPipe` responde `400` com `{ statusCode, message: "Validation failed", errors: { campo: [mensagem] } }`. No app, um schema equivalente faz a validação antes do envio.
8. **Injeção de dependências:** `@Inject(Token)` explícito em todo construtor; portas de domínio (`UserRepository`, `PasswordHasher`) são classes abstratas ligadas às implementações no módulo.
9. **App:** `react-router` 8 (modo data, `createBrowserRouter`) com rotas públicas em `/auth/*`, `/` redirecionando para `/auth/sign-up` (até existir a área privada) e 404. Requisições usam caminhos relativos (`/api/v1/...`) com proxy do Vite para `API_URL`. Mutations ficam no TanStack Query.
10. **Testes de banco:** PGlite (`@electric-sql/pglite`) em memória aplicando os mesmos arquivos de `supabase/migrations/`, para que `bun run test` não dependa de Docker.

## Alternativas consideradas

- **Supabase Auth:** não oferece e-mail a cada sessão, e-mail de sucesso no reset nem sessão única. Descartado na quebra das specs.
- **`@supabase/supabase-js` com service role para tabelas próprias:** sem tipagem do schema e com uma chave de privilégio total em circulação. Descartado em favor do Drizzle.
- **Driver `pg`:** equivalente. O `postgres` foi escolhido pela API mais simples e pela abertura de conexão sob demanda.
- **`drizzle-kit migrate`:** criaria um segundo mecanismo e uma tabela de controle concorrentes com a Supabase CLI. Descartado para manter um só comando (`db:migrate`).
- **Nodemailer/SMTP para os dois provedores:** possível, mas os SDKs oficiais trazem tipagem e tratamento de erro do próprio provedor, e a escolha fica isolada nos adapters.
- **class-validator + class-transformer:** dependem de metadados de decorators e de classes DTO. O zod é menor, serve no app e na API e gera mensagens por campo diretamente.
- **Pacote compartilhado de schemas:** a API compila em CommonJS com `tsc` e não consome fonte TypeScript de pacotes internos como o Vite faz. A duplicação de um schema pequeno foi aceita (WET).
- **`VITE_API_URL` absoluto + CORS:** exigiria CORS com credenciais já na spec 002 (cookies). O proxy mantém tudo na mesma origem em desenvolvimento.
- **Testes contra o Supabase local:** mais fiéis, mas exigem Docker em toda execução de `bun run test`. A fidelidade é coberta pela verificação manual com `db:migrate`.

## Consequências

- **Positivas:**
  - as specs 002 a 005 reutilizam o prefixo, o `DatabaseService`, o `EmailService`, o `ZodValidationPipe` e o roteador sem nova decisão;
  - as respostas não revelam quais e-mails estão cadastrados;
  - os hashes de senha não ficam expostos pela Data API;
  - os testes rodam sem Docker e sem credenciais.
- **Negativas/riscos:**
  - o PGlite pode divergir do Postgres do Supabase em recursos avançados (mitigado pela verificação com `db:migrate`);
  - a pasta `meta/` do drizzle-kit precisa ser versionada junto com as migrações;
  - o schema de sign-up existe em duas cópias (API e app) que precisam ficar em sincronia;
  - o envio de e-mail fora do caminho da resposta não tem retentativa: falhas ficam só no log (`auth.sign_up.confirmation_email_failed`);
  - em produção, o app precisará de um proxy reverso ou de CORS para `/api` (a definir com o deploy).
- **Impacto em documentação, código, testes ou operação:**
  - `.docs/ARCHITECTURE.md`, `DEVELOPMENT.md`, `QA.md`, `AGENTS.md` e `DESIGN_SYSTEM.md` atualizados;
  - novo script `bun run db:generate`;
  - `.env.example` com `NODE_ENV`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `MAILTRAP_API_TOKEN`, `MAILTRAP_SANDBOX_ID` e `RESEND_API_KEY`;
  - os scripts `dev`/`start` da API passam a carregar o `.env` da raiz com `--env-file-if-exists`.
