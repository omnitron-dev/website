---
sidebar_position: 3
id: "de/titan/netron/middleware"
slug: "/de/docs/titan/netron/middleware"
title: "RPC-Middleware"
description: "Aufrufbezogenes Wrapping für Querschnittsanliegen."
locale: "de"
canonicalId: "titan/netron/middleware"
canonicalSha256: "e85bbfabd38ec128"
---

# RPC-Middleware {#rpc-middleware}

RPC-Middleware umschließt Netron-Aufrufe über HTTP. Sie wird serverseitig rund um den Dispatch ausgeführt. Verwenden Sie sie für einheitlich geltende Querschnittsanliegen – wie Authentifizierungsprüfungen, Rate-Limiting, Tracing, Logging und Metriken.

Middleware ist **ein HTTP-Transport-Feature**. Die Pipeline befindet sich in `netron/transport/http/middleware/`, und die eigentliche Schnittstelle ist die Klasse `MiddlewarePipeline` (`MiddlewarePipeline` in `netron/transport/http/middleware/pipeline.ts`) – es gibt weder ein `INetronMiddleware`-Interface noch eine Methode `netron.use()`. Die persistenten Transporte (WebSocket / TCP / Unix) instanziieren diese Pipeline **nicht**. Sie rufen beim Paket-Dispatch dieselbe Aufruf-Autorisierungsfunktion auf, die auch die HTTP-Authentifizierungs-Middleware verwendet: registrierte ACLs, deklarierte Methodenanforderungen und optionales Default-Deny. Der Aufruf-Wrapper erhält den resultierenden Authority-Kontext. Die Muster auf dieser Seite gelten daher, wenn Sie Dienste über HTTP bereitstellen. (Der weiter unten verwendete transportagnostische *Kontexttyp*, `NetronMiddlewareContext`, wird einmalig als `NetronMiddlewareContext` in `netron/transport/http/middleware/types.ts` definiert und von der HTTP-spezifischen Erweiterung wiederverwendet.)

> Nicht zu verwechseln mit **DI-Middleware**, die die Container-Auflösung umschließt. Den Unterschied finden Sie unter [DI-Middleware](../di/middleware.md).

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
- `input` – die Aufrufeingabe; `result` – der Rückgabewert (wird rund um `next()` gesetzt).
- `error` – gesetzt, falls der Dispatch eine Ausnahme ausgelöst hat.
- `metadata` – eine `Map<string, unknown>` für aufrufbezogene Daten; der Auth-Kontext und der Authorization-Header befinden sich hier (`ctx.metadata.get('authContext')`).
- `timing` – `{ start, middlewareTimes }`.
- `signal` / `deadline` – optionales `AbortSignal` und lokale `performance.now()`-Aufruf-Deadline, die mit `getCurrentInvocationContext()` geteilt werden.
- `skipRemaining` – auf `true` setzen, um den Rest der Stage abzubrechen.

Der HTTP-spezifische `HttpMiddlewareContext` erweitert dies um `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` ruft ausschließlich die nächste Middleware innerhalb **derselben Stage** auf – `HttpServer` führt `PRE_PROCESS`, `PRE_INVOKE`, den Methoden-Dispatch, `POST_INVOKE`, `POST_PROCESS` und `ERROR` als getrennte Pipeline-Durchläufe aus, sodass `next()` den Methoden-Dispatch niemals umschließt. Es gibt `Promise<void>` zurück (für HTTP-Response-Payloads serialisiert `HttpServer` `(ctx as { output?: unknown }).output` und nicht `ctx.result`).

## Middleware registrieren {#registering-middleware}

Middleware wird auf der `MiddlewarePipeline` des HTTP-Servers (`httpServer.globalPipeline`) registriert, nicht auf `Netron`. Die Pipeline stellt Folgendes bereit:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Jede Registrierung akzeptiert eine optionale `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) und eine `MiddlewareStage`. In der Praxis verdrahtet der HTTP-Server seine eigenen Standardwerte (Request-ID, Token-Extraktion, die `NetronAuthMiddleware`); der App-Bootstrap-Code fügt benutzerdefinierte Middleware dort hinzu, wo der Transport erstellt wird.

## Stages und Reihenfolge {#stages-and-order}

Die Pipeline durchläuft fünf **Stages** (`MiddlewareStage`), und innerhalb einer Stage wird Middleware nach `priority` geordnet (niedrigere Werte laufen zuerst, Standard `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** – früheste Stage; der HTTP-Server registriert hier Request-ID und Token-Extraktion.
- **`PRE_INVOKE`** – bevor die Methode ausgeführt wird; Authentifizierung/Autorisierung (`NetronAuthMiddleware`), Rate-Limiting und Validierung gehören hierhin.
- **`POST_INVOKE` / `POST_PROCESS`** – nach dem Dispatch; Response-Shaping, Kompression, Logging.
- **`ERROR`** – wird ausgeführt, wenn eine Stage eine Ausnahme auslöst.

Platzieren Sie kostengünstige Prüfungen vor aufwendigeren (z. B. ein Rate-Limit-Lookup vor einem schweren Parse), indem Sie ihnen eine niedrigere `priority` zuweisen.

