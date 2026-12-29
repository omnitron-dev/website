---
sidebar_position: 2
id: "de/titan/migrations/from-nestjs"
slug: "/de/docs/titan/migrations/from-nestjs"
title: "Von NestJS"
description: "Konzept-für-Konzept-Zuordnung von NestJS zu Titan."
locale: "de"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# Von NestJS {#from-nestjs}

NestJS und Titan verfolgen beide einen Decorator-gestützten, Container-zentrierten
Ansatz – die meisten Konzepte lassen sich direkt übertragen. Die eigentlichen Unterschiede
liegen dort, wo Titan andere Entscheidungen getroffen hat; diese Seite hebt sie
ausdrücklich hervor, damit Sie nicht gegen das Framework arbeiten.

## Auf einen Blick {#at-a-glance}

| NestJS                                 | Titan                                                  | Hinweis                                    |
| -------------------------------------- | ------------------------------------------------------ | ------------------------------------------ |
| `@Module()`                            | `@Module()`                                            | Gleicher Aufbau                            |
| `@Injectable()`                        | `@Injectable()`                                        | Identisch                                  |
| `@Controller()`                        | `@Service({ name, version })`                          | RPC-Vertrag, keine HTTP-Route              |
| `@Get()` / `@Post()` usw.              | `@Public()`                                            | Transportunabhängige Freigabe              |
| `@Inject(TOKEN)`                       | `@Inject(TOKEN)`                                       | Identisch                                  |
| `@Optional()`                          | `@Optional()`                                          | Identisch                                  |
| `@Global()`                            | `@Global()` + `global: true` auf DynamicModule         | Beides verfügbar                           |
| `OnModuleInit`                         | `OnInit` (`onInit()` auf Providern)                    | Leicht abweichender Name                   |
| `OnModuleDestroy`                      | `OnDestroy` (`onDestroy()` / `dispose()` auf Providern) | Leicht abweichender Name                   |
| `OnApplicationBootstrap`               | `@Module` `onStart(app)` / `app.onStart()`             | Modul-/Anwendungsebene (nicht auf Providern) |
| `OnApplicationShutdown`                | `@Module` `onStop(app)` / `app.onStop()`               | Modul-/Anwendungsebene (nicht auf Providern) |
| `ModuleRef.get()`                      | `app.resolve(Token)` oder `container.resolve(Token)`   | Gleiches Prinzip                           |
| `DynamicModule`                        | `DynamicModule`                                        | Gleicher Aufbau                            |
| `forRoot / forRootAsync`               | `forRoot / forRootAsync`                               | Gleiche Muster                             |
| `HttpException` / `RpcException`       | `TitanError` und Unterklassen                          | Andere Vererbungshierarchie                |
| `ConfigModule` (`@nestjs/config`)      | `ConfigModule` (integriert)                            | Ähnlich, Zusammenführung aus mehreren Quellen |
| `Logger`                               | `LoggerService` (integriert, auf Basis von pino)       | 6 Level (`trace`..`fatal` + `silent`)      |
| `ScheduleModule` (`@nestjs/schedule`)  | `SchedulerModule` (`titan-scheduler`)                  | Gleiches `@Cron`- / `@Interval`-Muster     |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)                     | Natives Multi-Tier-Caching (L1/L2)         |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)             | Drei Algorithmen                           |
| `BullModule` / `BullMQModule`          | `SchedulerModule` (Cron) + `NotificationsModule` (rotif) | Andere Aufteilung                          |
| Guards (`@UseGuards`)                  | `@Auth(...)` oder Middleware über Netron               | Authentifizierungsspezifische API          |
| Interceptors                           | RPC-Middleware (pro Aufruf) + DI-Middleware (pro Auflösung) | Zwei getrennte Ebenen                      |
| Pipes (`@UsePipes`)                    | `@Validate({ input: schema })` / `@Contract(...)`      | Zod-Schemas statt class-validator          |
| Filters (`@UseFilters`)                | Fehlerklassenhierarchie + Middleware                   | Fehler sind Werte, keine Events            |

## Der größte Unterschied – Controller vs. Services {#the-biggest-delta--controllers-vs-services}

Die größte Umstellung beim Umdenken: NestJS-Controller sind HTTP-orientiert
(`@Get`, `@Post`, `@Param`, `@Body`). Titans `@Service` ist
**transportunabhängig**. Dieselbe Service-Klasse ist über HTTP, WebSocket,
TCP und Unix erreichbar – das Framework leitet Aufrufe unabhängig davon an
denselben Methodenrumpf weiter.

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

URLs und Parameter-Mapping sind nicht mehr Teil des Vertrags.
Clients rufen direkt `users.findById('u_42')` auf – das Übertragungsformat
übernimmt das Framework.

→ Die vollständige Vertragssemantik finden Sie unter
[Netron / Services](../netron/services.md).

## Lifecycle-Hooks {#lifecycle-hooks}

| NestJS-Interface             | Titan-Äquivalent                                       | Zeitpunkt der Ausführung                   |
| ---------------------------- | ------------------------------------------------------ | ------------------------------------------ |
| `OnModuleInit`               | `OnInit` (`onInit()` auf `@Injectable` / `@Service`)   | Nach der Instanziierung, vor dem Start     |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Sobald `onInit` der Provider abgeschlossen ist |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Bei `app.stop()` (in umgekehrter Reihenfolge) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` auf Providern) | Abschließende Bereinigungsphase des DI-Containers |

Beachten Sie, dass Nexus DI `onInit()` und `onDestroy()` / `dispose()`
ausschließlich auf `@Injectable()`- / `@Service()`-Providern aufruft –
platzieren Sie `onStart(app)` und `onStop(app)` auf `@Module`-Klassen oder
registrieren Sie Callbacks über `app.onStart()` / `app.onStop()`.
Weder `onStop(app)` auf einem Modul noch `app.onStop(() => ...)` erhält den
`ShutdownReason`; abonnieren Sie
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`, wenn Sie
den Grund für das Herunterfahren benötigen.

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

