---
sidebar_position: 2
id: "pt-br/titan/migrations/from-nestjs"
slug: "/pt-br/docs/titan/migrations/from-nestjs"
title: "Do NestJS"
description: "Mapeamento conceito a conceito do NestJS para o Titan."
locale: "pt-br"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# Do NestJS {#from-nestjs}

NestJS e Titan compartilham uma abordagem orientada a decoradores e centrada em contêiner — a maioria dos conceitos possui mapeamento direto. As diferenças reais estão nos pontos em que o Titan tomou decisões distintas; esta página destaca essas diferenças explicitamente para que você não acabe lutando contra o framework.

## Visão geral {#at-a-glance}

| NestJS                              | Titan                                              | Observação                           |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Mesma estrutura                      |
| `@Injectable()`                     | `@Injectable()`                                    | Igual                                |
| `@Controller()`                     | `@Service({ name, version })`                      | Contrato RPC, não rota HTTP          |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Exposição agnóstica a transporte     |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Igual                                |
| `@Optional()`                       | `@Optional()`                                      | Igual                                |
| `@Global()`                         | `@Global()` + `global: true` no DynamicModule      | Ambos disponíveis                    |
| `OnModuleInit`                      | `OnInit` (`onInit()` nos providers)                | Nome ligeiramente diferente          |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` nos providers) | Nome ligeiramente diferente      |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Nível de módulo / aplicação (não de providers) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Nível de módulo / aplicação (não de providers) |
| `ModuleRef.get()`                   | `app.resolve(Token)` ou `container.resolve(Token)` | Mesma ideia                          |
| `DynamicModule`                     | `DynamicModule`                                    | Mesma estrutura                      |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Mesmos padrões                       |
| `HttpException` / `RpcException`    | `TitanError` e subclasses                          | Hierarquia diferente                 |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integrado)                         | Semelhante, mesclagem de múltiplas fontes |
| `Logger`                            | `LoggerService` (integrado, baseado em pino)       | 6 níveis (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Mesmo padrão `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multicamada nativo (L1/L2)           |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Três algoritmos                      |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Decomposição diferente       |
| Guards (`@UseGuards`)               | `@Auth(...)` ou middleware via Netron              | Superfície específica de autenticação |
| Interceptors                        | Middleware RPC (por chamada) + middleware DI (por resolução) | Duas camadas distintas       |
| Pipes (`@UsePipes`)                 | `@Contract(...)` em nível de classe (validação automática de entrada RPC) / `@Validate` com `ValidationMiddleware` | Schemas Zod, não class-validator |
| Filters (`@UseFilters`)             | Hierarquia de classes de erro + middleware         | Erros são valores, não eventos       |

## A maior diferença — controllers vs services {#the-biggest-delta--controllers-vs-services}

A maior mudança de mentalidade: controllers do NestJS são acoplados a HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). O `@Service` do Titan é **agnóstico a transporte**.
A mesma classe de serviço pode ser acessada via HTTP, WebSocket,
TCP e Unix — o framework despacha a chamada para o mesmo corpo de método
em qualquer caso.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan — place @Contract above @Service for automatic Netron RPC input validation
const UsersContract = contract({ create: { input: CreateUserSchema } });

@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URLs e mapeamento de parâmetros deixam de fazer parte do contrato.
Os clientes chamam `users.findById('u_42')` diretamente — o formato de transmissão
é responsabilidade do framework.

→ Veja [Netron / Serviços](../netron/services.md) para a semântica
completa do contrato.

## Hooks de ciclo de vida {#lifecycle-hooks}

| Interface NestJS             | Equivalente no Titan                                   | Dispara quando                              |
| ---------------------------- | ------------------------------------------------------ | ------------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` em `@Injectable` / `@Service`)    | Após a construção, antes da inicialização   |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Assim que o `onInit` do provider for concluído |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Em `app.stop()` (em ordem reversa)          |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` nos providers) | Fase final de descarte do contêiner DI     |

Observe que o Nexus DI só invoca `onInit()` e `onDestroy()` / `dispose()` em
providers `@Injectable()` / `@Service()` — coloque `onStart(app)` e `onStop(app)`
em classes `@Module` ou registre callbacks `app.onStart()` / `app.onStop()`.
Nem o `onStop(app)` do módulo nem `app.onStop(() => ...)` recebem o
`ShutdownReason`; inscreva-se em
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` quando
precisar do motivo do encerramento.

→ [Aplicação / Ciclo de vida](../application/lifecycle.md)

## Validação — class-validator → Zod {#validation--class-validator--zod}

O NestJS costuma usar `class-validator` + `class-transformer`:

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

const UsersContract = contract({
  create: { input: CreateUserSchema },
});

@Contract(UsersContract)          // automatic Netron RPC input validation (400 INVALID_ARGUMENT)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
}
// For @Validate or output validation (422 ValidationError), wrap the service
// via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
```

