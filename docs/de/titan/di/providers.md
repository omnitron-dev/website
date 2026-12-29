---
sidebar_position: 2
id: "de/titan/di/providers"
slug: "/de/docs/titan/di/providers"
title: "Provider"
description: "Die Provider-Typen, die Nexus versteht, und die Hilfsfunktionen zu ihrer Erstellung."
locale: "de"
canonicalId: "titan/di/providers"
canonicalSha256: "cd0f1b834e9ff4b2"
---

# Provider {#providers}

Ein Provider teilt dem Container mit, *wie* er einen Wert für ein Token erzeugen soll.
Nexus bietet vier Grundformen sowie asynchrone, bedingte und Multi-Varianten –
und Hilfsfunktionen, die diese erzeugen.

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

Der Standardfall. Der Container ruft `new` auf der Klasse auf und löst
zuerst deren Konstruktor-Abhängigkeiten auf.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Ein `ClassProvider` akzeptiert außerdem `condition` (ein Kontext-Prädikat) und
`fallback` (einen Provider, der verwendet wird, wenn die Bedingung fehlschlägt). `async` und
`timeout`/`retry` gehören zu `FactoryProvider`, nicht zu `ClassProvider`.

In Titan ist es genau das, wozu `@Module({ providers: [ConsoleLogger] })`
wird. Die reine Klassenform ist eine Kurzschreibweise:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Wann verwenden: Der Wert ist eine Klasse, die Sie kontrollieren und die der Container
instanziieren kann.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Ein bereits erstellter Wert. Der Container gibt jedes Mal denselben Wert zurück.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Oder über eine Hilfsfunktion – beachten Sie, dass die Hilfsfunktionen das Token entgegennehmen und ein
`[token, provider]`-Tupel zurückgeben, das direkt in `register` per Spread-Operator übergeben werden kann:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Wann verwenden: Der Wert besteht aus Daten, einem externen Objekt oder einer Konstante.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Eine Funktion, die (pro Scope) einmal aufgerufen wird, um den Wert zu erzeugen. Die Factory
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

Die Factory darf ein Promise zurückgeben; deklarieren Sie dies mit `async: true` oder verwenden Sie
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

Bei Verwendung von `resolveAsync` (oder `resolveManyAsync`) kann ein `FactoryProvider` zusätzlich
`timeout` (ms) und `retry` deklarieren:

- Ein positiver `timeout`-Wert begrenzt jeden Factory-Versuch – einschließlich einfacher Funktionen,
  die auch ohne `async: true` ein Promise zurückgeben (setzen Sie `async: true` bei
  umschlossenen asynchronen Factories, um ein versehentliches synchrones `resolve()` zu verhindern).
- Injizierte Abhängigkeiten werden aufgelöst, bevor der Timeout-Timer startet: Versuch 1
  verwendet diese aufgelösten Abhängigkeiten wieder, ohne Transients doppelt aufzulösen, während
  nachfolgende Wiederholungsversuche neue Transient-Abhängigkeiten auflösen. Die Initialisierung läuft
  erst nach erfolgreichem Abschluss der Factory, und Timeout-Timer werden unmittelbar
  bei Abschluss gelöscht.
- Eine Zeitüberschreitung bricht einen bereits laufenden Factory-Rumpf **nicht** ab – aktivieren Sie
  `retry` nur für Factories, die sich sicher überlappen dürfen.
- `clearCache()` schottet veraltete asynchrone Auflösungen ab, sodass laufende Factories
  geleerte Caches nicht wieder befüllen können, während das Disposal-Tracking erhalten bleibt;
  `destroyInstances()` und `dispose()` weisen verspätete laufende Erstellungen mit
  `ContainerDisposedError` zurück und geben verspätete, nicht beanspruchte Ressourcen frei.

Wann verwenden: Der Wert erfordert eine asynchrone Einrichtung, komplexe Konstruktionslogik
oder eine Entscheidung zur Laufzeit.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Erstellt einen Alias von einem Token auf ein anderes. Das Auflösen des Alias gibt das zurück,
wozu das andere Token aufgelöst wird.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Wann verwenden: Zwei Token sollen auf dasselbe Objekt verweisen –
Feature-Flags zur Steuerung der Implementierung, Abstraktions-Wrapper oder
schrittweise Migration zwischen zwei Schnittstellen.

