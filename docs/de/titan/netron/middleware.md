---
sidebar_position: 3
id: "de/titan/netron/middleware"
slug: "/de/docs/titan/netron/middleware"
title: "RPC-Middleware"
description: "Aufrufbezogenes Wrapping für Querschnittsbelange."
locale: "de"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a079a8ed4c3b3a72"
---

# RPC-Middleware {#rpc-middleware}

RPC-Middleware umschließt Netron-Aufrufe über HTTP. Sie wird serverseitig rund um den Dispatch ausgeführt. Verwenden Sie sie für Querschnittsbelange, die einheitlich gelten – Auth-Prüfungen, Rate-Limiting, Tracing, Logging und Metriken.

Middleware ist **ein HTTP-Transport-Feature**. Die Pipeline befindet sich in `netron/transport/http/middleware/`, und die eigentliche Schnittstelle ist die Klasse `MiddlewarePipeline` (`MiddlewarePipeline` in `netron/transport/http/middleware/pipeline.ts`) – es gibt kein `INetronMiddleware`-Interface und keine `netron.use()`-Methode. Die persistenten Transporte (WebSocket / TCP / Unix) instanziieren diese Pipeline **nicht**. Sie rufen beim Paket-Dispatch dieselbe Aufruf-Autorisierungsfunktion auf, die auch die HTTP-Authentifizierungs-Middleware verwendet: registrierte ACLs, deklarierte Methodenanforderungen und optionales Default-Deny. Der Aufruf-Wrapper erhält den resultierenden Authority-Kontext. Die Muster auf dieser Seite gelten daher, wenn Sie über HTTP ausliefern. (Der unten verwendete transportunabhängige *Kontext*-Typ `NetronMiddlewareContext` ist einmalig als `NetronMiddlewareContext` in `netron/transport/http/middleware/types.ts` definiert und wird von der HTTP-spezifischen Erweiterung wiederverwendet.)

> Nicht zu verwechseln mit **DI-Middleware**, die die Container-Auflösung umschließt. Siehe [DI-Middleware](../di/middleware.md) für die Abgrenzung.

## Die Middleware-Funktion {#the-middleware-function}

Eine Middleware ist eine einfache Funktion, keine Klasse mit `handle()`:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) enthält:

- `peer` – der `LocalPeer | RemotePeer`, der den Aufruf verarbeitet.
- `serviceName` / `methodName` – was aufgerufen wird.
- `input` – die Aufrufeingabe; `result` – der Rückgabewert (gesetzt rund um `next()`).
- `error` – gesetzt, falls der Dispatch eine Exception ausgelöst hat.
- `metadata` – eine `Map<string, unknown>` für aufrufbezogene Daten; hier befinden sich der Auth-Kontext und der Authorization-Header (`ctx.metadata.get('authContext')`).
- `timing` – `{ start, middlewareTimes }`.
- `signal` / `deadline` – optionales `AbortSignal` und lokale `performance.now()`-Aufruf-Deadline, die mit `getCurrentInvocationContext()` geteilt wird.
- `skipRemaining` – auf `true` setzen, um den Rest der Phase abzukürzen.

Der HTTP-spezifische `HttpMiddlewareContext` erweitert dies um `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` ruft die nächste Middleware (oder den Dispatch) auf. Sie gibt `Promise<void>` zurück – es gibt keinen Rückgabewert; lesen bzw. schreiben Sie stattdessen `ctx.result`.

## Middleware registrieren {#registering-middleware}

Middleware wird auf der `MiddlewarePipeline` des HTTP-Servers (`httpServer.globalPipeline`) registriert, nicht auf `Netron`. Die Pipeline stellt Folgendes bereit:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Jede Registrierung akzeptiert ein optionales `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) und eine `MiddlewareStage`. In der Praxis verdrahtet der HTTP-Server seine eigenen Standardwerte (Request-ID, Token-Extraktion, die `NetronAuthMiddleware`); der App-Bootstrap-Code fügt benutzerdefinierte Middleware dort hinzu, wo er den Transport konstruiert.

## Phasen und Reihenfolge {#stages-and-order}

Die Pipeline läuft in fünf **Phasen** (`MiddlewareStage`), und innerhalb einer Phase wird Middleware nach `priority` sortiert (niedrigere Werte laufen zuerst, Standard `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** – am frühesten; der HTTP-Server registriert hier Request-ID und Token-Extraktion.
- **`PRE_INVOKE`** – vor der Ausführung der Methode; hierher gehören Auth/Autorisierung (`NetronAuthMiddleware`), Rate-Limiting und Validierung.
- **`POST_INVOKE` / `POST_PROCESS`** – nach dem Dispatch; Response-Shaping, Kompression, Logging.
- **`ERROR`** – wird ausgeführt, wenn eine Phase einen Fehler wirft.

