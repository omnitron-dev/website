---
sidebar_position: 1
id: "de/titan/decorators/index"
slug: "/de/docs/titan/decorators"
title: "Dekoratoren"
description: "Jeder Dekorator, den Titan mitbringt – was er tut, wann Sie ihn einsetzen und was Sie importieren."
locale: "de"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# Dekoratoren {#decorators}

Die Dekoratoren von Titan stammen aus zwei Importpfaden:

| Importpfad                             | Umfang                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Kernsatz: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Vollständiger Satz: alle oben genannten plus `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` sowie Hilfsfunktionen für eigene Dekoratoren (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

Importieren Sie im Alltag den Kernsatz über den Haupteinstiegspunkt. Greifen
Sie auf den Unterpfad `/decorators` zurück, wenn Sie die zusätzlichen Dekoratoren benötigen.

## Klassenebene {#class-level}

### `@Module(options)` {#moduleoptions}

Kennzeichnet eine Klasse als Modul. Ohne diesen Dekorator ist die Klasse
für die Modul-Registry unsichtbar.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Module definieren](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Kennzeichnet eine Klasse als per DI auflösbar. Der Container kann sie instanziieren;
ihre Konstruktorparameter werden als Abhängigkeiten aufgelöst.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` impliziert `@Injectable()`. Verwenden Sie `@Injectable()` für
Hilfsklassen, die keine Services sind (Repositories, Mapper, interne Hilfsfunktionen).

→ [Provider](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Kennzeichnet eine Klasse als Netron-RPC-Service.

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

Der qualifizierte Bezeichner lautet `name@version`. Der Name muss auf
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` passen — ausschließlich lateinische
Buchstaben, Ziffern und Punkte (Punkte für Namespacing). Falls eine Version
angegeben wird, muss es sich um gültiges Semver handeln.

`@Service` impliziert `@Injectable()`.

→ [Netron-Services](../netron/services.md)

### Scope-Kurzformen {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` und `Transient` werden ebenfalls über den Haupteinstiegspunkt
re-exportiert; `Scoped` und `Request` befinden sich in `/decorators`.

→ [Scopes](../di/scopes.md)

### `@Global()` {#global}

Kennzeichnet ein Modul als global — seine Exporte sind für jedes Modul
in der Anwendung ohne explizite Importe sichtbar.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Setzen Sie diesen Dekorator sparsam ein. Er ist für Framework-Infrastruktur vorgesehen.

## Methodenebene — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Stellt eine Methode (oder Property) über Netron bereit. Das Optionsobjekt kann
`auth`, `transports`, `readonly`, `holds` sowie reine Metadaten-Felder
(`rateLimit`, `cache`, `audit`, `prefetch`) enthalten. Methoden ohne `@Public`
sind innerhalb des Prozesses sichtbar, aber nicht per RPC aufrufbar.

> **Erzwungene vs. reine Metadaten-Felder:** Zur Laufzeit erzwingt Netron `auth`,
> `transports`, `readonly` und `holds` (`holds: true` schließt die Wartezeit von
> Long-Polling aus den HTTP-Latenzfenstern aus). Die Felder `rateLimit`, `cache`,
> `audit` und `prefetch` speichern lediglich Reflect-Metadaten — Titan/Netron erzwingt
> anhand dieser Felder **keine** Ratenbegrenzung, kein Response-Caching, kein Auditing
> und kein Prefetching automatisch. Verwenden Sie `TransportRequestLimiter` /
> `@omnitron-dev/titan-ratelimit`, `@omnitron-dev/titan-cache` oder Netron-Middleware,
> wenn Sie eine Durchsetzung zur Laufzeit benötigen.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` ist **Opt-in**. Standardmäßig sind Methoden intern — Methoden, die
innerhalb des Prozesses unproblematisch sind, sollten ohne explizite Entscheidung
nicht stillschweigend per RPC aufrufbar werden.

Die `transports`-Liste eines Members schränkt die eigene Liste des Services ein;
sie kann diese nicht erweitern. Weglassen bedeutet uneingeschränkt und `[]`
verweigert alle Remote-Transporte. Dieselbe Regel gilt für Methoden und Properties
sowie für HTTP- und persistente Transporte. Siehe
[Transport-Grenzen](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` und ein separates `@Auth(...)` lassen sich in
beliebiger Dekorator-Reihenfolge kombinieren; Transport-Optionen heben niemals
die Autorisierungsanforderungen auf.

### `@Auth(config)` {#authconfig}

Konfiguriert Authentifizierung und Autorisierung für eine Methode. Verwenden Sie
diesen Dekorator zusammen mit `@Public()` für eine sauberere Trennung der
Zuständigkeiten. Die Struktur von `AuthConfig`:

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

Das Policy-Framework (siehe `BuiltInPolicies` in
`@omnitron-dev/titan/netron/auth`) stellt wiederverwendbare Policies wie
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission` und ähnliche bereit.

→ [Netron-Authentifizierung](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Speichert Rate-Limit-Metadaten per Reflect (`method:rateLimit`) auf einer Methode
mithilfe von `RateLimitConfig` aus `@omnitron-dev/titan/netron/auth`:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` besitzt keine Top-Level-Eigenschaft `limit` — Limits werden über
`defaultTier` und `tiers` konfiguriert (jedes `RateLimitTier` erfordert `name: string`).

> **Nur Metadaten:** `@RateLimit` aus `@omnitron-dev/titan/decorators` hängt
> lediglich Reflect-Metadaten an; Netron erzwingt diese während des Dispatchings
> **nicht** automatisch. Um Rate-Limits zur Laufzeit durchzusetzen, verwenden Sie
> `TransportRequestLimiter` am Transport, Netron-HTTP-Rate-Limit-Middleware oder
> den wrappenden `@RateLimit`-Dekorator aus `@omnitron-dev/titan-ratelimit`
> (der `windowMs` statt `window` akzeptiert).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Speichert Cache-Metadaten per Reflect (`method:cache`) auf einer Methode:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **Nur Metadaten:** `@Cache` aus `@omnitron-dev/titan/decorators` wrappt und
> cached den Methodenaufruf selbst **nicht** — der Dekorator speichert nur
> Metadaten für eigene Interceptoren oder Tooling. Für echtes Caching injizieren
> Sie `CacheService` aus `@omnitron-dev/titan-cache` oder verwenden Sie `@Memoize()`
> für In-Memory-Memoisation pro Instanz.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` und `@Contract(contract)` {#validateschema-options-and-contractcontract}

Validiert Eingaben (und optional Ausgaben) gegen Zod-Schemas.

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` ist ein **Methoden**-Dekorator. Er erwartet ein `MethodContract`-Optionsobjekt
(`{ input?, output?, errors?, stream?, options? }`) aus Zod-Schemas — kein bloßes
Schema und kein Parameter-Dekorator.

Weitere Validierungs-Exporte aus `@omnitron-dev/titan/decorators`: `ValidateInput`,
`ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`
(Dekorator auf Klassenebene), `contract` (Builder) und `Contracts` (Namespace
mit Contract-Vorlagen wie `Contracts.crud(...)`).

→ [Validierung](../validation/overview.md)

## Methodenebene — Hilfsdekoratoren {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoisation von Methodenergebnissen pro Instanz, indiziert über `JSON.stringify`
der Argumente. Ausschließlich im Arbeitsspeicher; lebt so lange wie die Instanz.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Wiederholt die Methode bei Fehlschlägen mit einer **festen** Verzögerung zwischen
den Versuchen. `attempts` ist standardmäßig 3, `delay` 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Für exponentielles Backoff und Prädikat-Filterung direkt als Dekorator verwenden
Sie `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` aus
`@omnitron-dev/titan/decorators`, oder kombinieren Sie `computeBackoff` aus
`@omnitron-dev/titan/utils` mit Ihrer eigenen Retry-Schleife. Siehe
[Resilienz / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Kennzeichnet die Methode als veraltet (deprecated) und **protokolliert bei jedem
Aufruf eine Warnung** (über `logger` / `_logger` / `log` der Instanz oder über eine
Fallback-Konsolenwarnung).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Zusätzliche Utility-Methoden-Interceptoren (sowie `TimeoutError`), die aus
`@omnitron-dev/titan/decorators` exportiert werden. Im Gegensatz zu reinen
Metadaten-RPC-Dekoratoren wrappen diese `descriptor.value` zur Laufzeit.

## Parameterebene {#parameter-level}

### `@Inject(token)` {#injecttoken}

Gibt das DI-Token für diesen Parameter an. Erforderlich für Symbol-Tokens
und Multi-Tokens; optional für Klassen-Tokens (werden automatisch aus den
Konstruktor-Metadaten erkannt).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Macht die Abhängigkeit optional. Wenn kein Provider registriert ist, erhält der
Parameter `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Injiziert alle Provider, die für ein Multi-Token registriert sind.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Injiziert `token` bedingt, wenn `condition(context)` zutrifft, und greift
andernfalls auf `fallback` zurück.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Injiziert Werte aus Konfigurationsquellen. `@Value` löst über einen
Konfigurationsbaum auf; `@InjectEnv` liest `process.env`; `@InjectConfig` liest
über `ConfigService` (siehe [Konfiguration](../configuration/overview.md)).

## Property-Ebene {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Property-Dekorator** (kein Konstruktorparameter-Dekorator), der einen
Lazy-Getter auf der Klassen-Property definiert und die Abhängigkeit beim ersten
Zugriff auflöst. Dient dazu, zirkuläre Abhängigkeiten aufzubrechen.

→ [Zirkuläre Abhängigkeiten](../di/circular-dependencies.md)

## Lifecycle-Dekoratoren {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Kennzeichnet Methoden, die während der Lifecycle-Phasen `onInit` / `onDestroy`
ausgeführt werden.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Entspricht der Implementierung der Interfaces `OnInit` / `OnDestroy`. Siehe
[Lifecycle-Dekoratoren](./lifecycle.md).

## Reihenfolge der Dekoratoren {#decorator-order}

Unterscheiden Sie zwischen **Metadaten-Dekoratoren** und **wrappenden Interceptoren**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` und `@Validate` rufen lediglich
  `Reflect.defineMetadata(...)` auf. Sie in beliebiger Reihenfolge zu stapeln
  erzeugt exakt dieselben Metadaten; die Ausführungsreihenfolge zur Aufrufzeit
  wird von der Request-Pipeline von Netron bestimmt, nicht von der
  Deklarationsreihenfolge.
- Wrappende Interceptoren, die mit `createMethodInterceptor` erstellt wurden (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`), wrappen
  `descriptor.value`, sodass der äußerste Wrapper beim Eintritt zuerst und bei der
  Rückkehr zuletzt läuft.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Siehe [Methoden-Traits](./method-traits.md) für Hinweise zur Kombination.

## Anti-Patterns {#anti-patterns}

- **Private Methoden mit `@Public` dekorieren.** Private Methoden sind nicht
  dafür gedacht, von außen aufgerufen zu werden; sie per RPC aufrufbar zu machen
  ist ein Sicherheitsrisiko.
- **Erwarten, dass `@RateLimit` oder `@Cache` aus `@omnitron-dev/titan/decorators`
  Limits oder Caching zur Laufzeit durchsetzen.** Sie schreiben ausschließlich
  Reflect-Metadaten; verwenden Sie `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` und `@omnitron-dev/titan-cache` für die
  Durchsetzung zur Laufzeit.
- **`@Memoize` für instanzübergreifendes Caching verwenden.** Memoisation gilt
  nur pro Instanz. Für gemeinsames Caching über Aufrufe und Instanzen hinweg
  injizieren Sie `CacheService` aus `@omnitron-dev/titan-cache`.
- **Konstruktoren dekorieren.** Dekoratoren auf Konstruktoren haben in Titan
  keine Wirkung — das Framework liest Dekoratoren auf Klassenebene, nicht auf
  Konstruktorebene. Verschieben Sie die Metadaten auf die Klasse.