## 5. MultiProvider — `multi: true` (oder `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Mehrere Provider werden für dasselbe Multi-Token registriert. Verwenden Sie `resolveAll`
(oder `@InjectAll` aus `@omnitron-dev/titan/decorators` in einem Konstruktor), um
alle als Array aufzulösen (`container.resolve(VALIDATORS)` gibt nur den
**ersten** registrierten Provider zurück und wirft `DependencyNotFoundError`, falls keiner
registriert ist):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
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
`ResolutionContext` ausgeführt; liefert es false zurück, wird der `fallback`-Provider
verwendet. (`condition` und `fallback` sind reguläre Felder jeder
Provider-Form – siehe `types.ts`.)

## Übersicht der Provider-Optionen {#provider-options-summary}

| Option       | Standard             | Wirkung                                                                                                            |
| ------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `scope`      | `Scope.Singleton`    | Lebensdauer – siehe [Scopes](./scopes.md)                                                                          |
| `inject`     | `[]`                 | Token für `useFactory`-Argumente oder Konstruktor-Parameter                                                        |
| `multi`      | `false`              | Multi-Injection – mehrere Provider pro Token                                                                       |
| `async`      | `false`              | Nur `FactoryProvider` – Provider erzeugt ein Promise (blockiert synchrones `resolve()`)                            |
| `timeout`    | —                    | Nur `FactoryProvider` – Frist pro Versuch in ms unter `resolveAsync` (begrenzt auch Promise-Factories ohne `async`) |
| `retry`      | —                    | Nur `FactoryProvider` – Wiederholungsrichtlinie für überlappungssichere asynchrone Factories unter `resolveAsync`  |
| `condition`  | —                    | Kontext-Prädikat; fällt auf `fallback` zurück, wenn es false liefert                                               |
| `fallback`   | —                    | Provider, der verwendet wird, wenn `condition` false zurückgibt                                                    |

## Provider-Prädikate {#provider-predicates}

Hilfsprädikate zur Introspektion:

| Funktion                       | Was geprüft wird                                                             |
| ------------------------------ | ---------------------------------------------------------------------------- |
| `isConstructor(value)`         | Handelt es sich bei dem Wert um einen Klassenkonstruktor?                    |
| `isAsyncProvider(provider)`    | Erzeugt der Provider ein Promise?                                            |
| `isMultiProvider(provider)`    | Ist er mit `multi: true` registriert?                                        |
| `hasScope(provider, scope)`    | Deklariert `provider` den angegebenen `Scope` (`provider.scope === scope`)?  |

## Auswahl zwischen Provider-Typen {#choosing-between-provider-types}

| Wenn Sie … haben                                               | Verwenden Sie               |
| --------------------------------------------------------------- | --------------------------- |
| Eine Klasse, die Sie direkt mit `new` instanziieren können      | `useClass`                  |
| Ein fertiges Objekt, Literal oder eine Konstante                | `useValue`                  |
| Eine Funktion, die den Wert erzeugt (synchron oder asynchron)   | `useFactory`                |
| Ein Token, das ein anderes Token spiegeln soll                  | `useToken`                  |
| Mehrere unabhängige Beiträge für einen Konsumenten              | `multi: true`               |
| Eine bedingte Auswahl auf Basis von Kontext / Konfiguration     | `createConditionalProvider` |

## Anti-Patterns {#anti-patterns}

- **`useFactory` für triviale Konstruktion.** Wenn die Factory lediglich
  `() => new MyClass()` ist, verwenden Sie `useClass`.
- **`useValue` für veränderlichen gemeinsamen Zustand.** Ein `useValue`-Provider
  gibt jedes Mal *dieselbe Referenz* zurück. Wenn Konsumenten diesen
  verändern, ist der Zustand global. Kapseln Sie veränderlichen Zustand in einer Klasse.
- **Asynchrone Provider in Hot Paths.** Eine asynchrone Auflösung wartet bei jedem
  Aufruf (pro Scope) auf ein Promise. Bevorzugen Sie eine vorzeitige asynchrone Einrichtung in
  `onStart`-Lifecycle-Hooks.
