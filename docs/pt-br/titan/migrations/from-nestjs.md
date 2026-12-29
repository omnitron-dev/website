---
sidebar_position: 2
id: "pt-br/titan/migrations/from-nestjs"
slug: "/pt-br/docs/titan/migrations/from-nestjs"
title: "Do NestJS"
description: "Mapeamento conceito a conceito do NestJS para o Titan."
locale: "pt-br"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# Do NestJS {#from-nestjs}

NestJS e Titan compartilham uma abordagem orientada a decoradores e centrada em contêiner — a maioria dos conceitos possui mapeamento direto. As diferenças reais estão nos pontos em que o Titan tomou decisões diferentes; esta página destaca essas diferenças explicitamente para que você não lute contra o framework.

## Visão geral rápida {#at-a-glance}

| NestJS                              | Titan                                              | Observação                           |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Mesmo formato                        |
| `@Injectable()`                     | `@Injectable()`                                    | Igual                                |
| `@Controller()`                     | `@Service({ name, version })`                      | Contrato RPC, não rota HTTP          |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Exposição independente de transporte |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Igual                                |
| `@Optional()`                       | `@Optional()`                                      | Igual                                |
| `@Global()`                         | `@Global()` + `global: true` em DynamicModule      | Ambos disponíveis                    |
| `OnModuleInit`                      | `OnInit` (`onInit()` em provedores)                | Nome ligeiramente diferente          |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` em provedores) | Nome ligeiramente diferente     |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Nível de módulo / app (não provedores) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Nível de módulo / app (não provedores) |
| `ModuleRef.get()`                   | `app.resolve(Token)` ou `container.resolve(Token)` | Mesma ideia                          |
| `DynamicModule`                     | `DynamicModule`                                    | Mesmo formato                        |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Mesmos padrões                       |
| `HttpException` / `RpcException`    | `TitanError` e subclasses                          | Hierarquia diferente                 |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integrado)                         | Semelhante, mesclagem de múltiplas fontes |
| `Logger`                            | `LoggerService` (integrado, baseado em pino)       | 6 níveis (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Mesmo padrão `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multi-camadas nativo (L1/L2)         |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Três algoritmos                      |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Decomposição diferente        |
| Guards (`@UseGuards`)               | `@Auth(...)` ou middleware via Netron              | Superfície específica de autenticação |
| Interceptors                        | Middleware RPC (por chamada) + middleware de DI (por resolução) | Duas camadas distintas |
| Pipes (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Schemas Zod, não class-validator     |
| Filters (`@UseFilters`)             | Hierarquia de classes de erro + middleware         | Erros são valores, não eventos       |

## A maior diferença — controllers vs services {#the-biggest-delta--controllers-vs-services}

A maior mudança de mentalidade: controllers do NestJS têm consciência de HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). O `@Service` do Titan é **independente de
transporte**. A mesma classe de serviço fica acessível via HTTP, WebSocket,
TCP e Unix — o framework despacha para o mesmo corpo de método
independentemente do transporte.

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

URLs e mapeamento de parâmetros não fazem mais parte do contrato.
Os clientes chamam `users.findById('u_42')` diretamente — o formato na rede
é responsabilidade do framework.

→ Veja [Netron / Serviços](../netron/services.md) para a semântica completa
de contratos.

## Hooks de ciclo de vida {#lifecycle-hooks}

| Interface do NestJS          | Equivalente no Titan                                   | Quando dispara                           |
| ---------------------------- | ------------------------------------------------------ | ---------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` em `@Injectable` / `@Service`)    | Após a construção, antes de iniciar      |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Assim que `onInit` dos provedores conclui |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Em `app.stop()` (em ordem reversa)       |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` em provedores) | Fase final de descarte do contêiner de DI |