O schema **é** o tipo. Sem classe DTO separada; sem sopa de decoradores;
o `z.infer` fornece tipos exatos em tempo de compilação.

→ [Validação / Contratos](../validation/contracts.md)

## Erros — filtros de exceção → erros tipados {#errors--exception-filters--typed-errors}

O NestJS captura via filtros:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

No Titan, erros são valores; o framework os serializa pela rede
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

Nenhuma classe de filtro é necessária. A classe de erro é o próprio contrato de transmissão.

→ [Erros](../errors/overview.md)

## Escopos de DI {#di-scopes}

| Escopo NestJS      | Equivalente no Titan (Nexus) |
| ------------------ | ---------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`            |
| `Scope.REQUEST`    | `Scope.Request`              |
| `Scope.TRANSIENT`  | `Scope.Transient`            |
| (sem análogo)      | `Scope.Scoped`               |

Além disso, há a [injeção contextual](../di/contextual-injection.md) do Titan —
um único token, múltiplos providers, selecionados por contexto de requisição. Esse é
o recurso do Titan mais próximo dos providers com escopo de requisição do NestJS, mas
vai além (por tenant, por feature flag, por ambiente).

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

Ou registre um middleware RPC globalmente. Um middleware é uma função simples
`(ctx, next)` registrada na `MiddlewarePipeline` do servidor HTTP
(não existe `netron.use()`); o servidor HTTP
já conecta a autenticação — o bootstrap da aplicação adiciona o restante:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) e
[Netron / Autenticação](../netron/authentication.md)

## Auxiliares de módulo {#module-helpers}

O NestJS oferece auxiliares como `Test.createTestingModule()` para testes.
No Titan, sobrescreva um provider já registrado por um módulo usando
`app.register(token, def, { override: true })` antes de `app.start()`, um módulo
de teste ou `createTestModule` de `@omnitron-dev/testing/titan` (observe que
`Application.create({ providers })` adiciona providers raiz sem
`{ override: true }` e lança `DuplicateRegistrationError` para tokens já
registrados por `modules`):

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — register module, then override before start()
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(UsersModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [Testes / Sobrescritas de DI](../testing/di-overrides.md)

## Ordem de migração — recomendada {#migration-order--recommended}

1. **Bootstrap.** Mova o ponto de entrada para `Application.create`;
   faça a ponte com providers legados via `providers: [[TOKEN, { useValue: ... }]]`.
2. **Um módulo.** Escolha um módulo de funcionalidade de baixo risco; converta
   controller → `@Service`, DTOs → Zod, guards → `@Auth`.
3. **Ciclo de vida.** Renomeie `OnModuleInit` → `OnInit`, etc.
4. **Erros.** Substitua instâncias de `HttpException` pelo namespace
   `Errors`.
5. **Configuração / logging.** Remova `@nestjs/config` e `Logger` —
   os equivalentes integrados são carregados automaticamente.
6. **Repita módulo por módulo.** Padrão strangler-fig — sem big bang.

## O que você ganha {#what-you-gain}

- **RPC agnóstico a transporte.** O mesmo serviço via HTTP / WS / TCP /
  Unix sem duplicar handlers.
- **Métricas nativas de séries temporais.** Sem prom-client; backends de armazenamento
  integrados.
- **Erros tipados de ponta a ponta.** Os erros trafegam como classes, não
  como códigos de status.
- **Pacotes de módulos opcionais.** Instale o módulo escolhido e suas dependências
  declaradas. O núcleo do Titan já inclui logging, validação e transportes.

## O que é diferente (não melhor nem pior, apenas diferente) {#whats-different-not-better-or-worse-just-different}

- **A validação usa Zod, não class-validator.** Se a sua base de código
  depender fortemente de DTOs com decoradores de classe, a reescrita exigirá trabalho real.
- **Sem semântica de `@Get('/path')`.** RPC-first significa pensar em
  métodos de serviço, não em rotas de URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (sem argumento de motivo; inscreva-se em `ApplicationEvent.ShutdownStart` para
  `{ reason, details }`)** — API ligeiramente diferente.

## Veja também {#see-also}

- [Conceitos / Princípios de Design](../concepts/design-principles.md)
- [Receitas / Stack de serviço de API](../recipes/api-service.md) — o
  equivalente no Titan da API REST canônica do NestJS
