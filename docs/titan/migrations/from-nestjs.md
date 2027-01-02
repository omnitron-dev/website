---
id: "titan/migrations/from-nestjs"
slug: "/docs/titan/migrations/from-nestjs"
sidebar_position: 2
title: From NestJS
description: Concept-by-concept mapping from NestJS to Titan.
---

# From NestJS

NestJS and Titan share a decorator-driven, container-centric
approach — most concepts map directly. The genuine deltas are
where Titan made different decisions; this page calls them out
explicitly so you don't fight the framework.

## At a glance {#at-a-glance}

| NestJS                              | Titan                                              | Note                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Same shape                           |
| `@Injectable()`                     | `@Injectable()`                                    | Same                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC contract, not HTTP route         |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Transport-agnostic exposure          |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Same                                 |
| `@Optional()`                       | `@Optional()`                                      | Same                                 |
| `@Global()`                         | `@Global()` + `global: true` on DynamicModule      | Both available                       |
| `OnModuleInit`                      | `OnInit` (`onInit()` on providers)                 | Slightly different name              |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` on providers) | Slightly different name          |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Module / app level (not providers)   |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Module / app level (not providers)   |
| `ModuleRef.get()`                   | `app.resolve(Token)` or `container.resolve(Token)` | Same idea                            |
| `DynamicModule`                     | `DynamicModule`                                    | Same shape                           |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Same patterns                        |
| `HttpException` / `RpcException`    | `TitanError` and subclasses                        | Different hierarchy                  |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (built-in)                          | Similar, multi-source merge          |
| `Logger`                            | `LoggerService` (built-in pino-based)              | 6 levels (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Same `@Cron` / `@Interval` pattern   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Native multi-tier (L1/L2)            |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Three algorithms                     |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Different decomposition       |
| Guards (`@UseGuards`)               | `@Auth(...)` or middleware via Netron              | Auth-specific surface                |
| Interceptors                        | RPC middleware (per-call) + DI middleware (per-resolution) | Two distinct layers          |
| Pipes (`@UsePipes`)                 | Class-level `@Contract(...)` (automatic RPC input validation) / `@Validate` with `ValidationMiddleware` | Zod schemas, not class-validator |
| Filters (`@UseFilters`)             | Error class hierarchy + middleware                 | Errors are values, not events        |

## The biggest delta — controllers vs services {#the-biggest-delta--controllers-vs-services}

The largest mental shift: NestJS controllers are HTTP-aware (`@Get`,
`@Post`, `@Param`, `@Body`). Titan's `@Service` is **transport-
agnostic**. The same service class is reachable over HTTP, WebSocket,
TCP, and Unix — the framework dispatches to the same method body
regardless.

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

URLs and parameter mapping are no longer part of the contract.
Clients call `users.findById('u_42')` directly — the wire format
is the framework's concern.

→ See [Netron / Services](../netron/services.md) for the full
contract semantics.

## Lifecycle hooks {#lifecycle-hooks}

| NestJS interface             | Titan equivalent                                       | Fires when                              |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` on `@Injectable` / `@Service`)    | After construction, before start        |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Once provider `onInit` completes        |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | On `app.stop()` (`app.onStop()` first, then provider `onDestroy()`, then module `onStop()` in reverse order) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` on providers) | On `app.stop()` after `app.onStop()` and **before** module `onStop(app)` |

Note that Nexus DI only invokes `onInit()` and `onDestroy()` / `dispose()` on
`@Injectable()` / `@Service()` providers — put `onStart(app)` and `onStop(app)`
on `@Module` classes or register `app.onStart()` / `app.onStop()` callbacks.
Neither module `onStop(app)` nor `app.onStop(() => ...)` receives the
`ShutdownReason`; subscribe to
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` when you
need the shutdown reason.

→ [Application / Lifecycle](../application/lifecycle.md)

## Validation — class-validator → Zod {#validation--class-validator--zod}

NestJS commonly uses `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan uses Zod (re-exported from `@omnitron-dev/titan/validation`):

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

The schema **is** the type. No separate DTO class; no decorator
soup; the `z.infer` gives you exact compile-time types.

→ [Validation / Contracts](../validation/contracts.md)

## Errors — exception filters → typed errors {#errors--exception-filters--typed-errors}

NestJS catches via filters:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: errors are typed `TitanError` values; the framework serialises them
across the wire with their `code`, `httpStatus`, and `details` intact.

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

No filter classes needed. The error class is the wire contract.

→ [Errors](../errors/overview.md)

## DI scopes {#di-scopes}

| NestJS scope       | Titan equivalent (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (no analogue)      | `Scope.Scoped`           |

Plus Titan's [contextual injection](../di/contextual-injection.md) —
one token, multiple providers, chosen per request context. This is
the closest Titan has to NestJS's request-scoped providers but
covers more (per-tenant, per-feature-flag, per-environment).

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

Or register RPC middleware globally. Middleware is a plain
`(ctx, next)` function registered on the HTTP server's
`MiddlewarePipeline` (there is no `netron.use()`); the HTTP server
already wires auth — app bootstrap adds the rest:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) and
[Netron / Authentication](../netron/authentication.md)

## Module helpers {#module-helpers}

NestJS has helpers like `Test.createTestingModule()` for tests.
In Titan, override a provider already registered by a module using
`app.register(token, def, { override: true })` before `app.start()`, a test
module, or `createTestModule` from `@omnitron-dev/testing/titan` (note that
`Application.create({ providers })` adds root providers without
`{ override: true }` and throws `DuplicateRegistrationError` on tokens already
registered by `modules`):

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
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [Testing / DI Overrides](../testing/di-overrides.md)

## Migration order — recommended {#migration-order--recommended}

1. **Bootstrap.** Move the entry-point into `Application.create`;
   bridge legacy providers via `providers: [[TOKEN, { useValue: ... }]]`.
2. **One module.** Pick a low-stakes feature module; convert
   controller → `@Service`, DTOs → Zod, guards → `@Auth`.
3. **Lifecycle.** Rename `OnModuleInit` → `OnInit`, etc.
4. **Errors.** Replace `HttpException` instances with the `Errors`
   namespace.
5. **Config / logging.** Drop `@nestjs/config` and `Logger` —
   built-in equivalents are auto-loaded.
6. **Repeat module-by-module.** Strangler-fig — no big bang.

## What you gain {#what-you-gain}

- **Transport-agnostic RPC.** Same service over HTTP / WS / TCP /
  Unix without duplicating handlers.
- **Native time-series metrics.** No prom-client; built-in storage
  backends.
- **End-to-end typed errors.** Errors travel as typed `TitanError`
  instances with `code`, `httpStatus`, and `details` intact, not raw
  status codes.
- **Optional module packages.** Install the selected module and its declared
  dependencies. Titan core itself includes logging, validation and transports.

## What's different (not better-or-worse, just different) {#whats-different-not-better-or-worse-just-different}

- **Validation is Zod, not class-validator.** If your codebase
  is heavily class-decorated DTOs, the rewrite is real work.
- **No `@Get('/path')` semantics.** RPC-first means thinking in
  service methods, not URL routes.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (no reason argument; subscribe to `ApplicationEvent.ShutdownStart` for
  `{ reason, details }`)** — slightly different API.

## See also {#see-also}

- [Concepts / Design Principles](../concepts/design-principles.md)
- [Recipes / API service stack](../recipes/api-service.md) — the
  Titan equivalent of the canonical NestJS REST API