## Eine benutzerdefinierte Middleware – Timing {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan liefert zudem vorgefertigte Middleware-Factories über `NetronBuiltinMiddleware` und `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`) mit:

| Namespace | Vorgefertigte Middleware-Hilfsfunktionen |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (sowie `*Middleware`-Aliase) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Methodenbezogene Richtlinien über Dekoratoren {#per-method-policy-via-decorators}

Methodendekoratoren (`@Auth`, `@RateLimit`, `@Cache`) aus `@omnitron-dev/titan/decorators` sind **keine** Middleware-Klassen – sie schreiben `reflect-metadata` auf die Methode (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (und `@Public({ auth })`)** WIRD automatisch durch Netrons HTTP-Auth-Middleware sowie durch den Inline-Dispatch-Pfad über WebSocket / TCP / Unix durchgesetzt.
- **`@RateLimit` und `@Cache` aus `@omnitron-dev/titan/decorators`** hängen in `v0.4.48` lediglich Metadaten an – der Netron-Dispatcher setzt sie **nicht** automatisch durch. Für methodenbezogenes Rate-Limiting verwenden Sie `@RateLimit` aus [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) oder `BuiltInPolicies.rateLimit` innerhalb von `@Auth({ policies })`; für Listener-weite Request-Budgets konfigurieren Sie `TransportRequestLimiter` / `options.rateLimit` auf dem Transport-Server.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Die Autorisierungsrichtlinie lässt sich auch direkt inline auf `@Public` ausdrücken (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Middleware auf bestimmte Methoden eingrenzen {#scoping-middleware-to-specific-methods}

Es gibt keinen `@Skip`-Dekorator. Um Middleware einzugrenzen (oder auszuschließen), verwenden Sie die Registrierungsfilter in `MiddlewareConfig` – `services` / `methods` (String-Liste oder `RegExp`) sowie `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Die integrierte Auth-Middleware (`createAuthMiddleware` / `NetronAuthMiddleware`) akzeptiert außerdem die Optionen `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), und jede Middleware kann `ctx.skipRemaining` setzen, um den Rest ihrer Stage abzubrechen (wird von der Pipeline über `ctx.skipRemaining` in `MiddlewarePipeline` berücksichtigt).

## Den Request modifizieren {#modifying-the-request}

In `v0.4.48` validiert `HttpServer.invokeMethod` `message.input` nach `PRE_PROCESS` und `PRE_INVOKE`, überschreibt `ctx.input` und übergibt die validierte Payload an den Service-Handler – eine Änderung von `ctx.input` in der Middleware erreicht die Service-Methode daher **nicht**. Um abgeleitete requestbezogene Daten durch die Pipeline weiterzureichen, hängen Sie diese an `ctx.metadata` an; um RPC-Argumente zu normalisieren oder zu trimmen, wenden Sie ein Zod-`.transform(...)`-Schema auf den Contract an oder normalisieren Sie innerhalb des Handlers:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Die Response modifizieren {#modifying-the-response}

Registrieren Sie Response-Shaping-Middleware in `MiddlewareStage.POST_INVOKE` (oder `POST_PROCESS`). `HttpServer` serialisiert `(ctx as { output?: unknown }).output` in die HTTP-Response (nicht `ctx.result`):

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Nützlich für Response-Envelopes, Versionsstempel und Schwärzungen (Redaction).

## Fehler abfangen {#error-interception}

Da `PRE_INVOKE` vor dem Dispatch abgeschlossen wird, fängt ein `try { await next(); } catch` in `PRE_INVOKE` keine vom Handler ausgelösten Ausnahmen ab. Stattdessen weist `HttpServer` den abgefangenen `TitanError` dem Feld `ctx.error` zu und führt `MiddlewareStage.ERROR` für Logging, Metriken und Alerting aus (die HTTP-Response wird weiterhin aus dem ursprünglich abgefangenen `TitanError` formatiert, sodass `MiddlewareStage.ERROR` in `v0.4.48` Fehler beobachtet, anstatt den Response-Body neu zu mappen):

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Anti-Patterns {#anti-patterns}

- **`next()` mehr als einmal aufrufen.** Das Ergebnis ist undefiniert. Ein Teil der Middleware-Kette wird doppelt ausgeführt; der Client erhält möglicherweise zwei Responses oder eine fehlerhafte Response.
- **`next()` bedingt überspringen.** Wenn Sie die Methode umgehen, müssen Sie einen Rückgabewert liefern. Das Umgehen ist das richtige Muster für Caching-Middleware (Rückgabe eines gecachten Werts); für Guards werfen Sie stattdessen einen Fehler.
- **Langlaufende asynchrone Aufgaben.** Jede Middleware verlängert die Aufrufdauer. Halten Sie Middleware schnell oder führen Sie Aufgaben asynchron aus, nachdem `next()` zurückgekehrt ist (z. B. asynchrones Logging).
- **Zustand zwischen Middlewares über globale Variablen teilen.** Verwenden Sie `ctx.metadata` – dies ist aufrufbezogen und isoliert.