Note que o Nexus DI só invoca `onInit()` e `onDestroy()` / `dispose()` em
provedores `@Injectable()` / `@Service()` — coloque `onStart(app)` e `onStop(app)`
em classes `@Module` ou registre callbacks `app.onStart()` / `app.onStop()`.
Nem `onStop(app)` do módulo nem `app.onStop(() => ...)` recebem o
`ShutdownReason`; inscreva-se em
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` quando você
precisar do motivo do encerramento.

→ [Aplicação / Ciclo de Vida](../application/lifecycle.md)

## Validação — class-validator → Zod {#validation--class-validator--zod}

NestJS normalmente usa `class-validator` + `class-transformer`:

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

O schema **é** o tipo. Sem classe DTO separada; sem sopa de
decoradores; o `z.infer` fornece tipos exatos em tempo de compilação.

→ [Validação / Contratos](../validation/contracts.md)

## Erros — exception filters → erros tipados {#errors--exception-filters--typed-errors}

O NestJS captura por meio de filters:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: erros são valores; o framework os serializa pela rede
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

Nenhuma classe de filter é necessária. A classe de erro é o contrato na rede.

→ [Erros](../errors/overview.md)

## Escopos de DI {#di-scopes}

| Escopo do NestJS   | Equivalente no Titan (Nexus) |
| ------------------ | ---------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`            |
| `Scope.REQUEST`    | `Scope.Request`              |
| `Scope.TRANSIENT`  | `Scope.Transient`            |
| (sem análogo)      | `Scope.Scoped`               |

Além disso, a [injeção contextual](../di/contextual-injection.md) do Titan —
um token, múltiplos provedores, escolhidos por contexto de requisição. Isso é
o mais próximo que o Titan tem dos provedores com escopo de requisição do NestJS, mas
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

Ou registre um middleware RPC globalmente. Um middleware é uma função simples
`(ctx, next)` registrada no `MiddlewarePipeline` do servidor HTTP
(não existe `netron.use()`); o servidor HTTP já conecta a autenticação — a
inicialização da aplicação adiciona o restante:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) e
[Netron / Autenticação](../netron/authentication.md)

## Auxiliares de módulo {#module-helpers}

O NestJS possui auxiliares como `Test.createTestingModule()` para testes.
O Titan sobrescreve um provedor registrando-o **por último** — passe o array
de tuplas `providers` para `Application.create`; as entradas são conectadas
após os próprios provedores dos módulos, então o último registro para um
token vence:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:                 [UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

→ [Testes / Sobrescritas de DI](../testing/di-overrides.md)

## Ordem de migração — recomendada {#migration-order--recommended}

1. **Bootstrap.** Mova o ponto de entrada para `Application.create`;
   faça a ponte de provedores legados via `providers: [[TOKEN, { useValue: ... }]]`.
2. **Um módulo.** Escolha um módulo de funcionalidade de baixo risco; converta
   controller → `@Service`, DTOs → Zod, guards → `@Auth`.
3. **Ciclo de vida.** Renomeie `OnModuleInit` → `OnInit`, etc.
4. **Erros.** Substitua instâncias de `HttpException` pelo namespace
   `Errors`.
5. **Configuração / logging.** Remova `@nestjs/config` e `Logger` —
   os equivalentes integrados são carregados automaticamente.
6. **Repita módulo por módulo.** Strangler-fig — sem big bang.

## O que você ganha {#what-you-gain}

- **RPC independente de transporte.** Mesmo serviço sobre HTTP / WS / TCP /
  Unix sem duplicar handlers.
- **Métricas nativas de séries temporais.** Sem prom-client; backends de
  armazenamento integrados.
- **Erros tipados de ponta a ponta.** Os erros trafegam como classes, não
  como códigos de status.
- **Pacotes de módulo opcionais.** Instale o módulo selecionado e suas dependências
  declaradas. O núcleo do Titan já inclui logging, validação e transportes.

## O que é diferente (nem melhor nem pior, apenas diferente) {#whats-different-not-better-or-worse-just-different}

- **A validação usa Zod, não class-validator.** Se a sua base de código
  depende fortemente de DTOs decorados com classes, a reescrita dá trabalho real.
- **Sem semântica de `@Get('/path')`.** RPC-first significa pensar em
  métodos de serviço, não em rotas de URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (sem argumento de motivo; inscreva-se em `ApplicationEvent.ShutdownStart` para
  `{ reason, details }`)** — API ligeiramente diferente.

## Veja também {#see-also}

- [Conceitos / Princípios de Design](../concepts/design-principles.md)
- [Receitas / Stack de serviço de API](../recipes/api-service.md) — o
  equivalente no Titan da API REST canônica do NestJS
