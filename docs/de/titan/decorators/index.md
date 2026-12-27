---
sidebar_position: 1
id: "de/titan/decorators/index"
slug: "/de/docs/titan/decorators"
title: "Dekoratoren"
description: "Alle von Titan bereitgestellten Dekoratoren – was sie bewirken, wann Sie sie einsetzen und was Sie importieren müssen."
locale: "de"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Dekoratoren {#decorators}

Die Dekoratoren von Titan stammen aus zwei Quellen:

| Importpfad                             | Funktionsumfang                                                     |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Kernsatz: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Vollständiger Satz: alle oben genannten sowie `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

Importieren Sie für den alltäglichen Code den Kernsatz über den Haupteinstiegspunkt. Greifen Sie
auf den Subpfad `/decorators` zurück, wenn Sie die zusätzlichen Dekoratoren benötigen.

## Klassenebene {#class-level}

### `@Module(options)` {#moduleoptions}

Markiert eine Klasse als Modul. Ohne diesen Dekorator bleibt die Klasse für die
Modul-Registry unsichtbar.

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

Markiert eine Klasse als per DI auflösbar. Der Container kann sie instanziieren; ihre
Konstruktorparameter werden als Abhängigkeiten aufgelöst.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` impliziert `@Injectable()`. Verwenden Sie `@Injectable()` für
Helfer, die keine Services sind (Repositories, Mapper, interne Hilfsklassen).

→ [Provider](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Markiert eine Klasse als Netron-RPC-Service.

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

// Defaults — derived from class name
@Service()
class UsersService {}
```

Der qualifizierte Bezeichner lautet `name@version`. Der Name muss dem Muster
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` entsprechen — nur lateinische Buchstaben, Ziffern und
Punkte (Punkte für das Namespacing). Sofern eine Version angegeben wird, muss sie gültiges Semver sein.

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

`Singleton` und `Transient` werden ebenfalls über den Haupteinstiegspunkt re-exportiert;
`Scoped` und `Request` befinden sich in `/decorators`.

→ [Scopes](../di/scopes.md)

### `@Global()` {#global}

Markiert ein Modul als global — seine Exporte sind für jedes Modul
in der Anwendung ohne explizite Importe sichtbar.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Setzen Sie diesen Dekorator sparsam ein. Er ist der Framework-Infrastruktur vorbehalten.

## Methodenebene — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Stellt eine Methode (oder Eigenschaft) über Netron bereit. Das Optionsobjekt kann
Konfigurationen für `auth`, `rateLimit`, `cache`, `audit`, `prefetch`, `transports` und
`readonly` enthalten. Methoden ohne `@Public` sind innerhalb des Prozesses sichtbar, aber nicht per RPC aufrufbar.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` ist **Opt-in**. Standardmäßig sind Methoden intern — Methoden, die
innerhalb des Prozesses unproblematisch wirken, sollten nicht stillschweigend ohne
explizite Entscheidung per RPC aufrufbar werden.

Die `transports`-Liste eines Members schränkt die eigene Liste des Services ein; sie kann diese nicht
erweitern. Wird sie weggelassen, bestehen keine Einschränkungen, und `[]` verweigert alle Remote-Transporte. Dieselbe
Regel gilt für Methoden und Eigenschaften sowie für HTTP- und persistente Transporte. Siehe
[Transportgrenzen](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` und ein separates `@Auth(...)` lassen sich in beliebiger
Dekorator-Reihenfolge kombinieren; Transportoptionen heben Autorisierungsanforderungen niemals auf.

### `@Auth(config)` {#authconfig}

Konfiguriert Authentifizierung und Autorisierung für eine Methode. Verwenden Sie diesen Dekorator
zusammen mit `@Public()`, um Zuständigkeiten sauberer zu trennen. Die Struktur
von `AuthConfig`:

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

Konfiguriert das Rate-Limiting. Die Basisstruktur:

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Erweiterte (Tier-basierte) Struktur:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

Die tatsächliche `RateLimitConfig` befindet sich in
`@omnitron-dev/titan/netron/auth/rate-limiter.ts`.

Dieser Dekorator ERFASST das Limit: Er schreibt Metadaten, die von der
Autorisierungsschicht von Netron ausgelesen werden. Ein zweiter Dekorator desselben Namens, exportiert aus
`@omnitron-dev/titan-ratelimit`, UMSCHLIESST die Methode und setzt das Limit
selbst durch. Beide lassen sich am Importpfad und an ihren Optionen unterscheiden — `window`
hier, `windowMs` dort — sodass Code, der beide vermischt, zwar kompiliert, aber etwas
anderes tut, als es den Anschein hat.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Cached das Ergebnis der Methode. Die Struktur:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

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
(`{ input?, output?, errors?, stream?, options? }`)
aus Zod-Schemas — kein einzelnes Schema und kein Parameter-Dekorator.

Weitere Validierungsdekoratoren: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `Contracts` (Klassenebene), `contract` (Builder).

→ [Validierung](../validation/overview.md)

## Methodenebene — Hilfsdekoratoren {#method-level--utilities}

### `@Memoize()` {#memoize}

Instanzbezogene Memoisation von Methodenergebnissen, indiziert über `JSON.stringify`
der Argumente. Nur im Arbeitsspeicher; bleibt so lange bestehen wie die Instanz.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Wiederholt die Methode bei Fehlschlag mit einer **festen** Verzögerung zwischen den
Versuchen. `attempts` ist standardmäßig 3, `delay` 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Für exponentielles Backoff und klassifikatorgesteuerte Entscheidungen verwenden Sie den
Helper `computeBackoff` aus `@omnitron-dev/titan/utils` mit Ihrer eigenen
Retry-Schleife. Siehe [Resilienz / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Markiert die Methode als veraltet (deprecated). Dient nur den Metadaten; das Framework
protokolliert keine Warnungen.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Zusätzliche Utility-Interceptoren in
`@omnitron-dev/titan/decorators/utility.ts`. Seltener verwendet; aktuelle
Signaturen finden Sie im Quellcode.

## Parameterebene {#parameter-level}

### `@Inject(token)` {#injecttoken}

Gibt das DI-Token für diesen Parameter an. Erforderlich für Symbol-Tokens
und Multi-Tokens; optional für Klassen-Tokens (werden automatisch
aus den Konstruktor-Metadaten erkannt).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Macht die Abhängigkeit optional. Wenn kein Provider registriert ist,
erhält der Parameter `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Injiziert alle Provider, die für ein Multi-Token registriert sind.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Injiziert Werte aus Konfigurationsquellen. `@Value` löst über einen
Konfigurationsbaum auf; `@InjectEnv` liest `process.env`; `@InjectConfig` liest
über `ConfigService` (siehe [Konfiguration](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Injiziert ein Token, das erst bei der ersten Verwendung verzögert aufgelöst wird. Wird eingesetzt, um zirkuläre
Abhängigkeiten aufzubrechen.

→ [Zirkuläre Abhängigkeiten](../di/circular-dependencies.md)

## Lifecycle-Dekoratoren {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Markieren Methoden, die während der Lifecycle-Phasen `onInit` bzw. `onDestroy`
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

Beim Stapeln von Dekoratoren gilt in der Deklarationsreihenfolge **von außen nach innen**;
die Ausführung zur Aufrufzeit erfolgt **von innen nach außen**:

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Hinweise zur Stapelung finden Sie unter [Method-Traits](./method-traits.md).

## Anti-Patterns {#anti-patterns}

- **Private Methoden mit `@Public` dekorieren.** Private Methoden
  sind nicht für den Aufruf von außen gedacht; sie per RPC aufrufbar zu machen,
  stellt ein Sicherheitsrisiko dar.
- **Inline-Konfiguration vs. Dekoratoren.** `@Public({ auth: …,
  rateLimit: …, cache: … })` entspricht dem Stapeln von `@Public()
  @Auth(…) @RateLimit(…) @Cache(…)`. Wählen Sie pro Projekt einen Stil
  und bleiben Sie dabei.
- **`@Memoize` für instanzübergreifendes Caching verwenden.** Memoisation gilt
  pro Instanz. Verwenden Sie für gemeinsames Caching über Aufrufe und Clients hinweg
  `@Cache`.
- **Konstruktoren dekorieren.** Dekoratoren auf Konstruktoren bewirken
  in Titan nichts — das Framework liest Dekoratoren auf Klassenebene,
  nicht auf Konstruktorebene. Verschieben Sie die Metadaten auf die Klasse.
