---
sidebar_position: 7
id: "de/titan/di/middleware"
slug: "/de/docs/titan/di/middleware"
title: "DI-Middleware"
description: "Kapseln Sie die Container-Auflösung selbst — Retry, Caching, Rate-Limiting, Circuit-Breaker, Logging, Validierung und Transaktionen."
locale: "de"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# DI-Middleware {#di-middleware}

DI-Middleware kapselt die **Container-Auflösung**. Sie wird zum
Erstellungszeitpunkt ausgeführt, nicht zum Aufrufzeitpunkt. Nutzen Sie sie, um
übergreifendes Verhalten dafür hinzuzufügen, wie Provider erstellt werden – nicht
dafür, wie deren Methoden aufgerufen werden.

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **DI-Middleware ≠ Netron-Middleware.** Diese Seite behandelt das Kapseln
> der Auflösung von Providern. Informationen zum Kapseln des RPC-Dispatch pro Aufruf
> finden Sie unter [Netron-Middleware](../netron/middleware.md).

## Das `Middleware`-Interface {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` enthält:

- `token` — das aufzulösende Token.
- `scope` — der aktuelle Auflösungs-Scope.
- `parent` — die Auflösung, die diese ausgelöst hat (Tiefen- und
  Zyklusverfolgung).

`next()` löst den Provider auf; rufen Sie diese Funktion genau einmal auf und geben
Sie den Wert zurück.

## Integrierte Middleware {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Zweck                                                                     |
| -------------------------- | ------------------------------------------------------------------------- |
| `RetryMiddleware`          | Erstellt erneut bei einem Fehler (Retry)                                  |
| `LoggingMiddleware`        | Protokolliert jede Auflösung inklusive Zeitmessung                        |
| `CachingMiddleware`        | Speichert aufgelöste Instanzen nach Token + Kontext im Cache              |
| `RateLimitMiddleware`      | Lehnt Auflösungen ab, die einen Schwellenwert überschreiten               |
| `ValidationMiddleware`     | Validiert die aufgelöste Instanz gegen ein Schema                         |
| `TransactionMiddleware`    | Kapselt die Auflösung in einer Transaktion (DB-fähige Kontexte)           |
| `CircuitBreakerMiddleware` | Öffnet einen Circuit-Breaker nach aufeinanderfolgenden Auflösungsfehlern  |

Diese sind in zwei Varianten verfügbar. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` und `TransactionMiddleware`
sind **vorgefertigte Middleware-Objekte** (`export const … = createMiddleware(…)`)
— fügen Sie diese direkt hinzu. `CircuitBreakerMiddleware` und
`RateLimitMiddleware` sind **Klassen**, die Sie mit `new` instanziieren
(z. B. `new RateLimitMiddleware(100, 60000)`).

## Middleware anwenden {#applying-middleware}

Middleware wird einzeln über `container.addMiddleware()` hinzugefügt,
wobei der Container für Method-Chaining zurückgegeben wird:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

Die Ausführungsreihenfolge wird durch das `priority`-Feld jeder Middleware bestimmt
(höhere Priorität läuft zuerst); der Container sortiert beim Einfügen. Es gibt
keine Sortierung nach Array-Position — setzen Sie `priority` explizit, wenn
die Reihenfolge eine Rolle spielt.

## Eigene Middleware über `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## Middleware zusammensetzen {#composing-middleware}

`composeMiddleware(...middlewares)` nimmt Middleware als Rest-Argumente entgegen
und erzeugt eine einzelne Middleware, die diese verkettet. Nützlich, um
zusammengehörige Middleware als eine Einheit zu gruppieren und den Verbund dann
mit einem einzigen `addMiddleware()`-Aufruf hinzuzufügen.

`MiddlewarePipeline` ist die Klasse, die die Ausführung steuert; der Container
erstellt intern eine Instanz davon, Sie können aber selbst eine konstruieren,
wenn Sie Middleware isoliert testen müssen.

## Bedingte Ausführung {#conditional-execution}

Middleware kann sich pro Auflösung über `condition` ausnehmen:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Wenn `condition(ctx)` false zurückgibt, wird die Middleware für diese
Auflösung übersprungen und `next()` direkt ausgeführt.

## Token-spezifische Middleware {#per-token-middleware}

Einige Middleware-Suiten unterstützen eine Anwendung pro Token. Prüfen Sie bei
der jeweiligen integrierten Middleware, ob sie einen `tokens`-Filter akzeptiert,
sowie bei der Provider-Definition, ob ein `middleware:`-Feld unterstützt wird. Die
genaue Schnittstelle variiert und ist im Quellcode der jeweiligen Middleware dokumentiert.

## Wann Sie DI-Middleware schreiben sollten {#when-to-write-di-middleware}

Eigene DI-Middleware ist *selten* erforderlich. Die integrierten Varianten decken die meisten Fälle ab.
Schreiben Sie Ihre eigene, wenn Sie Folgendes benötigen:

- **Projektspezifische Telemetrie** — Senden an ein Metrik-Backend, das die
  integrierten Middlewares nicht kennen.
- **Übergreifende Validierung** — Sicherstellen, dass jeder aufgelöste
  Provider einem Schema entspricht.
- **Tracing-Instrumentierung** — An jede Auflösung einen Span anhängen.
- **Reine Test-Middleware** — Den Auflösungsgraphen für eine
  Test-Assertion erfassen.

Der Großteil des Anwendungscodes benötigt überhaupt keine DI-Middleware.

## Anti-Patterns {#anti-patterns}

- **Geschäftslogik in DI-Middleware platzieren.** Sie wird zum
  Erstellungszeitpunkt ausgeführt, nicht pro Aufruf. Belange von Methodenaufrufen
  gehören in Netron-Middleware.
- **Seiteneffekte in Middleware.** Middleware sollte beobachten und
  dekorieren, nicht die Anwendung mutieren. Eine Middleware, die
  weitere Provider registriert, ist ein Warnsignal.
- **Asynchrone Arbeit, die in `onStart` gehört.** Aufwändige Initialisierung gehört
  in Lifecycle-Hooks, in denen das Framework sie korrekt sequenzieren kann.
