---
sidebar_position: 2
id: "de/titan/migrations/from-nestjs"
slug: "/de/docs/titan/migrations/from-nestjs"
title: "Von NestJS"
description: "Konzept-für-Konzept-Gegenüberstellung von NestJS zu Titan."
locale: "de"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# Von NestJS {#from-nestjs}

NestJS und Titan teilen einen Decorator-gesteuerten, Container-zentrierten
Ansatz – die meisten Konzepte lassen sich direkt übertragen. Die echten Unterschiede liegen dort,
wo Titan andere Designentscheidungen getroffen hat; diese Seite benennt sie
explizit, damit Sie nicht gegen das Framework arbeiten.

## Auf einen Blick {#at-a-glance}

| NestJS                              | Titan                                              | Hinweis                                  |
| ----------------------------------- | -------------------------------------------------- | ---------------------------------------- |
| `@Module()`                         | `@Module()`                                        | Gleiche Form                             |
| `@Injectable()`                     | `@Injectable()`                                    | Identisch                                |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC-Contract, keine HTTP-Route           |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Transportagnostische Bereitstellung      |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Identisch                                |
| `@Optional()`                       | `@Optional()`                                      | Identisch                                |
| `@Global()`                         | `@Global()` + `global: true` auf `DynamicModule`   | Beides verfügbar                         |
| `OnModuleInit`                      | `OnInit` (`onInit()` auf Providern)                | Leicht abweichender Name                 |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` auf Providern) | Leicht abweichender Name            |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Modul- / App-Ebene (nicht auf Providern) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Modul- / App-Ebene (nicht auf Providern) |
| `ModuleRef.get()`                   | `app.resolve(Token)` oder `container.resolve(Token)` | Gleiche Idee                           |
| `DynamicModule`                     | `DynamicModule`                                    | Gleiche Form                             |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Gleiche Muster                           |
| `HttpException` / `RpcException`    | `TitanError` und Unterklassen                      | Andere Hierarchie                        |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integriert)                        | Ähnlich, Multi-Source-Merge              |
| `Logger`                            | `LoggerService` (integriert, auf pino-Basis)       | 6 Level (`trace`..`fatal` + `silent`)    |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Gleiches `@Cron`- / `@Interval`-Muster   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Natives Multi-Tier-Caching (L1/L2)       |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Drei Algorithmen                         |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (Cron) + `NotificationsModule` (rotif) | Andere Aufteilung                  |
| Guards (`@UseGuards`)               | `@Auth(...)` oder Middleware über Netron           | Auth-spezifische Oberfläche              |
| Interceptors                        | RPC-Middleware (pro Aufruf) + DI-Middleware (pro Auflösung) | Zwei getrennte Ebenen            |
| Pipes (`@UsePipes`)                 | `@Contract(...)` auf Klassenebene (automatische RPC-Eingabevalidierung) / `@Validate` mit `ValidationMiddleware` | Zod-Schemas statt class-validator |
| Filters (`@UseFilters`)             | Fehlerklassen-Hierarchie + Middleware              | Fehler sind Werte, keine Events          |

## Der größte Unterschied – Controller vs. Services {#the-biggest-delta--controllers-vs-services}

Das größte Umdenken erfordert der Wechsel von HTTP-gebundenen NestJS-Controllern (`@Get`,
`@Post`, `@Param`, `@Body`) zu Titans **transportagnostischem** `@Service`.
Dieselbe Service-Klasse ist über HTTP, WebSocket,
TCP und Unix erreichbar – das Framework leitet Anfragen unabhängig vom Transportweg
an denselben Methodenkörper weiter.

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

URLs und Parameter-Mapping sind nicht mehr Teil des Contracts.
Clients rufen direkt `users.findById('u_42')` auf – das Wire-Format
liegt in der Verantwortung des Frameworks.

→ Siehe [Netron / Services](../netron/services.md) für die vollständige
Contract-Semantik.

## Lifecycle-Hooks {#lifecycle-hooks}

| NestJS-Interface             | Titan-Äquivalent                                       | Wird ausgelöst, wenn                        |
| ---------------------------- | ------------------------------------------------------ | ------------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` auf `@Injectable` / `@Service`)   | Nach der Konstruktion, vor dem Start        |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Sobald `onInit` der Provider abgeschlossen ist |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Bei `app.stop()` (in umgekehrter Reihenfolge) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` auf Providern) | Abschließende DI-Container-Freigabephase   |

Beachten Sie, dass Nexus DI `onInit()` und `onDestroy()` / `dispose()` ausschließlich auf
`@Injectable()`- / `@Service()`-Providern aufruft – platzieren Sie `onStart(app)` und `onStop(app)`
auf `@Module`-Klassen oder registrieren Sie `app.onStart()`- / `app.onStop()`-Callbacks.
Weder `onStop(app)` auf Modul-Ebene noch `app.onStop(() => ...)` erhält den
`ShutdownReason`; abonnieren Sie
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`, wenn Sie
den Grund für das Herunterfahren benötigen.

