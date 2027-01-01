---
sidebar_position: 7
id: "de/titan/di/middleware"
slug: "/de/docs/titan/di/middleware"
title: "DI-Middleware"
description: "Umschließen Sie die Container-Auflösung selbst — Retry, Caching, Rate-Limiting, Circuit-Breaker, Logging, Validierung und Transaktionen."
locale: "de"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# DI-Middleware {#di-middleware}

DI-Middleware umschließt die **Container-Auflösung**. Sie wird zum
Erstellungszeitpunkt ausgeführt, nicht zum Aufrufzeitpunkt. Verwenden Sie sie,
um übergreifendes Verhalten bei der Konstruktion von Providern hinzuzufügen,
nicht bei deren Methodenaufrufen.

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

> **DI-Middleware ≠ Netron-Middleware.** Diese Seite behandelt das
> Umschließen der Auflösung von Providern. Informationen zum Umschließen
> des RPC-Dispatch pro Aufruf finden Sie unter
> [Netron-Middleware](../netron/middleware.md).

## Das Interface `Middleware` {#the-middleware-interface}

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

`next()` löst den Provider auf; rufen Sie diese Funktion genau einmal auf und
geben Sie den Wert zurück.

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

| Middleware                 | Zweck                                                     |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Konstruktion erneut versuchen, falls ein Fehler geworfen wird |
| `LoggingMiddleware`        | Jede Auflösung mit Zeitmessung protokollieren (verwendet `createNullLogger()` — stumm, sofern nicht durch eigene Logging-Middleware ersetzt) |
| `CachingMiddleware`        | Aufgelöste Instanzen nach Token-Name cachen, wenn eine `Map` an `(container as any).__middlewareCache` angehängt ist (sonst ein No-Op) |
| `RateLimitMiddleware`      | Auflösungen ablehnen, die einen Schwellenwert überschreiten (**async** — erfordert `resolveAsync()`) |
| `ValidationMiddleware`     | Aufgelöste Instanz gegen ein Schema validieren            |
| `TransactionMiddleware`    | Auflösung in einer Transaktion ausführen (DB-bewusste Kontexte) |
| `CircuitBreakerMiddleware` | Circuit nach aufeinanderfolgenden Auflösungsfehlern öffnen |

Diese gibt es in zwei Varianten. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` und `TransactionMiddleware`
sind **vorgefertigte Middleware-Objekte** (`export const … = createMiddleware(…)`)
— fügen Sie diese direkt hinzu. `CircuitBreakerMiddleware` und
`RateLimitMiddleware` sind **Klassen**, die Sie mit `new` instanziieren
(z. B. `new RateLimitMiddleware(100, 60000)`).

## Middleware anwenden {#applying-middleware}

Middleware wird einzeln über `container.addMiddleware()` hinzugefügt,
was den Container für das Method-Chaining zurückgibt:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **Synchrone vs. asynchrone Middleware:** Jede Middleware, deren `execute`-Funktion
> ein `Promise` zurückgibt (einschließlich `RateLimitMiddleware` und jeder
> benutzerdefinierten `async`-Middleware), kann nur unter `await container.resolveAsync(token)`
> ausgeführt werden. Der Aufruf des synchronen `container.resolve(token)`, während
> asynchrone Middleware registriert ist, wirft
> `TitanError('Middleware async/sync mismatch: ...')`. Schreiben Sie synchrone
> `execute`-Funktionen, wenn Aufrufer `container.resolve()` verwenden.

Die Ausführungsreihenfolge wird durch das Feld `priority` jeder Middleware
bestimmt (höhere Priorität wird zuerst ausgeführt); der Container sortiert
beim Einfügen. Es gibt keine Reihenfolge anhand der Array-Position — setzen
Sie `priority` explizit, wenn die Reihenfolge eine Rolle spielt.

## Benutzerdefinierte Middleware mit `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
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

## Middleware komponieren {#composing-middleware}

`composeMiddleware(...middlewares)` akzeptiert Middleware-Instanzen als
Rest-Argumente und erzeugt eine einzelne Middleware, die sie verkettet. Dies
ist nützlich, um zusammengehörige Middleware als eine Einheit zu gruppieren
und die zusammengesetzte Middleware anschließend mit einem einzigen Aufruf von
`addMiddleware()` hinzuzufügen. Beachten Sie, dass `composeMiddleware` immer
eine **`async`**-Middleware zurückgibt — sobald sie einem Container hinzugefügt
wurde, müssen Aufrufer Tokens über `await container.resolveAsync(token)` auflösen
(das synchrone `container.resolve()` wirft `Middleware async/sync mismatch`).

`MiddlewarePipeline` ist die Klasse, die die Ausführung steuert; der Container
erstellt intern eine Instanz davon, aber Sie können auch selbst eine
erstellen, wenn Sie Middleware isoliert testen müssen.

## Bedingte Ausführung {#conditional-execution}

Middleware kann pro Auflösung über `condition` deaktiviert werden:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Wenn `condition(ctx)` false zurückgibt, wird die Middleware für diese
Auflösung übersprungen und `next()` wird direkt ausgeführt.

## Token-spezifische Middleware {#per-token-middleware}

Nexus verfügt weder über einen integrierten `tokens`-Filter für Middleware-Konstruktoren
noch über ein `middleware:`-Feld in Provider-Definitionen. Beschränken Sie eine
Middleware auf bestimmte Tokens, indem Sie `condition: (ctx) => ctx.token === MY_TOKEN`
(oder `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`) wie oben gezeigt verwenden.

## Wann man DI-Middleware schreiben sollte {#when-to-write-di-middleware}

Benutzerdefinierte DI-Middleware ist *selten*. Die integrierten Varianten decken
die meisten Anwendungsfälle ab. Schreiben Sie Ihre eigene Middleware, wenn Sie
Folgendes benötigen:

- **Projektspezifische Telemetrie** — Metriken an ein Backend senden, das
  die integrierten Middlewares nicht kennen.
- **Übergreifende Validierung** — sicherstellen, dass jeder aufgelöste
  Provider einem Schema entspricht.
- **Tracing-Instrumentierung** — an jede Auflösung einen Span anhängen.
- **Reine Test-Middleware** — den Auflösungsgraphen für eine
  Test-Assertion erfassen.

Der Großteil des Anwendungscodes benötigt überhaupt keine DI-Middleware.

## Anti-Patterns {#anti-patterns}

- **Geschäftslogik in DI-Middleware platzieren.** Sie wird zum
  Konstruktionszeitpunkt ausgeführt, nicht pro Aufruf. Belange von
  Methodenaufrufen gehören in Netron-Middleware.
- **Seiteneffekte in Middleware.** Middleware sollte beobachten und
  dekorieren, nicht die Anwendung verändern. Eine Middleware, die weitere
  Provider registriert, ist ein Anti-Pattern.
- **Asynchrone Arbeit, die in `onStart` gehört.** Aufwendige Einrichtung
  gehört in Lifecycle-Hooks, in denen das Framework sie korrekt sequenzieren kann.
