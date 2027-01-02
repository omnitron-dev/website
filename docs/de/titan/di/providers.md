---
sidebar_position: 2
id: "de/titan/di/providers"
slug: "/de/docs/titan/di/providers"
title: "Provider"
description: "Die Provider-Typen, die Nexus versteht, und die Hilfsfunktionen, die sie erstellen."
locale: "de"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# Provider {#providers}

Ein Provider teilt dem Container mit, *wie* er einen Wert für ein Token erzeugt.
Nexus stellt vier Kernformen sowie asynchrone, bedingte und Multi-Varianten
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

Der Standardfall. Der Container ruft `new` für die Klasse auf und löst dabei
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
`fallback` (einen Provider, der verwendet wird, wenn die Bedingung fehlschlägt).
`async` sowie `timeout`/`retry` gehören zu `FactoryProvider`, nicht zu `ClassProvider`.

In Titan wird `@Module({ providers: [ConsoleLogger] })` genau dazu.
Die Schreibweise mit der bloßen Klasse ist eine Kurzform:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Verwendung: Wenn der Wert eine Klasse ist, die Sie selbst steuern, und der
Container sie instanziieren kann.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Ein bereits erzeugter Wert. Der Container gibt jedes Mal denselben Wert zurück.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Oder über eine Hilfsfunktion – beachten Sie, dass die Hilfsfunktionen das Token
entgegennehmen und ein `[token, provider]`-Tupel zurückgeben, das direkt in
`register` gespreadet werden kann:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Verwendung: Wenn der Wert aus Daten, einem externen Objekt oder einer Konstanten besteht.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Eine Funktion, die (pro Scope) einmal aufgerufen wird, um den Wert zu erzeugen.
Die Factory kann ihre eigenen Abhängigkeiten über `inject` deklarieren.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

Die Factory kann ein Promise zurückgeben; deklarieren Sie dies mit `async: true`
oder verwenden Sie auf der Aufruferseite `resolveAsync`:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Bei der Verwendung von `resolveAsync` (oder `resolveManyAsync`) kann ein
`FactoryProvider` außerdem `timeout` (in ms) und `retry` deklarieren:

- Ein positives `timeout` begrenzt jeden Factory-Versuch – einschließlich
  einfacher Funktionen, die ein Promise zurückgeben, auch ohne `async: true`
  (setzen Sie `async: true` bei gewrappten asynchronen Factories, um ein
  versehentliches synchrones `resolve()` zu verhindern).
- Injizierte Abhängigkeiten werden aufgelöst, bevor der Deadline-Timer startet:
  Versuch 1 verwendet diese aufgelösten Abhängigkeiten wieder, ohne Transients
  doppelt aufzulösen, während nachfolgende Wiederholungsversuche frische
  transiente Abhängigkeiten auflösen. Die Initialisierung läuft erst nach dem
  Erfolg der Factory, und Deadline-Timer werden sofort beim Abschluss
  (Settlement) gelöscht.
- Ein Timeout bricht einen bereits laufenden Factory-Rumpf **nicht** ab –
  aktivieren Sie `retry` nur bei Factories, die sich sicher überlappen dürfen.
- `clearCache()` schirmt veraltete asynchrone Auflösungen ab, sodass laufende
  Factories geleerte Caches nicht wieder befüllen können, während die
  Nachverfolgung der Ressourcenfreigabe (Disposal-Tracking) erhalten bleibt;
  `destroyInstances()` und `dispose()` lehnen verspätete laufende
  Erzeugungen mit `ContainerDisposedError` ab und geben verspätete, nicht
  beanspruchte Ressourcen frei.

Verwendung: Wenn der Wert eine asynchrone Einrichtung, komplexe
Konstruktionslogik oder eine Laufzeitentscheidung erfordert.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Verknüpft ein Token als Alias mit einem anderen Token. Das Auflösen des Alias
gibt das zurück, wozu das andere Token aufgelöst wird.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Verwendung: Wenn zwei Tokens auf dasselbe Objekt verweisen sollen – etwa
Feature-Flags zur Auswahl der Implementierung, Abstraktions-Wrapper oder die
schrittweise Migration zwischen zwei Schnittstellen.

## 5. MultiProvider — `multi: true` (oder `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Mehrere Provider werden unter demselben Multi-Token registriert. Verwenden Sie
`resolveAll` (oder `@InjectAll` aus `@omnitron-dev/titan/decorators` in einem
Konstruktor), um alle als Array aufzulösen (`container.resolve(VALIDATORS)`
gibt nur den **ersten** registrierten Provider zurück und wirft
`DependencyNotFoundError`, wenn keiner registriert ist):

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

