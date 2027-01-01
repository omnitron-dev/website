---
sidebar_position: 2
id: "de/titan/di/providers"
slug: "/de/docs/titan/di/providers"
title: "Provider"
description: "Die von Nexus unterstützten Provider-Typen und die Hilfsfunktionen zu ihrer Erstellung."
locale: "de"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# Provider {#providers}

Ein Provider teilt dem Container mit, *wie* er einen Wert für ein Token erzeugen soll.
Nexus stellt vier Grundformen sowie asynchrone, bedingte und Multi-Varianten
bereit – zusammen mit Hilfsfunktionen, die diese erzeugen.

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
zuvor deren Konstruktor-Abhängigkeiten auf.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Ein `ClassProvider` akzeptiert außerdem `condition` (ein Kontext-Prädikat) und
`fallback` (einen Provider, der verwendet wird, wenn die Bedingung nicht erfüllt ist).
`async` sowie `timeout`/`retry` gehören zu `FactoryProvider`, nicht zu `ClassProvider`.

In Titan wird `@Module({ providers: [ConsoleLogger] })` genau dazu.
Die reine Klassenform ist eine Kurzschreibweise:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Verwendung, wenn: der Wert eine Klasse ist, die Sie kontrollieren, und der Container sie
instanziieren kann.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Ein vorab erstellter Wert. Der Container gibt jedes Mal denselben Wert zurück.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Oder über eine Hilfsfunktion – beachten Sie, dass die Hilfsfunktionen das Token entgegennehmen und ein
`[token, provider]`-Tupel zurückgeben, das direkt per Spread an `register` übergeben werden kann:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Verwendung, wenn: der Wert aus Daten, einem externen Objekt oder einer Konstante besteht.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Eine Funktion, die einmal (pro Scope) aufgerufen wird, um den Wert zu erzeugen. Die Factory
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
auf der Aufruferseite `resolveAsync`:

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

Bei Verwendung von `resolveAsync` (oder `resolveManyAsync`) kann ein `FactoryProvider` außerdem
`timeout` (ms) und `retry` deklarieren:

- Ein positives `timeout` begrenzt jeden Factory-Versuch – einschließlich einfacher Funktionen,
  die auch ohne `async: true` ein Promise zurückgeben (setzen Sie `async: true` bei
  gekapselten asynchronen Factories, um ein versehentliches synchrones `resolve()` zu verhindern).
- Injizierte Abhängigkeiten werden aufgelöst, bevor der Frist-Timer startet: Versuch 1
  verwendet diese aufgelösten Abhängigkeiten erneut, ohne Transients doppelt aufzulösen, während
  nachfolgende Wiederholungsversuche frische transiente Abhängigkeiten auflösen. Die Initialisierung läuft
  erst nach dem Erfolg der Factory, und Frist-Timer werden sofort nach Abschluss
  gelöscht.
- Eine Zeitüberschreitung bricht einen bereits laufenden Factory-Rumpf **nicht** ab – aktivieren Sie
  `retry` nur bei Factories, die sich gefahrlos überlappen dürfen.
- `clearCache()` grenzt veraltete asynchrone Auflösungen ab, sodass laufende Factories
  geleerte Caches nicht wieder befüllen können, während das Disposal-Tracking erhalten bleibt;
  `destroyInstances()` und `dispose()` lehnen späte laufende Erstellungen mit
  `ContainerDisposedError` ab und geben späte, nicht beanspruchte Ressourcen frei.

Verwendung, wenn: der Wert ein asynchrones Setup, eine komplexe Konstruktionslogik
oder eine Laufzeitentscheidung erfordert.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Definiert ein Token als Alias für ein anderes. Das Auflösen des Alias gibt das zurück,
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

Verwendung, wenn: zwei Token auf dasselbe Objekt verweisen sollen –
Feature-Flags, die steuern, welche Implementierung verwendet wird, Abstraktions-Wrapper oder eine
schrittweise Migration zwischen zwei Schnittstellen.

