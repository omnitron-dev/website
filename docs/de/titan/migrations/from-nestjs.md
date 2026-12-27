---
sidebar_position: 2
id: "de/titan/migrations/from-nestjs"
slug: "/de/docs/titan/migrations/from-nestjs"
title: "Von NestJS"
description: "Konzept-für-Konzept-Zuordnung von NestJS zu Titan."
locale: "de"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# Von NestJS {#from-nestjs}

NestJS und Titan verfolgen einen Decorator-gesteuerten, Container-zentrierten
Ansatz – die meisten Konzepte lassen sich direkt abbilden. Die echten Unterschiede liegen
dort, wo Titan andere Entscheidungen getroffen hat; diese Seite benennt sie
ausdrücklich, damit Sie nicht gegen das Framework arbeiten.

## Auf einen Blick {#at-a-glance}

| NestJS                              | Titan                                              | Hinweis                              |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Gleiche Struktur                     |
| `@Injectable()`                     | `@Injectable()`                                    | Identisch                            |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC-Contract, keine HTTP-Route       |
| `@Get()` / `@Post()` usw.           | `@Public()`                                        | Transportunabhängige Freigabe        |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Identisch                            |
| `@Optional()`                       | `@Optional()`                                      | Identisch                            |
| `@Global()`                         | `@Global()` + `global: true` bei DynamicModule     | Beides verfügbar                     |
| `OnModuleInit`                      | `OnInit`                                           | Leicht abweichender Name             |
| `OnModuleDestroy`                   | `OnDestroy`                                        | Leicht abweichender Name             |
| `OnApplicationBootstrap`            | `OnStart`                                          | Leicht abweichender Name             |
| `OnApplicationShutdown`             | `OnStop`                                           | Plus `OnDestroy` für Finalisierung   |
| `ModuleRef.get()`                   | `app.resolve(Token)` oder `container.resolve(Token)` | Gleiche Idee                       |
| `DynamicModule`                     | `DynamicModule`                                    | Gleiche Struktur                     |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Gleiche Patterns                     |
| `HttpException` / `RpcException`    | `TitanError` und Unterklassen                      | Andere Hierarchie                    |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integriert)                        | Ähnlich, Multi-Source-Merge          |
| `Logger`                            | `LoggerService` (integriert, Pino-basiert)         | 4 Level                              |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Gleiches `@Cron`- / `@Interval`-Pattern |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Natives Multi-Tier (L1/L2)           |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Drei Algorithmen                     |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (Cron) + `NotificationsModule` (rotif) | Andere Aufteilung              |
| Guards (`@UseGuards`)               | `@Auth(...)` oder Middleware über Netron           | Auth-spezifische Oberfläche          |
| Interceptors                        | RPC-Middleware (pro Aufruf) + DI-Middleware (pro Auflösung) | Zwei getrennte Ebenen      |
| Pipes (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Zod-Schemas statt class-validator    |
| Filters (`@UseFilters`)             | Error-Klassenhierarchie + Middleware               | Fehler sind Werte, keine Events      |

## Der größte Unterschied — Controller vs. Services {#the-biggest-delta--controllers-vs-services}

Das größte Umdenken: NestJS-Controller sind HTTP-gebunden (`@Get`,
`@Post`, `@Param`, `@Body`). Titans `@Service` ist **transportunabhängig**.
Dieselbe Service-Klasse ist über HTTP, WebSocket, TCP und Unix erreichbar –
das Framework leitet unabhängig vom Transport an denselben Methodenkörper weiter.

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

URLs und Parameter-Mapping sind nicht länger Teil des Contracts.
Clients rufen direkt `users.findById('u_42')` auf – das Wire-Format
ist Sache des Frameworks.

→ Siehe [Netron / Services](../netron/services.md) für die vollständige
Contract-Semantik.

## Lifecycle-Hooks {#lifecycle-hooks}

| NestJS-Interface             | Titan-Interface         | Wird ausgelöst                           |
| ---------------------------- | ----------------------- | ---------------------------------------- |
| `OnModuleInit`               | `OnInit`                | Nach der Konstruktion, vor dem Start     |
| `OnApplicationBootstrap`     | `OnStart`               | Sobald alle `onInit` abgeschlossen sind  |
| `OnApplicationShutdown(sig)` | `OnStop`                | Bei `app.stop()` (in umgekehrter Abhängigkeitsreihenfolge) |
| `OnModuleDestroy`            | `OnDestroy`             | Abschließende Cleanup-Phase              |

Ordnen Sie Ihre bestehenden Hooks entsprechend zu. Das `signal`-Argument von
`OnApplicationShutdown` wird zu einer `ShutdownReason` – aber die
`OnStop`-Interface-Methode nimmt kein Argument entgegen. Wenn Sie den
Grund benötigen, registrieren Sie einen Shutdown-Handler über `app.onStop((reason, details) => …)`, der ihn erhält.

→ [Application / Lifecycle](../application/lifecycle.md)

## Validierung — class-validator → Zod {#validation--class-validator--zod}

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

Das Schema **ist** der Typ. Keine separate DTO-Klasse, keine Decorator-Flut;
`z.infer` liefert Ihnen exakte Compile-Time-Typen.

→ [Validation / Contracts](../validation/contracts.md)

## Fehler — Exception-Filter → typisierte Fehler {#errors--exception-filters--typed-errors}

NestJS fängt Fehler über Filter ab:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: Fehler sind Werte; das Framework serialisiert sie über das
Netzwerk hinweg unter Beibehaltung ihrer Klasse.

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

Keine Filter-Klassen erforderlich. Die Fehlerklasse ist der Wire-Contract.

→ [Fehler](../errors/overview.md)

## DI-Scopes {#di-scopes}

| NestJS-Scope       | Titan-Äquivalent (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (kein Pendant)     | `Scope.Scoped`           |

Dazu kommt Titans [kontextuelle Injektion](../di/contextual-injection.md) –
ein Token, mehrere Provider, ausgewählt pro Request-Kontext. Das ist
das Nächste, was Titan zu NestJS' Request-Scoped-Providern hat, deckt aber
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
`(ctx, next)`-Funktion, die auf der `MiddlewarePipeline` des HTTP-Servers
registriert wird (es gibt kein `netron.use()`); der HTTP-Server
verbindet Auth bereits – der App-Bootstrap fügt den Rest hinzu:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) und
[Netron / Authentication](../netron/authentication.md)

## Modul-Helfer {#module-helpers}

NestJS bietet für Tests Helfer wie `Test.createTestingModule()`.
Titan überschreibt einen Provider, indem er **zuletzt** registriert wird – übergeben Sie
das `providers`-Tupel-Array an `Application.create`; die Einträge werden
nach den eigenen Providern der Module verdrahtet, sodass die letzte Registrierung für ein
Token gewinnt:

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

→ [Testing / DI-Overrides](../testing/di-overrides.md)

## Migrationsreihenfolge — empfohlen {#migration-order--recommended}

1. **Bootstrap.** Verschieben Sie den Einstiegspunkt in `Application.create`;
   überbrücken Sie Legacy-Provider über `providers: [[TOKEN, { useValue: ... }]]`.
2. **Ein Modul.** Wählen Sie ein risikoarmes Feature-Modul; konvertieren Sie
   Controller → `@Service`, DTOs → Zod, Guards → `@Auth`.
3. **Lifecycle.** Benennen Sie `OnModuleInit` → `OnInit` usw. um.
4. **Fehler.** Ersetzen Sie `HttpException`-Instanzen durch den `Errors`-Namespace.
5. **Konfiguration / Logging.** Entfernen Sie `@nestjs/config` und `Logger` –
   die integrierten Äquivalente werden automatisch geladen.
6. **Modul für Modul wiederholen.** Strangler-Fig-Muster – kein Big Bang.

## Was Sie gewinnen {#what-you-gain}

- **Transportunabhängiges RPC.** Derselbe Service über HTTP / WS / TCP /
  Unix ohne Duplizierung von Handlern.
- **Native Zeitreihen-Metriken.** Kein prom-client; integrierte Storage-Backends.
- **Durchgängig typisierte Fehler.** Fehler werden als Klassen übertragen, nicht als
  Statuscodes.
- **Optionale Modulpakete.** Installieren Sie das ausgewählte Modul und seine deklarierten
  Abhängigkeiten. Der Titan-Core selbst enthält bereits Logging, Validierung und Transporte.

## Was anders ist (nicht besser oder schlechter, einfach anders) {#whats-different-not-better-or-worse-just-different}

- **Validierung erfolgt über Zod, nicht über class-validator.** Wenn Ihre Codebasis
  stark auf mit Decorators versehene DTO-Klassen setzt, bedeutet die Umstellung echten Aufwand.
- **Keine `@Get('/path')`-Semantik.** RPC-first bedeutet, in
  Service-Methoden statt in URL-Routen zu denken.
- **`OnApplicationShutdown(signal)` → `OnStop` (kein Argument);
  die `ShutdownReason` wird an Handler übergeben, die über
  `app.onStop((reason, details) => …)` registriert sind** – leicht abweichende API.

## Siehe auch {#see-also}

- [Konzepte / Designprinzipien](../concepts/design-principles.md)
- [Rezepte / API-Service-Stack](../recipes/api-service.md) – das
  Titan-Äquivalent zur kanonischen NestJS-REST-API