Das `condition`-Prädikat wird zur Auflösungszeit gegen den `ResolutionContext`
ausgeführt; gibt es false zurück, wird der `fallback`-Provider verwendet.
(`condition` und `fallback` sind erstklassige Felder auf jeder Provider-Form –
siehe `types.ts`.)

## Übersicht der Provider-Optionen {#provider-options-summary}

| Option       | Standard             | Wirkung                                                     |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Lebensdauer – siehe [Scopes](./scopes.md)                   |
| `inject`     | `[]`                 | Tokens für `useFactory`-Argumente oder Konstruktorparameter |
| `multi`      | `false`              | Multi-Injection – mehrere Provider pro Token                |
| `async`      | `false`              | Nur `FactoryProvider` – Provider liefert ein Promise (blockiert synchrones `resolve()`) |
| `timeout`    | —                    | Nur `FactoryProvider` – Frist pro Versuch in ms unter `resolveAsync` (begrenzt auch nicht-`async` Promise-Factories) |
| `retry`      | —                    | Nur `FactoryProvider` – Wiederholungsrichtlinie für überlappungssichere asynchrone Factories unter `resolveAsync` |
| `condition`  | —                    | Kontext-Prädikat; fällt auf `fallback` zurück, wenn false   |
| `fallback`   | —                    | Provider, der verwendet wird, wenn `condition` false zurückgibt |

## Provider-Prädikate {#provider-predicates}

Hilfsprädikate zur Introspektion:

| Funktion                       | Was sie prüft                               |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Ist der Wert ein Klassenkonstruktor?        |
| `isAsyncProvider(provider)`    | Liefert der Provider ein Promise?           |
| `isMultiProvider(provider)`    | Ist er mit `multi: true` registriert?       |
| `hasScope(provider, scope)`    | Deklariert `provider` den angegebenen `Scope` (`provider.scope === scope`)? |

## Auswahl zwischen Provider-Typen {#choosing-between-provider-types}

| Wenn Sie Folgendes haben …                                   | Verwenden Sie                    |
| ------------------------------------------------------------ | -------------------------------- |
| Eine Klasse, die Sie direkt mit `new` instanziieren können   | `useClass`                       |
| Ein bereits erzeugtes Objekt, Literal oder eine Konstante    | `useValue`                       |
| Eine Funktion, die den Wert erzeugt (synchron oder asynchron)| `useFactory`                     |
| Ein Token, das ein anderes widerspiegeln soll                | `useToken`                       |
| Mehrere unabhängige Beiträge für einen Konsumenten           | `multi: true`                    |
| Bedingte Auswahl basierend auf Kontext / Konfiguration       | `createConditionalProvider`      |

## Anti-Patterns {#anti-patterns}

- **`useFactory` für triviale Konstruktion.** Wenn die Factory lediglich
  `() => new MyClass()` ist, verwenden Sie `useClass`.
- **`useValue` für veränderlichen gemeinsamen Zustand.** Ein `useValue`-Provider
  gibt jedes Mal *dieselbe Referenz* zurück. Wenn Konsumenten sie verändern,
  ist der Zustand global. Kapseln Sie veränderlichen Zustand in eine Klasse.
- **Asynchrone Provider in Hot Paths.** Asynchrone Auflösung wartet bei jedem
  Aufruf (pro Scope) auf ein Promise. Bevorzugen Sie eine vorab erfolgende
  (eager) asynchrone Einrichtung in `onStart`-Lifecycle-Hooks.

## Ressourcenfreigabe und Cache-Bereinigung {#disposal-and-cache-clearing}

`container.clearCache()` leert sowohl die zwischengespeicherten Instanzen des
Containers als auch aktuelle laufende `resolutionState.resolved`-Einträge,
ohne übergeordnete `scopedInstances` zu verändern. Gleichzeitige
`container.dispose()`-Aufrufe verfolgen den aktiven Freigabegraphen über
`AsyncLocalStorage`: Unabhängige Aufrufer warten auf den vollständigen Abbau,
bevor `LifecycleEvent.ContainerDisposed` ausgelöst wird (prüfbar über
`LifecycleManager.hasListeners(event)`), während zyklische verschachtelte
`dispose()`-Aufrufe sofort zurückkehren, statt einen Deadlock zu verursachen.
