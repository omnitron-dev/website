---
sidebar_position: 2
id: "pt-br/titan/migrations/from-nestjs"
slug: "/pt-br/docs/titan/migrations/from-nestjs"
title: "Do NestJS"
description: "Mapeamento conceito a conceito do NestJS para o Titan."
locale: "pt-br"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# Do NestJS {#from-nestjs}

NestJS e Titan compartilham uma abordagem orientada a decoradores e centrada em contêineres — a maioria dos conceitos possui mapeamento direto. As diferenças reais estão nos pontos em que o Titan tomou decisões distintas; esta página destaca cada uma delas explicitamente para que você não lute contra o framework.

## Visão geral {#at-a-glance}

| NestJS                              | Titan                                              | Observação                           |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Mesma estrutura                      |
| `@Injectable()`                     | `@Injectable()`                                    | Mesmo funcionamento                  |
| `@Controller()`                     | `@Service({ name, version })`                      | Contrato RPC, não rota HTTP          |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Exposição agnóstica de transporte    |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Mesmo funcionamento                  |
| `@Optional()`                       | `@Optional()`                                      | Mesmo funcionamento                  |
| `@Global()`                         | `@Global()` + `global: true` no DynamicModule      | Ambos disponíveis                    |
| `OnModuleInit`                      | `OnInit`                                           | Nome ligeiramente diferente          |
| `OnModuleDestroy`                   | `OnDestroy`                                        | Nome ligeiramente diferente          |
| `OnApplicationBootstrap`            | `OnStart`                                          | Nome ligeiramente diferente          |
| `OnApplicationShutdown`             | `OnStop`                                           | Além de `OnDestroy` para finalização |
| `ModuleRef.get()`                   | `app.resolve(Token)` ou `container.resolve(Token)` | Mesma ideia                          |
| `DynamicModule`                     | `DynamicModule`                                    | Mesma estrutura                      |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Mesmos padrões                       |
| `HttpException` / `RpcException`    | `TitanError` e subclasses                          | Hierarquia diferente                 |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integrado)                         | Semelhante, mesclagem de múltiplas fontes |
| `Logger`                            | `LoggerService` (integrado, baseado em pino)       | 4 níveis                             |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Mesmo padrão `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multi-camadas nativo (L1/L2)         |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Três algoritmos                      |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Decomposição diferente         |
| Guards (`@UseGuards`)               | `@Auth(...)` ou middleware via Netron              | Superfície específica para autenticação |
| Interceptors                        | Middleware RPC (por chamada) + middleware de DI (por resolução) | Duas camadas distintas |
| Pipes (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Schemas Zod, não class-validator     |
| Filters (`@UseFilters`)             | Hierarquia de classes de erro + middleware         | Erros são valores, não eventos       |

## A maior diferença — controllers vs. services {#the-biggest-delta--controllers-vs-services}

A maior mudança de mentalidade: os controllers do NestJS são acoplados ao HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). O `@Service` do Titan é **agnóstico de
transporte**. A mesma classe de serviço fica acessível via HTTP, WebSocket,
TCP e Unix — o framework despacha para o mesmo corpo de método
independentemente do protocolo.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URLs e mapeamento de parâmetros deixam de fazer parte do contrato.
Os clientes chamam `users.findById('u_42')` diretamente — o formato de transmissão
é responsabilidade do framework.

→ Veja [Netron / Services](../netron/services.md) para a semântica
completa do contrato.

## Hooks de ciclo de vida {#lifecycle-hooks}

| Interface do NestJS          | Interface do Titan      | Dispara quando                              |
| ---------------------------- | ----------------------- | ------------------------------------------- |
| `OnModuleInit`               | `OnInit`                | Após a construção, antes da inicialização   |
| `OnApplicationBootstrap`     | `OnStart`               | Assim que todos os `onInit` forem concluídos |
| `OnApplicationShutdown(sig)` | `OnStop`                | Em `app.stop()` (em ordem reversa de dependência) |
| `OnModuleDestroy`            | `OnDestroy`             | Fase final de limpeza                       |

Mapeie seus hooks existentes de acordo. O argumento `signal` em
`OnApplicationShutdown` se torna um `ShutdownReason` — porém o
método da interface `OnStop` não recebe argumento. Se você precisar do
motivo, registre um handler de desligamento via `app.onStop((reason,
details) => …)`, que o recebe.

→ [Application / Lifecycle](../application/lifecycle.md)

## Validação — class-validator → Zod {#validation--class-validator--zod}

O NestJS normalmente usa `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

O Titan usa Zod (reexportado de `@omnitron-dev/titan/validation`):

