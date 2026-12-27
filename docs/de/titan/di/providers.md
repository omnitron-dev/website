---
sidebar_position: 2
id: "de/titan/di/providers"
slug: "/de/docs/titan/di/providers"
title: "Provider"
description: "Die Provider-Typen, die Nexus versteht, sowie die Hilfsfunktionen zu ihrer Erstellung."
locale: "de"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# Provider {#providers}

Ein Provider teilt dem Container mit, *wie* er einen Wert für ein Token erzeugt.
Nexus bietet vier Grundformen sowie asynchrone, bedingte und Multi-Varianten
– zusammen mit Hilfsfunktionen, die diese erzeugen.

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

Der Standardfall. Der Container ruft `new` für die Klasse auf und löst zuvor
deren Konstruktor-Abhängigkeiten auf.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Ein `ClassProvider` akzeptiert außerdem `condition` (ein Kontext-Prädikat) und
`fallback` (einen Provider, der verwendet wird, wenn die Bedingung nicht erfüllt ist). `async` sowie
`timeout`/`retry` gehören zu `FactoryProvider`, nicht zu `ClassProvider`.

In Titan ist dies das Ergebnis von `@Module({ providers: [ConsoleLogger] })`.
Die Angabe der reinen Klasse ist eine Kurzschreibweise:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Verwendung: wenn der Wert eine Klasse ist, die Sie kontrollieren und die der Container
instanziieren kann.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Ein bereits erzeugter Wert. Der Container gibt jedes Mal denselben Wert zurück.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Oder über eine Hilfsfunktion – beachten Sie, dass die Hilfsfunktionen das Token entgegennehmen und ein
`[token, provider]`-Tupel zurückgeben, das direkt per Spread in `register` übergeben werden kann:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Verwendung: wenn es sich bei dem Wert um Daten, ein externes Objekt oder eine Konstante handelt.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Eine Funktion, die (pro Scope) einmalig aufgerufen wird, um den Wert zu erzeugen. Die Factory
kann ihre eigenen Abhängigkeiten über `inject` deklarieren.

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

Die Factory kann ein Promise zurückgeben; deklarieren Sie dies mit `async: true` oder verwenden Sie
auf Aufruferseite `resolveAsync`:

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

Verwendung: wenn der Wert eine asynchrone Initialisierung, komplexe Konstruktionslogik
oder eine Entscheidung zur Runtime erfordert.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Erstellt einen Alias von einem Token auf ein anderes. Beim Auflösen des Alias wird das zurückgegeben,
worauf das andere Token aufgelöst wird.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Verwendung: wenn zwei Tokens auf dasselbe Objekt verweisen sollen –
etwa bei Feature-Flags zur Auswahl der Implementierung, bei Abstraktions-Wrappern
oder für die schrittweise Migration zwischen zwei Interfaces.

## 5. MultiProvider — `multi: true` (oder `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Mehrere Provider registrieren sich für dasselbe Multi-Token. Die Auflösung
gibt ein Array zurück.

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
```

Siehe [Multi-Injection](./multi-injection.md) für das vollständige Muster.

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

Das Prädikat `condition` wird zur Auflösungszeit gegen den
`ResolutionContext` ausgeführt; gibt es false zurück, wird der `fallback`-Provider
verwendet. (`condition` und `fallback` sind erstklassige Felder bei jeder
Provider-Form – siehe `types.ts`.)

## Übersicht der Provider-Optionen {#provider-options-summary}

| Option       | Standard             | Wirkung                                                          |
| ------------ | -------------------- | ---------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Lebensdauer – siehe [Scopes](./scopes.md)                        |
| `inject`     | `[]`                 | Tokens für `useFactory`-Argumente oder Konstruktorparameter      |
| `multi`      | `false`              | Multi-Injection – mehrere Provider pro Token                     |
| `async`      | `false`              | Nur `FactoryProvider` – Provider liefert ein Promise             |
| `condition`  | —                    | Kontext-Prädikat; fällt bei false auf `fallback` zurück          |
| `fallback`   | —                    | Provider, der verwendet wird, wenn `condition` false zurückgibt  |

## Provider-Prädikate {#provider-predicates}

Hilfsprädikate zur Introspektion:

| Funktion                       | Was geprüft wird                             |
| ------------------------------ | -------------------------------------------- |
| `isConstructor(value)`         | Ist der Wert ein Klassenkonstruktor?         |
| `isAsyncProvider(provider)`    | Liefert der Provider ein Promise?            |
| `isMultiProvider(provider)`    | Ist er mit `multi: true` registriert?        |
| `hasScope(provider)`           | Besitzt der Provider einen expliziten Scope? |

## Den passenden Provider-Typ wählen {#choosing-between-provider-types}

| Wenn Sie Folgendes haben …                                   | Verwenden Sie                    |
| ------------------------------------------------------------ | -------------------------------- |
| Eine Klasse, die direkt mit `new` instanziiert werden kann   | `useClass`                       |
| Ein vorgefertigtes Objekt, ein Literal oder eine Konstante   | `useValue`                       |
| Eine Funktion, die den Wert erzeugt (synchron oder asynchron)| `useFactory`                     |
| Ein Token, das ein anderes spiegeln soll                     | `useToken`                       |
| Mehrere unabhängige Beiträge für einen Consumer              | `multi: true`                    |
| Bedingte Auswahl auf Basis von Kontext / Konfiguration       | `createConditionalProvider`      |

## Anti-Patterns {#anti-patterns}

- **`useFactory` für triviale Konstruktion.** Wenn die Factory lediglich
  `() => new MyClass()` lautet, verwenden Sie `useClass`.
- **`useValue` für veränderlichen gemeinsamen Zustand.** Ein `useValue`-Provider
  gibt jedes Mal *dieselbe Referenz* zurück. Wenn Consumer diese
  verändern, wird der Zustand global. Kapseln Sie veränderlichen Zustand in einer Klasse.
- **Asynchrone Provider in Hot Paths.** Bei der asynchronen Auflösung wird
  bei jedem Aufruf (pro Scope) ein Promise abgewartet. Bevorzugen Sie eine vorab ausgeführte asynchrone Initialisierung in
  `onStart`-Lifecycle-Hooks.
