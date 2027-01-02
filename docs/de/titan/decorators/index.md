---
sidebar_position: 1
id: "de/titan/decorators/index"
slug: "/de/docs/titan/decorators"
title: "Dekoratoren"
description: "Alle von Titan bereitgestellten Dekoratoren – was sie bewirken, wann Sie sie einsetzen und was Sie importieren müssen."
locale: "de"
canonicalId: "titan/decorators/index"
canonicalSha256: "299358f01b185fce"
---

# Dekoratoren {#decorators}

Die Dekoratoren von Titan stammen aus zwei Importpfaden:

| Importpfad                             | Umfang                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Kernumfang: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Vollständiger Umfang: alle oben genannten sowie `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` und Hilfsfunktionen für benutzerdefinierte Dekoratoren (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` – beachten Sie, dass `CustomDecoratorConfig.hooks.onResolve` in `v0.4.51` zur Runtime nicht implementiert ist) |

Importieren Sie für den täglichen Einsatz den Kernumfang über den Haupteinstiegspunkt. Greifen Sie auf den Subpfad `/decorators` zurück, wenn Sie die erweiterten Dekoratoren benötigen.

## Klassenebene {#class-level}

### `@Module(options)` {#moduleoptions}

Markiert eine Klasse als Modul. Ohne diesen Dekorator ist die Klasse für die Modul-Registry unsichtbar.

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

Markiert eine Klasse als über Dependency Injection (DI) auflösbar. Der Container kann sie instanziieren; ihre Konstruktorparameter werden als Abhängigkeiten aufgelöst.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` impliziert `@Injectable()`. Verwenden Sie `@Injectable()` für Hilfsklassen, die keine Services sind (Repositories, Mapper, interne Utilities).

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

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

Der qualifizierte Bezeichner lautet `name@version`. Der Name muss `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` entsprechen – ausschließlich lateinische Buchstaben, Ziffern und Punkte (Punkte für Namespacing). Die Version muss, sofern angegeben, gültiges SemVer sein.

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

`Singleton` und `Transient` werden ebenfalls über den Haupteinstiegspunkt re-exportiert; `Scoped` und `Request` befinden sich in `/decorators`.

→ [Scopes](../di/scopes.md)

### `@Global()` {#global}

Markiert ein Modul als global – seine Exporte sind für jedes Modul der Anwendung ohne explizite Importe sichtbar.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Setzen Sie diesen Dekorator sparsam ein. Er ist für Framework-Infrastruktur vorgesehen.

## Methodenebene – RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Stellt eine Methode (oder Property) über Netron bereit. Das Optionsobjekt kann `auth`, `transports`, `readonly`, `holds` sowie reine Metadaten-Felder (`rateLimit`, `cache`, `audit`, `prefetch`) enthalten. Methoden ohne `@Public` sind prozessintern sichtbar, aber nicht per RPC aufrufbar.

> **Durchgesetzte vs. reine Metadaten-Felder:** Zur Runtime erzwingt Netron `auth`,
> `transports`, `readonly` und `holds` (`holds: true` schließt die Long-Poll-Wartezeit
> aus HTTP-Latenzfenstern aus). Die Felder `rateLimit`, `cache`, `audit` und
> `prefetch` speichern lediglich Reflect-Metadaten – Titan/Netron erzwingt anhand
> dieser Felder **kein** automatisches Rate-Limiting, Response-Caching, Auditing oder
> Prefetching. Verwenden Sie `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache` oder Netron-Middleware, wenn Sie eine Durchsetzung zur Runtime benötigen.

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

`@Public` ist **Opt-in**. Der Standard ist intern – Methoden, die innerhalb des Prozesses unproblematisch wirken, sollen nicht stillschweigend ohne explizite Entscheidung per RPC aufrufbar werden.

Die `transports`-Liste eines Members schränkt die Liste des Service weiter ein; sie kann sie nicht erweitern. Wird sie weggelassen, gilt keine Einschränkung; `[]` verweigert alle Remote-Transports. Dieselbe Regel gilt für Methoden und Properties sowie für HTTP- und persistente Transports. Siehe [Transportgrenzen](../netron/transports.md#configuring-transports). `@Public({ transports: [...] })` und ein separates `@Auth(...)` lassen sich in beliebiger Dekorator-Reihenfolge kombinieren; Transport-Optionen heben die Autorisierungsanforderungen niemals auf.

### `@Auth(config)` {#authconfig}

Konfiguriert Authentifizierung und Autorisierung für eine Methode. Verwenden Sie diesen Dekorator zusammen mit `@Public()` für eine sauberere Trennung der Zuständigkeiten. Die Struktur von `AuthConfig`:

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

Das Policy-Framework (siehe `BuiltInPolicies` in `@omnitron-dev/titan/netron/auth`) stellt wiederverwendbare Policies wie `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` und ähnliche bereit.

→ [Netron-Authentifizierung](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Speichert Reflect-Metadaten für das Rate-Limiting (`method:rateLimit`) an einer Methode mithilfe von `RateLimitConfig` aus `@omnitron-dev/titan/netron/auth`:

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

`RateLimitConfig` besitzt keine Top-Level-Property `limit` – Limits werden über `defaultTier` und `tiers` konfiguriert (jedes `RateLimitTier` erfordert `name: string`).

> **Nur Metadaten:** `@RateLimit` aus `@omnitron-dev/titan/decorators` hängt nur
> Reflect-Metadaten an; Netron erzwingt diese beim Dispatch **nicht** automatisch.
> Um Rate-Limits zur Runtime durchzusetzen, verwenden Sie `TransportRequestLimiter`
> am Transport, die Netron-HTTP-Rate-Limit-Middleware oder den wrappenden
> `@RateLimit`-Dekorator aus `@omnitron-dev/titan-ratelimit` (der `windowMs` statt
> `window` entgegennimmt).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Speichert Reflect-Metadaten für das Caching (`method:cache`) an einer Methode:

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

> **Nur Metadaten:** `@Cache` aus `@omnitron-dev/titan/decorators` wrappt oder cached
> den Methodenaufruf selbst **nicht** – es speichert lediglich Metadaten für eigene
> Interzeptoren oder Tooling. Für echtes Caching injizieren Sie `CacheService` aus
> `@omnitron-dev/titan-cache` oder verwenden Sie `@Memoize()` für instanzbezogene
> In-Memory-Memoisierung.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` und `@Contract(contract)` {#validateschema-options-and-contractcontract}

Hängt Zod-Schemas an eine Service-Klasse (`@Contract`) oder einzelne Methoden (`@Validate`, `@ValidateInput`, `@ValidateOutput`) an:

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **Automatischer RPC-Dispatch vs. `ValidationMiddleware`:** In `v0.4.51` erzwingt der
> Netron-RPC-Dispatch **nur** `input`-Schemas auf Klassenebene via `@Contract(...)`
> (und wirft dabei `TitanError` `400 INVALID_ARGUMENT`). Platzieren Sie `@Contract` **über**
> `@Service` (oder übergeben Sie `contract` direkt in `@Service({ name, version, contract })`),
> damit WebSocket- / TCP- / Unix-Transports die Contract-Metadaten erhalten.
> Methodendekoratoren (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`,
> `@WithValidationOptions`) sowie `output`-/`stream`-Prüfungen greifen nur dann, wenn
> sie über `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
> `wrapService` / `wrapMethod`) aus `@omnitron-dev/titan/validation` gewrappt werden.

`@Validate` ist ein **Methoden**-Dekorator, der ein `MethodContract`-Objekt (`{ input?, output?, errors?, stream?, options? }`) entgegennimmt – kein bloßes Schema und kein Parameter-Dekorator. Weitere Validierungs-Exporte aus `@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`, `contract`, `contractBuilder` sowie `Contracts` (Namespace mit Vorlagen wie `Contracts.crud(...)`).

→ [Validierung](../validation/overview.md)

## Methodenebene – Hilfsfunktionen {#method-level--utilities}

### `@Memoize()` {#memoize}

Instanzbezogene Memoisierung von Methodenergebnissen mit `JSON.stringify` der Argumente als Schlüssel. Nur im Arbeitsspeicher; existiert so lange wie die Instanz.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Wiederholt die Methode bei Fehlschlag mit einer **festen** Verzögerung zwischen den Versuchen. `attempts` ist standardmäßig 3, `delay` 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Für exponentielles Backoff und Prädikatsfilterung direkt als Dekorator verwenden Sie `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` aus `@omnitron-dev/titan/decorators`, oder kombinieren Sie `computeBackoff` aus `@omnitron-dev/titan/utils` mit Ihrer eigenen Retry-Schleife. Siehe [Resilienz / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Markiert die Methode als veraltet (deprecated) und **protokolliert bei jedem Aufruf eine Warnung** (über `logger` / `_logger` / `log` der Instanz oder über eine Fallback-Konsolenwarnung).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Zusätzliche Utility-Methodeninterzeptoren (plus `TimeoutError`), die aus `@omnitron-dev/titan/decorators` exportiert werden. Im Gegensatz zu reinen Metadaten-RPC-Dekoratoren wrappen diese `descriptor.value` zur Runtime.

## Parameterebene {#parameter-level}

### `@Inject(token)` {#injecttoken}

Gibt das DI-Token für diesen Parameter an. Erforderlich für Symbol-Tokens und Multi-Tokens; optional für Klassen-Tokens (werden automatisch anhand der Konstruktor-Metadaten erkannt).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Macht die Abhängigkeit optional. Ist kein Provider registriert, erhält der Parameter `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Injiziert alle Provider, die für ein Multi-Token registriert sind.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Injiziert `token` bedingt, wenn das argumentlose Prädikat `condition(): boolean` `true` zurückgibt, und fällt andernfalls auf `fallback` zurück.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Injiziert Werte aus Konfigurationsquellen. `@Value` löst über einen Konfigurationsbaum auf; `@InjectEnv` liest `process.env`; `@InjectConfig` liest über `ConfigService` (siehe [Konfiguration](../configuration/overview.md)).

## Property-Ebene {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Property-Dekorator** (kein Konstruktorparameter-Dekorator), der einen Lazy-Getter auf der Klassen-Property definiert und die Abhängigkeit beim ersten Zugriff auflöst. Dient zum Aufbrechen zirkulärer Abhängigkeiten.

→ [Zirkuläre Abhängigkeiten](../di/circular-dependencies.md)

## Lifecycle-Dekoratoren {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Markiert Methoden, die während der Lifecycle-Phasen `onInit` / `onDestroy` ausgeführt werden.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Entspricht der Implementierung der Interfaces `OnInit` / `OnDestroy`. Siehe [Lifecycle-Dekoratoren](./lifecycle.md).

## Reihenfolge der Dekoratoren {#decorator-order}

Unterscheiden Sie **Metadaten-Dekoratoren** von **wrappenden Interzeptoren**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` und `@Validate` rufen lediglich `Reflect.defineMetadata(...)` auf. Das Stapeln von Methoden-Metadaten-Dekoratoren in beliebiger Reihenfolge erzeugt exakt dieselben Metadaten; die Ausführungsreihenfolge zur Aufrufzeit wird durch die Request-Pipeline von Netron bestimmt, nicht durch die Deklarationsreihenfolge. (Platzieren Sie bei Klassen-Validierung `@Contract(...)` **über** `@Service(...)` – oder übergeben Sie `contract` in `@Service({ name, version, contract })` –, da Klassendekoratoren von unten nach oben ausgewertet werden und `@Contract` in bestehende `'netron:service'`-Metadaten übernimmt.)
- Wrappende Interzeptoren, die mit `createMethodInterceptor` erstellt wurden (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`), wrappen `descriptor.value`, sodass der äußerste Wrapper beim Eintritt zuerst und bei der Rückgabe zuletzt ausgeführt wird.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Hinweise zum Stapeln finden Sie unter [Methoden-Traits](./method-traits.md).

## Anti-Patterns {#anti-patterns}

- **Private Methoden mit `@Public` dekorieren.** Private Methoden sind nicht für den Aufruf von außen vorgesehen; sie per RPC aufrufbar zu machen, stellt ein Sicherheitsrisiko dar.
- **Erwarten, dass `@RateLimit` oder `@Cache` aus `@omnitron-dev/titan/decorators` Limits oder Caching zur Runtime erzwingen.** Sie schreiben lediglich Reflect-Metadaten; verwenden Sie `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` und `@omnitron-dev/titan-cache` zur Durchsetzung zur Runtime.
- **`@Memoize` für instanzübergreifendes Caching verwenden.** Memoisierung gilt pro Instanz. Für gemeinsames Caching über Aufrufe und Instanzen hinweg injizieren Sie `CacheService` aus `@omnitron-dev/titan-cache`.
- **Konstruktoren dekorieren.** Dekoratoren auf Konstruktoren haben in Titan keine Wirkung – das Framework liest Dekoratoren auf Klassenebene, nicht auf Konstruktorebene. Verschieben Sie die Metadaten auf die Klasse.
