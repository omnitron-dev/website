---
sidebar_position: 4
id: "de/titan/di/tokens"
slug: "/de/docs/titan/di/tokens"
title: "Token"
description: "Klassen-, Symbol-, Multi-, Lazy-, Async-, Optional-, Config- und Stream-Token – die Token-Familie."
locale: "de"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# Token {#tokens}

Ein Token ist der Schlüssel, den der Container zum Nachschlagen eines Providers verwendet. Nexus bietet eine umfangreiche Familie von Token-Konstruktoren für unterschiedliche Anwendungsfälle.

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## Token-Interface {#token-interface}

Jedes Token implementiert:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Das Phantom-Feld `type?: T` trägt den Werttyp für die Prüfung zur Compile-Zeit; zur Runtime werden Token über Referenzgleichheit abgeglichen (Identität = Symbol `id`).

## Token-Arten {#token-kinds}

### Klassen-Token – die Klasse selbst {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Wenn Sie eine konkrete Klasse haben, **ist** die Klasse das Token. Dies ist die idiomatische Form für Service-Klassen.

### Symbol-Token – `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Der Name dient sowohl als Debug-Label **als auch** als Registry-Schlüssel: `createToken` cacht nach Namen in einer prozessglobalen Registry, sodass zwei Aufrufe von `createToken('Logger')` (ohne Metadaten) **dieselbe** Token-Instanz zurückgeben. Zur Runtime werden Token weiterhin über ihre `symbol`-Identität abgeglichen – die Registry garantiert lediglich, dass diese Identität für einen bestimmten Namen geteilt wird.

Verwendung für: Interfaces, Konfigurations-Bundles, Typen von Drittanbietern.

### Multi-Token – `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

Verwendung für: Plugin-Registrierung, Middleware-Ketten, Validatoren. Siehe [Multi-Injection](./multi-injection.md).

### Optional-Token – `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` unterscheidet diese zur Runtime.

### Lazy-Token – `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Kennzeichnet das Token als Lazy (`isLazy: true`); kombinieren Sie es mit `container.resolveLazy(AUTH)`, um die Instanziierung bis zur ersten Verwendung aufzuschieben. Nützlich zum Aufbrechen zirkulärer Import-Graphen. Siehe [Zirkuläre Abhängigkeiten](./circular-dependencies.md).

### Async-Token – `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Config-Token – `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Ein typisiertes Token speziell für Konfigurations-Bundles. Das Modul `@omnitron-dev/titan/module/config` verwendet diese intern.

### Stream-Token – `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Ein Token für Streaming-Werte (Async Iterables). Wird in fortgeschrittenen Patterns verwendet, bei denen der Provider fortlaufend Daten liefert.

### Scoped-Token – `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Betten Sie einen Standard-Scope direkt in das Token ein; Provider, die für dieses Token registriert werden, erben den Scope, sofern er nicht explizit überschrieben wird.

## Hilfsfunktion Klasse → Token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Nützlich, wenn Sie das Token weiterreichen müssen (Logs, Fehlermeldungen), ohne es erneut aus der Klasse abzuleiten.

## Token injizieren {#injecting-tokens}

Verwenden Sie in einer Klasse `@Inject(TOKEN)` für Nicht-Klassen-Token:

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

Klassen-Token benötigen kein `@Inject` – Titan nutzt die von TypeScript ausgegebenen Konstruktor-Metadaten. Symbol-basierte Token benötigen immer `@Inject`, da TypeScript sie nicht ausgeben kann.

## Token-Eindeutigkeit {#token-uniqueness}

Token werden zur Runtime über ihre `symbol`-Identität abgeglichen, und `createToken` hinterlegt diese Identität mit einer prozessglobalen, namensbasierten Registry: Zwei Aufrufe von `createToken('Logger')` (ohne Metadaten) geben **dasselbe** Token zurück. Die Übergabe von Metadaten umgeht den Cache und liefert ein neues, nicht gecachtes Token.

Der Übersichtlichkeit halber sollten Sie ein gemeinsam genutztes Token dennoch einmalig in einem geteilten Modul deklarieren und überall importieren, statt sich darauf zu verlassen, dass die namensbasierte Registry unabhängig erzeugte Token zusammenführt.

## Token-Namenskonventionen {#token-naming-conventions}

| Konvention          | Beispiel                           |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Beschreibender Name | `'Logger'`, `'DatabasePool'`       |
| Suffix `_TOKEN`     | `LOGGER_TOKEN` (Ökosystem-Module)  |
| Suffix `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

Ökosystem-Module (`titan-cache`, `titan-redis` usw.) verwenden für ihre exportierten Token durchgängig das Suffix `_TOKEN`.

## Anti-Patterns {#anti-patterns}

- **String-Token.** Manche DI-Frameworks akzeptieren `'logger'` als Token; Nexus tut dies nicht. Verwenden Sie `createToken` für typisierte Identität.
- **In der Implementierungsdatei deklarierte Token.** Ein Konsument, der `LOGGER` injiziert, sollte nicht die Implementierung importieren müssen, nur um das Token zu erhalten. Platzieren Sie Token in einer separaten Datei (oder einem `*.tokens.ts`-Barrel), die auch die Implementierung importiert.
- **Erneutes Erzeugen von Token an den Verwendungsstellen.** Obwohl `createToken` reine Namen über seine globale Registry abgleicht, ist das erneute Ableiten eines Tokens an jeder Aufrufstelle fehleranfällig (ein Tippfehler oder ein beliebiges Metadaten-Argument bricht die Identität). Importieren Sie immer dieselbe Token-Instanz.