```typescript
// Titan — schema-first
const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
});

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

O schema **é** o tipo. Nenhuma classe DTO separada; nenhuma sopa de
decoradores; o `z.infer` fornece tipos exatos em tempo de compilação.

→ [Validation / Contracts](../validation/contracts.md)

## Erros — exception filters → erros tipados {#errors--exception-filters--typed-errors}

O NestJS captura via filters:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: erros são valores; o framework os serializa na rede
mantendo sua classe intacta.

```typescript
// Titan
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

throw Errors.notFound('user', id);

// On the client:
try { await users.findById('missing'); }
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) { /* handle */ }
}
```

Nenhuma classe de filter é necessária. A classe de erro é o contrato de rede.

→ [Errors](../errors/overview.md)

## Escopos de DI {#di-scopes}

| Escopo do NestJS   | Equivalente no Titan (Nexus) |
| ------------------ | ---------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`            |
| `Scope.REQUEST`    | `Scope.Request`              |
| `Scope.TRANSIENT`  | `Scope.Transient`            |
| (sem equivalente)  | `Scope.Scoped`               |

Além disso, há a [injeção contextual](../di/contextual-injection.md) do Titan —
um token, múltiplos providers, escolhidos por contexto de requisição. Isso é
o mais próximo que o Titan possui dos providers com escopo de requisição do NestJS, mas
cobre mais cenários (por tenant, por feature flag, por ambiente).

## Guards / middleware {#guards--middleware}

NestJS:

```typescript
@UseGuards(JwtAuthGuard)
@Get(':id')
async findById(@Param('id') id: string) { /* … */ }
```

Titan:

```typescript
@Public()
@Auth({ roles: ['user'] })
async findById(id: string) { /* … */ }
```

Ou registre um middleware RPC globalmente. Um middleware é uma função
simples `(ctx, next)` registrada no `MiddlewarePipeline` do servidor HTTP
(não existe `netron.use()`); o servidor HTTP
já conecta a autenticação — a inicialização da aplicação adiciona o restante:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) e
[Netron / Authentication](../netron/authentication.md)

## Auxiliares de módulo {#module-helpers}

O NestJS possui auxiliares como `Test.createTestingModule()` para testes.
O Titan sobrescreve um provider registrando-o **por último** — passe o
array de tuplas `providers` para `Application.create`; as entradas são conectadas
após os próprios providers dos módulos, de modo que o último registro para um
token vence:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:    [UsersModule],
  providers:  [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

→ [Testing / DI Overrides](../testing/di-overrides.md)

## Ordem de migração — recomendada {#migration-order--recommended}

1. **Inicialização (Bootstrap).** Mova o ponto de entrada para `Application.create`;
   integre providers legados via `providers: [[TOKEN, { useValue: ... }]]`.
2. **Um módulo.** Escolha um módulo de funcionalidade de baixo risco; converta
   o controller → `@Service`, DTOs → Zod, guards → `@Auth`.
3. **Ciclo de vida.** Renomeie `OnModuleInit` → `OnInit`, etc.
4. **Erros.** Substitua instâncias de `HttpException` pelo namespace
   `Errors`.
5. **Configuração / logging.** Remova `@nestjs/config` e `Logger` —
   os equivalentes integrados são carregados automaticamente.
6. **Repita módulo a módulo.** Strangler-fig — sem big bang.

## O que você ganha {#what-you-gain}

- **RPC agnóstico de transporte.** O mesmo serviço sobre HTTP / WS / TCP /
  Unix sem duplicar handlers.
- **Métricas de séries temporais nativas.** Sem prom-client; backends de armazenamento
  integrados.
- **Erros tipados de ponta a ponta.** Erros trafegam como classes, não
  códigos de status.
- **Pacotes de módulos opcionais.** Instale o módulo selecionado e suas
  dependências declaradas. O próprio núcleo do Titan inclui logging, validação e transportes.

## O que é diferente (nem melhor nem pior, apenas diferente) {#whats-different-not-better-or-worse-just-different}

- **A validação usa Zod, não class-validator.** Se a sua base de código
  depende fortemente de DTOs decorados com classes, a reescrita dá trabalho real.
- **Sem semântica de `@Get('/path')`.** RPC-first significa pensar em
  métodos de serviço, não em rotas de URL.
- **`OnApplicationShutdown(signal)` → `OnStop` (sem argumento);
  o `ShutdownReason` é entregue aos handlers registrados via
  `app.onStop((reason, details) => …)`** — API ligeiramente diferente.

## Veja também {#see-also}

- [Concepts / Design Principles](../concepts/design-principles.md)
- [Recipes / API service stack](../recipes/api-service.md) — o
  equivalente no Titan à API REST canônica do NestJS