## 5. MultiProvider — `multi: true` (oder `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Mehrere Provider werden für dasselbe Multi-Token registriert. Verwenden Sie `resolveAll`
(oder `@InjectAll` aus `@omnitron-dev/titan/decorators` in einem Konstruktor), um
alle als Array aufzulösen (`container.resolve(VALIDATORS)` gibt nur
den **ersten** registrierten Provider zurück und wirft `DependencyNotFoundError`, wenn keiner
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

Das Prädikat `condition` wird zur Auflösungszeit gegen den
`ResolutionContext` ausgewertet; liefert es `false`, wird der `fallback`-Provider
verwendet. (`condition` und `fallback` sind erstklassige Felder auf jeder
Provider-Form – siehe `types.ts`.)

## Übersicht der Provider-Optionen {#provider-options-summary}

| Option       | Standard             | Wirkung                                                     |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Lebensdauer — siehe [Scopes](./scopes.md)                   |
| `inject`     | `[]`                 | Token für `useFactory`-Argumente oder Konstruktorparameter  |
| `multi`      | `false`              | Multi-Injection — mehrere Provider pro Token                |
| `async`      | `false`              | Nur `FactoryProvider` — Provider liefert ein Promise (blockiert synchrones `resolve()`) |
| `timeout`    | —                    | Nur `FactoryProvider` — Frist pro Versuch in ms unter `resolveAsync` (begrenzt auch nicht-`async` Promise-Factories) |
| `retry`      | —                    | Nur `FactoryProvider` — Wiederholungsrichtlinie für überlappungssichere asynchrone Factories unter `resolveAsync` |
| `condition`  | —                    | Kontext-Prädikat; fällt auf `fallback` zurück, wenn `false` |
| `fallback`   | —                    | Provider, der verwendet wird, wenn `condition` `false` liefert |

## Provider-Prädikate {#provider-predicates}

Hilfsprädikate zur Introspektion:

| Funktion                       | Was sie prüft                               |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Ist der Wert ein Klassenkonstruktor?        |
| `isAsyncProvider(provider)`    | Liefert der Provider ein Promise?           |
| `isMultiProvider(provider)`    | Ist er als `multi: true` registriert?       |
| `hasScope(provider, scope)`    | Deklariert `provider` den angegebenen `Scope` (`provider.scope === scope`)? |

## Auswahl zwischen Provider-Typen {#choosing-between-provider-types}

| Wenn Sie … haben                                              | Verwenden Sie                    |
| ------------------------------------------------------------ | -------------------------------- |
| Eine Klasse, die Sie direkt mit `new` instanziieren können   | `useClass`                       |
| Ein vorab erstelltes Objekt, ein Literal oder eine Konstante | `useValue`                       |
| Eine Funktion, die den Wert erzeugt (synchron oder asynchron) | `useFactory`                     |
| Ein Token, das ein anderes spiegeln soll                     | `useToken`                       |
| Mehrere unabhängige Beiträge für einen Consumer              | `multi: true`                    |
| Eine Bedingung auf Basis von Kontext / Konfiguration         | `createConditionalProvider`      |

## Anti-Patterns {#anti-patterns}

- **`useFactory` für triviale Konstruktion.** Wenn die Factory lediglich
  `() => new MyClass()` ist, verwenden Sie `useClass`.
- **`useValue` für veränderlichen gemeinsam genutzten Zustand.** Ein `useValue`-Provider
  gibt jedes Mal *dieselbe Referenz* zurück. Wenn Consumer sie verändern,
  ist der Zustand global. Kapseln Sie veränderlichen Zustand in einer Klasse.
- **Asynchrone Provider in Hot Paths.** Die asynchrone Auflösung erwartet bei jedem
  Aufruf (pro Scope) ein Promise. Bevorzugen Sie ein eager asynchrones Setup in
  `onStart`-Lifecycle-Hooks.

## Disposal und Cache-Bereinigung {#disposal-and-cache-clearing}

`container.clearCache()` leert sowohl die zwischengespeicherten Instanzen des Containers als auch
aktuelle laufende `resolutionState.resolved`-Einträge, ohne übergeordnete
`scopedInstances` zu verändern. Gleichzeitige `container.dispose()`-Aufrufe verfolgen den aktiven
Disposal-Graphen über `AsyncLocalStorage`: Unabhängige Aufrufer warten auf den vollständigen Teardown,
bevor `LifecycleEvent.ContainerDisposed` ausgelöst wird (prüfbar über
`LifecycleManager.hasListeners(event)`), während zyklische verschachtelte `dispose()`-Aufrufe
sofort zurückkehren, statt in einen Deadlock zu geraten.