Titan verwendet Zod (re-exportiert aus `@omnitron-dev/titan/validation`):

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

Das Schema **ist** der Typ. Keine separate DTO-Klasse, keine
Decorator-Flut; `z.infer` liefert Ihnen exakte Typen zur Kompilierzeit.

→ [Validierung / Verträge](../validation/contracts.md)

## Fehler – Exception-Filter → typisierte Fehler {#errors--exception-filters--typed-errors}

NestJS fängt Fehler über Filter ab:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: Fehler sind Werte; das Framework serialisiert sie über die
Leitung, wobei ihre Klasse erhalten bleibt.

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

Es werden keine Filterklassen benötigt. Die Fehlerklasse ist der Übertragungsvertrag.

→ [Fehler](../errors/overview.md)

## DI-Scopes {#di-scopes}

| NestJS-Scope      | Titan-Äquivalent (Nexus) |
| ----------------- | ------------------------ |
| `Scope.DEFAULT`   | `Scope.Singleton`        |
| `Scope.REQUEST`   | `Scope.Request`          |
| `Scope.TRANSIENT` | `Scope.Transient`        |
| (keine Entsprechung) | `Scope.Scoped`        |

Hinzu kommt Titans [kontextabhängige Injektion](../di/contextual-injection.md) –
ein Token, mehrere Provider, ausgewählt je nach Request-Kontext. Das
kommt NestJS' Request-scoped Providern am nächsten, deckt aber noch mehr
Anwendungsfälle ab (pro Mandant, pro Feature-Flag, pro Umgebung).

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

Oder registrieren Sie RPC-Middleware global. Middleware ist eine einfache
`(ctx, next)`-Funktion, die auf der `MiddlewarePipeline` des HTTP-Servers
registriert wird (es gibt kein `netron.use()`); der HTTP-Server bindet
die Authentifizierung bereits ein – das App-Bootstrap ergänzt den Rest:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) und
[Netron / Authentifizierung](../netron/authentication.md)

## Modul-Hilfsfunktionen {#module-helpers}

NestJS bietet für Tests Hilfsfunktionen wie `Test.createTestingModule()`.
Titan überschreibt einen Provider, indem dieser **als Letzter** registriert wird –
übergeben Sie das `providers`-Tupel-Array an `Application.create`; die Einträge
werden nach den moduleigenen Providern verdrahtet, sodass die letzte Registrierung
für ein Token gewinnt:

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

→ [Testing / DI-Overrides](../testing/di-overrides.md)

## Empfohlene Migrationsreihenfolge {#migration-order--recommended}

1. **Bootstrap.** Verschieben Sie den Einstiegspunkt in `Application.create`;
   überbrücken Sie Legacy-Provider über `providers: [[TOKEN, { useValue: ... }]]`.
2. **Ein einzelnes Modul.** Wählen Sie ein wenig kritisches Feature-Modul;
   wandeln Sie Controller → `@Service`, DTOs → Zod und Guards → `@Auth` um.
3. **Lifecycle.** Benennen Sie `OnModuleInit` → `OnInit` usw. um.
4. **Fehler.** Ersetzen Sie `HttpException`-Instanzen durch den `Errors`-Namespace.
5. **Konfiguration / Logging.** Entfernen Sie `@nestjs/config` und `Logger` –
   die integrierten Äquivalente werden automatisch geladen.
6. **Modul für Modul wiederholen.** Strangler-Fig-Muster – kein Big Bang.

## Was Sie gewinnen {#what-you-gain}

- **Transportunabhängiges RPC.** Derselbe Service über HTTP / WS / TCP /
  Unix ohne doppelte Handler.
- **Native Zeitreihen-Metriken.** Kein prom-client; integrierte Speicher-Backends.
- **Durchgängig typisierte Fehler.** Fehler werden als Klassen übertragen, nicht
  als Statuscodes.
- **Optionale Modulpakete.** Installieren Sie das ausgewählte Modul und seine
  deklarierten Abhängigkeiten. Der Titan-Kern selbst enthält bereits Logging, Validierung und Transporte.

## Was anders ist (nicht besser oder schlechter, einfach anders) {#whats-different-not-better-or-worse-just-different}

- **Validierung erfolgt über Zod, nicht über class-validator.** Wenn Ihre Codebasis
  stark auf mit Decorators versehene DTO-Klassen setzt, bedeutet die Umstellung spürbaren Aufwand.
- **Keine `@Get('/path')`-Semantik.** RPC-first bedeutet, in
  Service-Methoden statt in URL-Routen zu denken.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (kein `reason`-Argument; abonnieren Sie `ApplicationEvent.ShutdownStart` für
  `{ reason, details }`)** – leicht abweichende API.

## Siehe auch {#see-also}

- [Konzepte / Designprinzipien](../concepts/design-principles.md)
- [Rezepte / API-Service-Stack](../recipes/api-service.md) – das
  Titan-Äquivalent zur kanonischen NestJS-REST-API