Platzieren Sie günstigere Prüfungen vor teureren (z. B. ein Rate-Limit-Lookup vor einem aufwendigen Parse), indem Sie ihnen eine niedrigere `priority` geben.

## Eine benutzerdefinierte Middleware – Zeitmessung {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan liefert außerdem vorgefertigte Middleware-Factories auf `NetronBuiltinMiddleware` und `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Vorgefertigte Middleware-Hilfsfunktionen |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (sowie `*Middleware`-Aliase) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Methodenbezogene Richtlinien über Decorators {#per-method-policy-via-decorators}

Methoden-Decorators (`@Auth`, `@RateLimit`, `@Cache`) aus `@omnitron-dev/titan/decorators` sind **keine** Middleware-Klassen – sie schreiben `reflect-metadata` auf die Methode (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (und `@Public({ auth })`)** WIRD automatisch von Netrons HTTP-Auth-Middleware und vom Inline-Dispatch-Pfad auf WebSocket / TCP / Unix durchgesetzt.
- **`@RateLimit` und `@Cache` aus `@omnitron-dev/titan/decorators`** hängen in `v0.4.45` lediglich Metadaten an – der Netron-Dispatcher setzt sie **nicht** automatisch durch. Verwenden Sie für methodenbezogenes Rate-Limiting `@RateLimit` aus [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) oder `BuiltInPolicies.rateLimit` innerhalb von `@Auth({ policies })`; für listener-weite Request-Budgets konfigurieren Sie `TransportRequestLimiter` / `options.rateLimit` auf dem Transport-Server.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Die Autorisierungsrichtlinie kann auch direkt inline auf `@Public` selbst angegeben werden (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Middleware auf bestimmte Methoden beschränken {#scoping-middleware-to-specific-methods}

Es gibt keinen `@Skip`-Decorator. Um Middleware einzugrenzen (oder auszuschließen), verwenden Sie die Registrierungsfilter auf `MiddlewareConfig` – `services` / `methods` (String-Liste oder `RegExp`) und `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Die integrierte Auth-Middleware (`createAuthMiddleware` / `NetronAuthMiddleware`) akzeptiert ebenfalls die Optionen `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), und jede Middleware kann `ctx.skipRemaining` setzen, um den Rest ihrer Phase abzukürzen (wird von der Pipeline über `ctx.skipRemaining` in `MiddlewarePipeline` berücksichtigt).

## Die Anfrage modifizieren {#modifying-the-request}

Middleware kann `ctx.input` vor dem Aufruf von `next()` mutieren – zum Beispiel, um Eingaben zu normalisieren oder abgeleitete Daten einzufügen:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Mutieren Sie sparsam. Methodenbezogene Validierung eignet sich besser für Inhaltsregeln; Middleware sollte querschnittliche Transformationen übernehmen (Normalisierung, Trimming, Konvertierung in eine kanonische Form).

## Die Antwort modifizieren {#modifying-the-response}

`next()` führt den Dispatch aus und befüllt `ctx.result`; transformieren Sie es danach:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Nützlich für Response-Envelopes, Versionsstempel und Schwärzung sensibler Daten.

## Fehler abfangen {#error-interception}

Dispatch-Fehler treten als Exception aus `next()` zutage (und werden ebenfalls auf `ctx.error` gesetzt). Gängiges Muster:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Vermeiden Sie das Verschlucken von Fehlern. Fehler, die von Middleware unterdrückt werden, werden zu stillen Fehlschlägen; der Client erhält eine erfolgreiche Antwort ohne echtes Ergebnis.

## Anti-Patterns {#anti-patterns}

- **`next()` mehr als einmal aufrufen.** Das Ergebnis ist undefiniert. Ein Teil der Middleware in der Kette läuft zweimal; der Client erhält möglicherweise zwei Antworten oder eine fehlerhafte Antwort.
- **`next()` aufgrund einer Bedingung überspringen.** Wenn Sie die Methode umgehen, müssen Sie einen Rückgabewert erzeugen. Das Umgehen ist das richtige Muster für Caching-Middleware (einen zwischengespeicherten Wert zurückgeben); werfen Sie bei Guards stattdessen einen Fehler.
- **Langlaufende asynchrone Arbeit.** Jede Middleware verlängert die Aufrufdauer. Halten Sie Middleware schnell oder führen Sie sie asynchron aus, nachdem `next()` zurückgekehrt ist (z. B. asynchrones Logging).
- **Zustand zwischen Middlewares über globale Variablen teilen.** Verwenden Sie `ctx.metadata` – es ist aufrufbezogen und isoliert.
