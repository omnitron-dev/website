---
sidebar_position: 4
id: "de/titan/di/tokens"
slug: "/de/docs/titan/di/tokens"
title: "DI-Tokens"
description: "Klassen-, Symbol-, Multi-, Lazy-, Async-, Optional-, Config- und Stream-Tokens — die Token-Familie."
locale: "de"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# DI-Tokens {#tokens}

Ein Token ist der Schlüssel, mit dem der Container einen Provider nachschlägt. Nexus liefert eine umfangreiche Familie von Token-Konstruktoren für unterschiedliche Anwendungsfälle mit.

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

## Token-Schnittstelle {#token-interface}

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

Das Phantom-Feld `type?: T` trägt den Werttyp für die Prüfung zur Compile-Zeit; zur Laufzeit werden Tokens per Referenzgleichheit abgeglichen (Identität = `id`-Symbol).

## Token-Arten {#token-kinds}

### Klassen-Token — die Klasse selbst {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Wenn Sie eine konkrete Klasse haben, **ist** die Klasse selbst das Token. Dies ist die idiomatische Form für Service-Klassen.

### Symbol-Token — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Der Name dient sowohl als Debug-Bezeichnung **als auch** als Registry-Schlüssel: `createToken` cacht nach Namen in einer prozessglobalen Registry, sodass zwei Aufrufe von `createToken('Logger')` (ohne Metadaten) **dieselbe** Token-Instanz zurückgeben. Tokens werden zur Laufzeit weiterhin anhand ihrer `symbol`-Identität abgeglichen — die Registry garantiert lediglich, dass diese Identität für einen bestimmten Namen geteilt wird.

Einsatzbereiche: Schnittstellen, Konfigurationsbündel, Drittanbieter-Typen.

### Multi-Token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Verwenden Sie `resolveAll(token)` (oder `@InjectAll(token)` aus `@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` gibt nur den ersten Provider zurück. Einsatzbereiche: Plugin-Registrierung, Middleware-Ketten, Validatoren. Siehe [Multi-Injection](./multi-injection.md).

### Optional-Token — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` unterscheidet diese zur Laufzeit.

### Lazy-Token — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Markiert das Token als Lazy (`isLazy: true`); kombinieren Sie es mit `container.resolveLazy(AUTH)`, um die Instanziierung bis zur ersten Verwendung aufzuschieben. Nützlich, um zirkuläre Import-Graphen aufzubrechen. Siehe [Zirkuläre Abhängigkeiten](./circular-dependencies.md).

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

Ein typisiertes Token speziell für Konfigurationsbündel, das optionale `validate`- und `defaults`-Metadaten für Konsumenten mitführt, die Config-Token-Definitionen auslesen.

### Stream-Token — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Ein Token für gestreamte Werte (Async Iterables). Wird in fortgeschrittenen Mustern verwendet, bei denen der Provider fortlaufend Daten liefert.

### Scoped-Token — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Hängt dem Token ein `scope`-Metadatenfeld zu Dokumentations- und Inspektionszwecken an (`RegistrationService` erzwingt `token.scope` nicht automatisch — setzen Sie `scope` in der Provider-Definition, bei `@Injectable({ scope })` oder in den Registrierungsoptionen, um einen Lifecycle-Scope durchzusetzen).

## Hilfsfunktion Klasse → Token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Nützlich, wenn Sie das Token weiterreichen müssen (Logs, Fehlermeldungen), ohne es erneut aus der Klasse abzuleiten.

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

Klassen-Tokens benötigen kein `@Inject` — Titan nutzt die von TypeScript emittierten Konstruktor-Metadaten. Symbol-basierte Tokens erfordern immer `@Inject`, da TypeScript sie nicht emittieren kann.

## Eindeutigkeit von Tokens {#token-uniqueness}

Tokens werden zur Laufzeit anhand ihrer `symbol`-Identität abgeglichen, und `createToken` hinterlegt diese Identität in einer prozessglobalen, nach Namen indizierten Registry: Zwei Aufrufe von `createToken('Logger')` (ohne Metadaten) liefern **dasselbe** Token zurück. Das Übergeben von Metadaten umgeht den Cache und erzeugt ein neues, nicht gecachtes Token.

Deklarieren Sie ein gemeinsam genutztes Token aus Gründen der Klarheit dennoch einmalig in einem gemeinsamen Modul und importieren Sie es überall, statt sich darauf zu verlassen, dass die namensbasierte Registry unabhängig erzeugte Tokens zusammenführt.

## Namenskonventionen für Tokens {#token-naming-conventions}

| Konvention          | Beispiel                           |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Beschreibender Name | `'Logger'`, `'DatabasePool'`       |
| Suffix `_TOKEN`     | `LOGGER_TOKEN` (Ökosystem-Module)  |
| Suffix `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

Ökosystem-Module (`titan-cache`, `titan-redis` usw.) verwenden für ihre exportierten Tokens durchgängig das Suffix `_TOKEN`.

## Anti-Patterns {#anti-patterns}

- **Reine String- oder Symbol-Tokens.** Obwohl `ServiceIdentifier<T>` rohe `string`- und `symbol`-Tokens zur Compile- und Laufzeit akzeptiert, tragen reine Strings keinen Phantom-Werttyp und laden zu stillen Tippfehler-Kollisionen ein. Bevorzugen Sie `createToken<T>(name)` für eine typisierte Identität.
- **Tokens in der Implementierungsdatei deklarieren.** Ein Konsument, der `LOGGER` injiziert, sollte nicht die Implementierung importieren müssen, nur um an das Token zu gelangen. Platzieren Sie Tokens in einer separaten Datei (oder in einem `*.tokens.ts`-Barrel), die auch die Implementierung importiert.
- **Tokens am Verwendungsort neu erzeugen.** Obwohl `createToken` reine Namen über seine globale Registry abgleicht, ist das erneute Ableiten eines Tokens an jeder Aufrufstelle fehleranfällig (ein Tippfehler oder ein beliebiges Metadaten-Argument bricht die Identität). Importieren Sie immer dieselbe Token-Instanz.
