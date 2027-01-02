---
sidebar_position: 2
id: "de/titan/migrations/from-nestjs"
slug: "/de/docs/titan/migrations/from-nestjs"
title: "Von NestJS"
description: "Konzept-für-Konzept-Zuordnung von NestJS auf Titan."
locale: "de"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# Von NestJS {#from-nestjs}

NestJS und Titan verfolgen beide einen Decorator-gesteuerten, Container-zentrierten Ansatz – die meisten Konzepte lassen sich direkt abbilden. Die echten Unterschiede liegen dort, wo Titan bewusste andere Entscheidungen getroffen hat; diese Seite hebt sie ausdrücklich hervor, damit Sie nicht gegen das Framework arbeiten.

## Auf einen Blick {#at-a-glance}

| NestJS                              | Titan                                              | Hinweis                              |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Gleiche Struktur                     |
| `@Injectable()`                     | `@Injectable()`                                    | Gleich                               |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC-Vertrag, keine HTTP-Route        |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Transportunabhängige Bereitstellung  |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Gleich                               |
| `@Optional()`                       | `@Optional()`                                      | Gleich                               |
| `@Global()`                         | `@Global()` + `global: true` im DynamicModule      | Beides verfügbar                     |
| `OnModuleInit`                      | `OnInit` (`onInit()` auf Providern)                | Leicht abweichender Name             |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` auf Providern) | Leicht abweichender Name        |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Modul- / App-Ebene (keine Provider)  |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Modul- / App-Ebene (keine Provider)  |
| `ModuleRef.get()`                   | `app.resolve(Token)` oder `container.resolve(Token)` | Gleiche Idee                       |
| `DynamicModule`                     | `DynamicModule`                                    | Gleiche Struktur                     |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Gleiche Muster                       |
| `HttpException` / `RpcException`    | `TitanError` und Unterklassen                      | Andere Hierarchie                    |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integriert)                        | Ähnlich, Multi-Source-Merge          |
| `Logger`                            | `LoggerService` (integriert, Pino-basiert)         | 6 Stufen (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Gleiches `@Cron`- / `@Interval`-Muster |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Natives Multi-Tier-Caching (L1/L2)   |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Drei Algorithmen                     |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (Cron) + `NotificationsModule` (rotif) | Andere Zerlegung               |
| Guards (`@UseGuards`)               | `@Auth(...)` oder Middleware über Netron           | Auth-spezifische Schnittstelle       |
| Interceptors                        | RPC-Middleware (pro Aufruf) + DI-Middleware (pro Auflösung) | Zwei getrennte Ebenen       |
| Pipes (`@UsePipes`)                 | `@Contract(...)` auf Klassenebene (automatische RPC-Eingabevalidierung) / `@Validate` mit `ValidationMiddleware` | Zod-Schemas statt class-validator |
| Filters (`@UseFilters`)             | Fehlerklassen-Hierarchie + Middleware              | Fehler sind Werte, keine Events      |

## Der größte Unterschied – Controller vs. Services {#the-biggest-delta--controllers-vs-services}

Das größte Umdenken erfordert die Transportebene: NestJS-Controller sind HTTP-gebunden (`@Get`, `@Post`, `@Param`, `@Body`). `@Service` von Titan hingegen ist **transportunabhängig**. Dieselbe Service-Klasse ist über HTTP, WebSocket, TCP und Unix erreichbar – das Framework leitet den Aufruf unabhängig vom Transport an denselben Methodenrumpf weiter.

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

URLs und Parameter-Mappings sind nicht mehr Teil des Vertrags. Clients rufen `users.findById('u_42')` direkt auf – das Wire-Format liegt in der Verantwortung des Frameworks.

→ Die vollständige Vertragssemantik finden Sie unter [Netron / Services](../netron/services.md).

## Lifecycle-Hooks {#lifecycle-hooks}

| NestJS-Interface             | Titan-Äquivalent                                       | Wird ausgelöst, wenn                    |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` auf `@Injectable` / `@Service`)   | Nach der Konstruktion, vor dem Start    |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Sobald `onInit` der Provider abgeschlossen ist |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Bei `app.stop()` (zuerst `app.onStop()`, dann `onDestroy()` der Provider, dann `onStop()` der Module in umgekehrter Reihenfolge) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` auf Providern) | Bei `app.stop()` nach `app.onStop()` und **vor** `onStop(app)` des Moduls |

Beachten Sie, dass Nexus DI `onInit()` und `onDestroy()` / `dispose()` nur auf `@Injectable()`- / `@Service()`-Providern aufruft – definieren Sie `onStart(app)` und `onStop(app)` auf `@Module`-Klassen oder registrieren Sie `app.onStart()`- / `app.onStop()`-Callbacks. Weder `onStop(app)` auf Modulebene noch `app.onStop(() => ...)` erhält den `ShutdownReason`; abonnieren Sie `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`, wenn Sie den Grund für das Herunterfahren benötigen.

→ [Anwendung / Lifecycle](../application/lifecycle.md)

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

Titan nutzt Zod (re-exportiert aus `@omnitron-dev/titan/validation`):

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

Das Schema **ist** der Typ. Keine separate DTO-Klasse, keine Flut an Decorators; `z.infer` liefert Ihnen exakte Compile-Time-Typen.

→ [Validierung / Verträge](../validation/contracts.md)

## Fehler – Exception-Filter → typisierte Fehler {#errors--exception-filters--typed-errors}

NestJS fängt Fehler über Filter ab:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: Fehler sind typisierte `TitanError`-Werte; das Framework serialisiert sie über das Netzwerk, wobei `code`, `httpStatus` und `details` erhalten bleiben.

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

Es werden keine Filterklassen benötigt. Die Fehlerklasse ist der Wire-Contract.

→ [Fehler](../errors/overview.md)

## DI-Scopes {#di-scopes}

| NestJS-Scope       | Titan-Äquivalent (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (kein Analogon)    | `Scope.Scoped`           |

Hinzu kommt Titans [kontextuelle Injection](../di/contextual-injection.md) – ein Token, mehrere Provider, ausgewählt pro Request-Kontext. Dies kommt den Request-scoped Providern von NestJS am nächsten, deckt aber noch mehr ab (pro Mandant, pro Feature-Flag, pro Umgebung).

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

Oder registrieren Sie RPC-Middleware global. Eine Middleware ist eine einfache `(ctx, next)`-Funktion, die in der `MiddlewarePipeline` des HTTP-Servers registriert wird (es gibt kein `netron.use()`); der HTTP-Server verdrahtet die Authentifizierung bereits – der App-Bootstrap fügt den Rest hinzu:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) und [Netron / Authentifizierung](../netron/authentication.md)

## Modul-Helfer {#module-helpers}

NestJS bietet Hilfsfunktionen wie `Test.createTestingModule()` für Tests. In Titan überschreiben Sie einen bereits von einem Modul registrierten Provider mit `app.register(token, def, { override: true })` vor `app.start()`, über ein Testmodul oder mit `createTestModule` aus `@omnitron-dev/testing/titan` (beachten Sie, dass `Application.create({ providers })` Root-Provider ohne `{ override: true }` hinzufügt und bei Tokens, die bereits über `modules` registriert wurden, einen `DuplicateRegistrationError` wirft):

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

→ [Testing / DI-Overrides](../testing/di-overrides.md)

## Empfohlene Migrationsreihenfolge {#migration-order--recommended}

1. **Bootstrap.** Verschieben Sie den Einstiegspunkt in `Application.create`; überbrücken Sie bestehende Provider über `providers: [[TOKEN, { useValue: ... }]]`.
2. **Ein einzelnes Modul.** Wählen Sie ein Feature-Modul mit geringem Risiko; konvertieren Sie Controller → `@Service`, DTOs → Zod und Guards → `@Auth`.
3. **Lifecycle.** Benennen Sie `OnModuleInit` → `OnInit` usw. um.
4. **Fehler.** Ersetzen Sie `HttpException`-Instanzen durch den `Errors`-Namespace.
5. **Konfiguration / Logging.** Entfernen Sie `@nestjs/config` und `Logger` – die integrierten Äquivalente werden automatisch geladen.
6. **Modul für Modul wiederholen.** Strangler-Fig-Muster – kein Big Bang.

## Was Sie gewinnen {#what-you-gain}

- **Transportunabhängiges RPC.** Derselbe Service über HTTP / WS / TCP / Unix ohne doppelte Handler.
- **Native Zeitreihen-Metriken.** Kein prom-client; integrierte Storage-Backends.
- **Durchgängig typisierte Fehler.** Fehler werden als typisierte `TitanError`-Instanzen übertragen, bei denen `code`, `httpStatus` und `details` erhalten bleiben – nicht bloß als rohe Statuscodes.
- **Optionale Modulpakete.** Installieren Sie das gewünschte Modul zusammen mit seinen deklarierten Abhängigkeiten. Der Titan-Kern selbst enthält bereits Logging, Validierung und Transporte.

## Was anders ist (nicht besser oder schlechter, einfach anders) {#whats-different-not-better-or-worse-just-different}

- **Validierung erfolgt mit Zod statt class-validator.** Wenn Ihre Codebasis stark auf DTOs mit Klassen-Decorators basiert, ist die Umstellung echte Arbeit.
- **Keine `@Get('/path')`-Semantik.** RPC-first bedeutet, in Service-Methoden zu denken statt in URL-Routen.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)` (kein `reason`-Argument; abonnieren Sie `ApplicationEvent.ShutdownStart` für `{ reason, details }`)** – leicht abweichende API.

## Siehe auch {#see-also}

- [Konzepte / Designprinzipien](../concepts/design-principles.md)
- [Rezepte / API-Service-Stack](../recipes/api-service.md) – das Titan-Äquivalent zur kanonischen NestJS-REST-API
