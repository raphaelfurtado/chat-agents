# Padrão arquitetural das slices

Cada pasta de `apps/api/src/modules/` (exceto `shared`) é uma vertical slice: um domínio com tudo de que precisa, em quatro camadas. As dependências apontam para dentro.

```
modules/<slice>/
├─ <slice>.module.ts        # composição: liga portas a adapters
├─ *.spec.ts                # testes de integração HTTP dos fluxos
├─ interface/               # adapters de entrada
│  ├─ <flow>.handler.ts     # um endpoint
│  ├─ <flow>.request.ts     # schema zod e tipo da entrada
│  └─ guards, decorators e serialização HTTP (cookies)
├─ application/
│  └─ <flow>.use-case.ts    # um fluxo
├─ domain/                  # regras puras e portas (classes abstratas)
└─ infrastructure/          # adapters de saída: Drizzle, bcrypt, OTel, schemas
```

Crie só as camadas que têm conteúdo. Uma slice sem regra nem persistência (como `health`) fica com `interface/` e `application/`; pastas vazias não ajudam ninguém.

## Quem pode importar o quê

| Camada           | Da própria slice                   | De fora                                                                           |
| ---------------- | ---------------------------------- | --------------------------------------------------------------------------------- |
| `domain`         | `domain`                           | Só módulos `node:`                                                                |
| `application`    | `application`, `domain`            | `@nestjs/common` (DI e `Logger`) e `shared`, menos `shared/database` e `supabase` |
| `interface`      | `interface`, `application`, `domain` | `@nestjs/*`, `zod`, `shared/http`                                               |
| `infrastructure` | `infrastructure`, `domain`         | Drizzle, SDKs, `shared`                                                           |
| `*.module.ts`    | Todas                              | Módulos de outras slices                                                          |

- **Entre slices:** use só `domain` (portas) e `interface` (guards e decorators) da outra, e apenas o que o módulo dela exporta. `application` e `infrastructure` são detalhes internos.
- **`shared` nunca importa slices.**
- **`EmailService`** é a fachada de e-mail do projeto e pode ser injetado em use cases; os SDKs ficam atrás dela.

## Use case: um fluxo, uma classe

- Arquivo `<flow>.use-case.ts`, uma classe `<Flow>UseCase`, com um único método público `execute()`.
- Não conhece HTTP: nada de `HttpException`, request, response, cookie ou status. Resultado de negócio esperado (credencial inválida, token expirado) volta como valor: `null`, `boolean` ou união discriminada.
- Um use case não chama outro. Lógica comum vai para um serviço de `domain` ou função da própria camada.

## Request handler: um endpoint, uma classe

- Arquivo `<flow>.handler.ts`, uma classe `<Flow>Handler` com `@Controller`, um único método público `handle()` e um único decorator de rota. O Nest chama a classe de controller; nós, de handler.
- Injeta **exatamente um** use case, e cada use case é injetado por **exatamente um** handler (1:1).
- Só traduz: valida a entrada, chama `execute()`, converte o resultado em status, corpo ou cookie. Regra de negócio aqui é ponto de falha.
- A regra 1:1 vale também para endpoints triviais. `GET /auth/session` ganha um `GetSessionUseCase`, e `GET /health`, um `CheckHealthUseCase`: assim ninguém precisa decidir quando um endpoint "merece" use case.
- Guards autenticam e podem usar portas de `domain`; não contam como handler.

```ts
@Controller("auth")
export class SignOutHandler {
  constructor(@Inject(SignOutUseCase) private readonly signOut: SignOutUseCase) {}

  @Post("sign-out")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    await this.signOut.execute(session);
    response.setHeader("Set-Cookie", clearSessionCookie());
  }
}
```

No módulo, os handlers entram em `controllers`.

## O que o verificador cobre

`node .claude/skills/refactor-slices/scripts/check-slices.mjs [slice...]` sai com 1 se houver violação.

| Regra              | Significado                                                                  |
| ------------------ | ---------------------------------------------------------------------------- |
| `layer-dependency` | Import que a tabela acima não permite                                        |
| `slice-boundary`   | Import de `application`/`infrastructure` de outra slice, ou `shared` → slice |
| `slice-layout`     | Arquivo ou pasta fora das quatro camadas                                     |
| `one-handler`      | Rota fora de um `*.handler.ts`, ou handler com zero ou várias rotas          |
| `handler-shape`    | Handler sem classe única `*Handler` com `handle()`                           |
| `use-case-shape`   | Use case sem classe única `*UseCase` com `execute()`                         |
| `one-to-one`       | Handler sem exatamente um use case, ou use case sem exatamente um handler    |

Ele não enxerga o resto, que depende de leitura: regra de negócio em handler ou repositório, exceção HTTP disfarçada em use case, mais de um método público, porta que vaza detalhe do adapter (tipo do Drizzle na assinatura), use case com mais de um fluxo, nomes que não dizem o fluxo.
