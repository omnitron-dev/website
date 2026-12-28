---
sidebar_position: 4
id: "de/titan/di/tokens"
slug: "/de/docs/titan/di/tokens"
title: "DI-Tokens"
description: "Klassen-, Symbol-, Multi-, Lazy-, Async-, Optional-, Config- und Stream-Tokens — die Token-Familie."
locale: "de"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
---

# DI-Tokens {#tokens}

Ein Token ist der Schlüssel, den der Container zum Nachschlagen eines Providers verwendet. Nexus bietet eine umfangreiche Familie von Token-Konstruktoren für verschiedene Anwendungsfälle.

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

Das Phantom-Feld `type?: T` trägt den Werttyp für die Überprüfung zur Compile-Zeit; zur Runtime werden Tokens über Referenzgleichheit abgeglichen (Identität = `id`-Symbol).

## Token-Arten {#token-kinds}

### Klassen-Token — die Klasse selbst {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Wenn Sie eine konkrete Klasse haben, **ist** die Klasse das Token. Dies ist die idiomatische Form für Service-Klassen.

### Symbol-Token — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Der Name ist sowohl ein Debug-Label **als auch** der Registry-Schlüssel: `createToken` speichert Tokens nach Namen in einer prozessweiten Registry im Cache, sodass zwei Aufrufe von `createToken('Logger')` (ohne Metadaten) **dieselbe** Token-Instanz zurückgeben. Zur Runtime werden Tokens weiterhin anhand ihrer `symbol`-Identität abgeglichen — die Registry stellt lediglich sicher, dass diese Identität für einen gegebenen Namen geteilt wird.

Verwendung für: Interfaces, Konfigurationspakete, Typen von Drittanbietern.

### Multi-Token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Verwenden Sie `resolveAll(token)` (oder `@InjectAll(token)` aus `@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` gibt nur den ersten Provider zurück. Verwendung für: Plugin-Registrierung, Middleware-Ketten, Validatoren.
Siehe [Mehrfach-Injektion](./multi-injection.md).

### Optional-Token — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` unterscheidet diese zur Runtime.

### Lazy-Token — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Markiert das Token als lazy (`isLazy: true`); kombinieren Sie es mit `container.resolveLazy(AUTH)`, um die Instanziierung bis zur ersten Verwendung aufzuschieben. Nützlich, um zirkuläre Importgraphen aufzubrechen. Siehe [Zirkuläre Abhängigkeiten](./circular-dependencies.md).

### Async-Token — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Config-Token — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Ein typisiertes Token speziell für Konfigurationspakete. Das Modul `@omnitron-dev/titan/module/config` verwendet diese intern.

### Stream-Token — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Ein Token für gestreamte Werte (asynchrone Iterables). Wird in fortgeschrittenen Mustern eingesetzt, bei denen der Provider kontinuierlich Daten liefert.

### Scoped-Token — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Verankert einen Standard-Scope direkt im Token; gegen dieses Token registrierte Provider erben den Scope, sofern er nicht explizit überschrieben wird.

## Hilfsfunktion Klasse → Token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Nützlich, wenn Sie das Token weitergeben müssen (z. B. für Logs oder Fehlermeldungen), ohne es erneut aus der Klasse abzuleiten.

## Tokens injizieren {#injecting-tokens}

Verwenden Sie in einer Klasse `@Inject(TOKEN)` für Nicht-Klassen-Tokens:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

Klassen-Tokens benötigen kein `@Inject` — Titan nutzt die von TypeScript emittierten Konstruktor-Metadaten. Symbol-basierte Tokens benötigen immer `@Inject`, da TypeScript sie nicht emittieren kann.

## Eindeutigkeit von Tokens {#token-uniqueness}

Tokens werden zur Runtime über ihre `symbol`-Identität abgeglichen, und `createToken` hinterlegt diese Identität mit einer prozessweiten, namensbasierten Registry: Zwei Aufrufe von `createToken('Logger')` (ohne Metadaten) liefern **dasselbe** Token. Die Übergabe von Metadaten umgeht den Cache und liefert ein neues, nicht zwischengespeichertes Token.

Definieren Sie ein gemeinsam genutztes Token aus Gründen der Klarheit dennoch einmalig in einem gemeinsamen Modul und importieren Sie es überall, anstatt sich darauf zu verlassen, dass die namensbasierte Registry unabhängig erzeugte Tokens zusammenführt.

## Namenskonventionen für Tokens {#token-naming-conventions}

| Konvention            | Beispiel                           |
| --------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`     | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Aussagekräftiger Name | `'Logger'`, `'DatabasePool'`       |
| Suffix `_TOKEN`       | `LOGGER_TOKEN` (Ökosystem-Module)  |
| Suffix `_OPTIONS`     | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

Ökosystem-Module (`titan-cache`, `titan-redis` usw.) verwenden für ihre exportierten Tokens durchgängig das Suffix `_TOKEN`.

## Anti-Patterns {#anti-patterns}

- **Rohe String- oder Symbol-Tokens.** Obwohl `ServiceIdentifier<T>` zur Compile-Zeit und zur Runtime rohe `string`- und `symbol`-Tokens akzeptiert, tragen bloße Strings keinen Phantom-Werttyp und begünstigen stille Kollisionen durch Tippfehler. Bevorzugen Sie `createToken<T>(name)` für typisierte Identität.
- **In der Implementierungsdatei deklarierte Tokens.** Ein Consumer, der `LOGGER` injiziert, sollte nicht die Implementierung importieren müssen, nur um an das Token zu gelangen. Platzieren Sie Tokens in einer separaten Datei (oder einem `*.tokens.ts`-Barrel), die auch von der Implementierung importiert wird.
- **Neuerstellung von Tokens am Verwendungsort.** Obwohl `createToken` reine Namen über seine globale Registry abgleicht, ist das erneute Ableiten eines Tokens an jeder Aufrufstelle fehleranfällig (ein Tippfehler oder ein beliebiges Metadaten-Argument bricht die Identität). Importieren Sie immer dieselbe Token-Instanz.