→ [Application / Lifecycle](../application/lifecycle.md)

## Validierung – class-validator → Zod {#validation--class-validator--zod}

NestJS verwendet üblicherweise `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan verwendet Zod (re-exportiert aus `@omnitron-dev/titan/validation`):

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

Das Schema **ist** der Typ. Keine separate DTO-Klasse, keine
Decorator-Flut – `z.infer` liefert Ihnen exakte Typen zur Compile-Zeit.

→ [Validation / Contracts](../validation/contracts.md)

## Fehler – Exception-Filter → typisierte Fehler {#errors--exception-filters--typed-errors}

NestJS fängt Fehler über Filter ab:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: Fehler sind Werte; das Framework serialisiert sie über das
Netzwerk hinweg, wobei ihre Klasse erhalten bleibt.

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

Es werden keine Filter-Klassen benötigt. Die Fehlerklasse ist der Wire-Contract.

→ [Errors](../errors/overview.md)

## DI-Scopes {#di-scopes}

| NestJS-Scope       | Titan-Äquivalent (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (keine Entsprechung) | `Scope.Scoped`          |

Hinzu kommt Titans [kontextuelle Injektion](../di/contextual-injection.md) –
ein Token, mehrere Provider, ausgewählt je nach Request-Kontext. Dies kommt
NestJS' Request-scoped Providern am nächsten, deckt aber
mehr ab (pro Tenant, pro Feature-Flag, pro Umgebung).

## Guards / Middleware {#guards--middleware}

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

Oder registrieren Sie RPC-Middleware global. Eine Middleware ist eine einfache
`(ctx, next)`-Funktion, die in der `MiddlewarePipeline` des HTTP-Servers
registriert wird (es gibt kein `netron.use()`); der HTTP-Server
bindet Auth bereits ein – der App-Bootstrap ergänzt den Rest:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) und
[Netron / Authentication](../netron/authentication.md)

## Modul-Hilfsfunktionen {#module-helpers}

NestJS bietet Hilfsfunktionen wie `Test.createTestingModule()` für Tests.
In Titan überschreiben Sie einen bereits durch ein Modul registrierten Provider mit
`app.register(token, def, { override: true })` vor `app.start()`, einem Testmodul
oder `createTestModule` aus `@omnitron-dev/testing/titan` (beachten Sie, dass
`Application.create({ providers })` Root-Provider ohne
`{ override: true }` hinzufügt und bei Tokens, die bereits über `modules`
registriert wurden, einen `DuplicateRegistrationError` wirft):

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

→ [Testing / DI Overrides](../testing/di-overrides.md)

## Empfohlene Migrationsreihenfolge {#migration-order--recommended}

1. **Bootstrap.** Verlegen Sie den Einstiegspunkt in `Application.create`;
   überbrücken Sie Legacy-Provider über `providers: [[TOKEN, { useValue: ... }]]`.
2. **Ein Modul.** Wählen Sie ein unkritisches Feature-Modul; wandeln Sie
   Controller → `@Service`, DTOs → Zod und Guards → `@Auth` um.
3. **Lifecycle.** Benennen Sie `OnModuleInit` → `OnInit` usw. um.
4. **Fehler.** Ersetzen Sie `HttpException`-Instanzen durch den `Errors`-
   Namespace.
5. **Konfiguration / Logging.** Entfernen Sie `@nestjs/config` und `Logger` –
   die integrierten Äquivalente werden automatisch geladen.
6. **Modul für Modul wiederholen.** Strangler-Fig-Muster – kein Big Bang.

## Was Sie gewinnen {#what-you-gain}

- **Transportagnostisches RPC.** Derselbe Service über HTTP / WS / TCP /
  Unix, ohne Handler zu duplizieren.
- **Native Zeitreihen-Metriken.** Kein prom-client; integrierte Storage-
  Backends.
- **Durchgängig typisierte Fehler.** Fehler werden als Klassen übertragen, nicht
  als Statuscodes.
- **Optionale Modulpakete.** Installieren Sie das gewählte Modul und seine deklarierten
  Abhängigkeiten. Titan Core selbst enthält bereits Logging, Validierung und Transporte.

## Was anders ist (nicht besser oder schlechter, einfach anders) {#whats-different-not-better-or-worse-just-different}

- **Validierung nutzt Zod statt class-validator.** Wenn Ihre Codebasis
  stark auf mit Decorators versehene DTO-Klassen setzt, bedeutet die Umstellung echten Aufwand.
- **Keine `@Get('/path')`-Semantik.** RPC-first bedeutet, in
  Service-Methoden zu denken statt in URL-Routen.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (kein Reason-Argument; abonnieren Sie `ApplicationEvent.ShutdownStart` für
  `{ reason, details }`)** – leicht abweichende API.

## Siehe auch {#see-also}

- [Concepts / Design Principles](../concepts/design-principles.md)
- [Recipes / API service stack](../recipes/api-service.md) – das
  Titan-Äquivalent zur klassischen NestJS-REST-API
