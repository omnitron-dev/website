---
sidebar_position: 2
id: "de/titan/di/providers"
slug: "/de/docs/titan/di/providers"
title: "Provider"
description: "Die Provider-Typen, die Nexus unterstützt, und die Hilfsfunktionen, die sie erstellen."
locale: "de"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# Provider {#providers}

Ein Provider teilt dem Container mit, *wie* ein Wert für ein Token
erzeugt wird. Nexus stellt vier Grundformen sowie asynchrone,
bedingte und Multi-Varianten bereit – zusammen mit Hilfsfunktionen,
die diese erstellen.

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

Der Standardfall. Der Container ruft `new` für die Klasse auf und
löst zuvor deren Konstruktor-Abhängigkeiten auf.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Ein `ClassProvider` akzeptiert außerdem `condition` (ein
Kontext-Prädikat) und `fallback` (einen Provider, der verwendet wird,
wenn die Bedingung fehlschlägt). `async` und `timeout`/`retry` gehören
zum `FactoryProvider`, nicht zum `ClassProvider`.

In Titan ist dies genau das, wozu `@Module({ providers: [ConsoleLogger] })`
wird. Die reine Klassenform ist eine Kurzschreibweise:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Wann verwenden: Der Wert ist eine Klasse, die Sie kontrollieren und
die der Container instanziieren kann.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Ein vorab erstellter Wert. Der Container gibt jedes Mal denselben Wert
zurück.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Oder über eine Hilfsfunktion – beachten Sie, dass die Hilfsfunktionen
das Token entgegennehmen und ein `[token, provider]`-Tupel zurückgeben,
das direkt in `register` per Spread übergeben werden kann:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Wann verwenden: Der Wert besteht aus Daten, einem externen Objekt oder
einer Konstante.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Eine Funktion, die (pro Scope) einmal aufgerufen wird, um den Wert zu
erzeugen. Die Factory kann ihre eigenen Abhängigkeiten über `inject`
deklarieren.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

Die Factory kann ein Promise zurückgeben; deklarieren Sie dies mit
`async: true` oder verwenden Sie auf der Aufruferseite `resolveAsync`:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Wann verwenden: Der Wert erfordert eine asynchrone Initialisierung,
komplexe Konstruktionslogik oder eine Entscheidung zur Laufzeit.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Verknüpft ein Token als Alias mit einem anderen. Das Auflösen des
Alias gibt das zurück, wozu das andere Token aufgelöst wird.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Wann verwenden: Sie möchten, dass zwei Tokens auf dasselbe Objekt
verweisen – etwa Feature-Flags zur Steuerung der verwendeten
Implementierung, Abstraktions-Wrapper oder die schrittweise Migration
zwischen zwei Schnittstellen.

## 5. MultiProvider — `multi: true` (oder `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Mehrere Provider registrieren sich für dasselbe Multi-Token. Verwenden
Sie `resolveAll` (oder `@InjectAll` aus `@omnitron-dev/titan/decorators`
in einem Konstruktor), um alle als Array aufzulösen
(`container.resolve(VALIDATORS)` gibt nur den **ersten** registrierten
Provider zurück und wirft `DependencyNotFoundError`, wenn keiner
registriert ist):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Das vollständige Muster finden Sie unter [Multi-Injection](./multi-injection.md).

## Bedingte Provider — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

Das `condition`-Prädikat wird zur Auflösungszeit gegen den
`ResolutionContext` ausgeführt; gibt es false zurück, wird der
`fallback`-Provider verwendet. (`condition` und `fallback` sind
erstklassige Felder bei jeder Provider-Form – siehe `types.ts`.)

## Übersicht der Provider-Optionen {#provider-options-summary}

| Option       | Standard             | Wirkung                                                          |
| ------------ | -------------------- | ---------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Lebensdauer – siehe [Scopes](./scopes.md)                        |
| `inject`     | `[]`                 | Tokens für `useFactory`-Argumente oder Konstruktorparameter      |
| `multi`      | `false`              | Multi-Injection – mehrere Provider pro Token                     |
| `async`      | `false`              | Nur `FactoryProvider` – Provider erzeugt ein Promise             |
| `condition`  | —                    | Kontext-Prädikat; fällt auf `fallback` zurück, wenn false        |
| `fallback`   | —                    | Provider, der verwendet wird, wenn `condition` false zurückgibt  |

## Provider-Prädikate {#provider-predicates}

Hilfsprädikate zur Introspektion:

| Funktion                       | Was sie prüft                                                              |
| ------------------------------ | -------------------------------------------------------------------------- |
| `isConstructor(value)`         | Ist der Wert ein Klassenkonstruktor?                                       |
| `isAsyncProvider(provider)`    | Erzeugt der Provider ein Promise?                                          |
| `isMultiProvider(provider)`    | Ist er mit `multi: true` registriert?                                      |
| `hasScope(provider, scope)`    | Deklariert `provider` den angegebenen `Scope` (`provider.scope === scope`)? |

## Zwischen Provider-Typen wählen {#choosing-between-provider-types}

| Wenn Sie …                                                   | Verwenden Sie                    |
| ------------------------------------------------------------ | -------------------------------- |
| Eine Klasse haben, die Sie direkt mit `new` instanziieren können | `useClass`                       |
| Ein vorab erstelltes Objekt, ein Literal oder eine Konstante haben | `useValue`                       |
| Eine Funktion haben, die den Wert erzeugt (synchron oder asynchron) | `useFactory`                     |
| Ein Token haben, das ein anderes spiegeln soll               | `useToken`                       |
| Mehrere unabhängige Beiträge für einen Konsumenten haben     | `multi: true`                    |
| Eine Bedingung auf Basis von Kontext oder Konfiguration haben | `createConditionalProvider`      |

## Anti-Patterns {#anti-patterns}

- **`useFactory` für triviale Konstruktion.** Wenn die Factory nur
  `() => new MyClass()` ist, verwenden Sie `useClass`.
- **`useValue` für veränderlichen gemeinsamen Zustand.** Ein
  `useValue`-Provider gibt jedes Mal *dieselbe Referenz* zurück. Wenn
  Konsumenten ihn verändern, ist der Zustand global. Kapseln Sie
  veränderlichen Zustand in einer Klasse.
- **Asynchrone Provider in Hot Paths.** Die asynchrone Auflösung
  wartet bei jedem Aufruf (pro Scope) auf ein Promise. Bevorzugen Sie
  eine vorzeitige asynchrone Initialisierung in `onStart`-Lifecycle-Hooks.
