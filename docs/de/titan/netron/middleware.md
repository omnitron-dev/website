---
sidebar_position: 3
id: "de/titan/netron/middleware"
slug: "/de/docs/titan/netron/middleware"
title: "RPC-Middleware"
description: "Aufrufweises Wrapping für Querschnittsaufgaben."
locale: "de"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# RPC-Middleware {#rpc-middleware}

RPC-Middleware umschließt Netron-Aufrufe über HTTP. Sie wird serverseitig
rund um den Dispatch ausgeführt. Verwenden Sie sie für Querschnittsaufgaben,
die einheitlich greifen sollen — Authentifizierungsprüfungen, Rate-Limiting,
Tracing, Logging und Metriken.

Middleware ist **ein HTTP-Transport-Feature**. Die Pipeline befindet sich in
`netron/transport/http/middleware/`, und die eigentliche Oberfläche ist die
Klasse `MiddlewarePipeline` (`MiddlewarePipeline` in `netron/transport/http/middleware/pipeline.ts`) — es gibt weder
ein `INetronMiddleware`-Interface noch eine `netron.use()`-Methode. Die
persistenten Transporte (WebSocket / TCP / Unix) instanziieren diese Pipeline **nicht**.
Sie rufen beim Paket-Dispatch dieselbe Aufruf-Autorisierungsfunktion auf, die
auch die HTTP-Authentifizierungs-Middleware verwendet: registrierte ACLs, deklarierte
Methodenanforderungen und optionales Default-Deny. Der Aufruf-Wrapper erhält
den resultierenden Authority-Kontext. Die Muster auf dieser Seite gelten daher,
wenn Sie über HTTP bereitstellen. (Der nachfolgend verwendete transportagnostische *Kontext*-Typ
`NetronMiddlewareContext` ist einmalig in
`NetronMiddlewareContext` in `netron/transport/http/middleware/types.ts` definiert und wird von der HTTP-spezifischen Erweiterung wiederverwendet.)

> Nicht zu verwechseln mit **DI-Middleware**, die die Container-Auflösung
> umschließt. Den Unterschied finden Sie unter [DI-Middleware](../di/middleware.md).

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

- `peer` — der `LocalPeer | RemotePeer`, der den Aufruf verarbeitet.
- `serviceName` / `methodName` — was aufgerufen wird.
- `input` — die Eingabe des Aufrufs; `result` — der Rückgabewert (wird rund um `next()` gesetzt).
- `error` — gesetzt, falls der Dispatch eine Exception geworfen hat.
- `metadata` — eine `Map<string, unknown>` für aufrufbezogene Daten; der
  Auth-Kontext und der Authorization-Header liegen hier
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — auf `true` setzen, um den Rest der Stage abzukürzen.

Der HTTP-spezifische `HttpMiddlewareContext` erweitert dies um `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` ruft die nächste Middleware (oder den Dispatch) auf. Es gibt ein
`Promise<void>` zurück — es gibt keinen Rückgabewert; lesen und schreiben Sie
stattdessen `ctx.result`.

## Middleware registrieren {#registering-middleware}

Middleware wird auf der `MiddlewarePipeline` des HTTP-Servers
(`httpServer.globalPipeline`) registriert, nicht auf `Netron`. Die Pipeline stellt Folgendes bereit:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Jede Registrierung akzeptiert eine optionale `MiddlewareConfig`
(`{ name, priority?, condition?, onError?, services?, methods? }`) sowie
eine `MiddlewareStage`. In der Praxis verdrahtet der HTTP-Server seine eigenen
Standards (Request-ID, Token-Extraktion, die `NetronAuthMiddleware`);
der App-Bootstrap-Code fügt benutzerdefinierte Middleware dort hinzu, wo er den
Transport konstruiert.

## Stages und Reihenfolge {#stages-and-order}

Die Pipeline läuft in fünf **Stages** (`MiddlewareStage`), und innerhalb einer
Stage wird Middleware nach `priority` geordnet (kleinere Werte laufen zuerst, Standardwert
`100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — früheste Stage; der HTTP-Server registriert hier Request-ID
  und Token-Extraktion.
- **`PRE_INVOKE`** — bevor die Methode ausgeführt wird; Auth/Autorisierung
  (`NetronAuthMiddleware`), Rate-Limiting und Validierung gehören hierher.
- **`POST_INVOKE` / `POST_PROCESS`** — nach dem Dispatch; Response-Shaping,
  Komprimierung, Logging.
- **`ERROR`** — wird ausgeführt, wenn eine Stage einen Fehler wirft.

Platzieren Sie günstigere Prüfungen vor aufwendigeren (z. B. ein Rate-Limit-Lookup vor einem
schweren Parsing-Schritt), indem Sie ihnen eine niedrigere `priority` geben.

## Eine eigene Middleware — Timing {#a-custom-middleware--timing}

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

Titan liefert außerdem fertige Middleware-Fabriken auf `NetronBuiltinMiddleware`
und `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`) mit:

| Namespace | Fertige Middleware-Helfer |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (plus `*Middleware`-Aliase) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Methodenbezogene Richtlinien über Dekoratoren {#per-method-policy-via-decorators}

Methoden-Dekoratoren (`@Auth`, `@RateLimit`, `@Cache`) aus
`@omnitron-dev/titan/decorators` sind **keine** Middleware-Klassen — sie schreiben
`reflect-metadata` auf die Methode (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (und `@Public({ auth })`)** WIRD automatisch durch Netrons
  HTTP-Auth-Middleware sowie über den Inline-Dispatch-Pfad auf WebSocket / TCP / Unix durchgesetzt.
- **`@RateLimit` und `@Cache` aus `@omnitron-dev/titan/decorators`** hängen
  in `v0.4.43` lediglich Metadaten an — der Netron-Dispatcher setzt sie **nicht**
  automatisch durch. Verwenden Sie für methodenbezogenes Rate-Limiting `@RateLimit`
  aus [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) oder
  `BuiltInPolicies.rateLimit` innerhalb von `@Auth({ policies })`; konfigurieren Sie
  für Listener-weite Request-Budgets `TransportRequestLimiter` / `options.rateLimit` auf
  dem Transport-Server.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Die Autorisierungsrichtlinie lässt sich auch direkt inline auf `@Public` selbst formulieren
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Middleware auf bestimmte Methoden eingrenzen {#scoping-middleware-to-specific-methods}

Es gibt keinen `@Skip`-Dekorator. Um Middleware einzugrenzen (oder auszuschließen), verwenden Sie
die Registrierungsfilter auf `MiddlewareConfig` — `services` /
`methods` (String-Liste oder `RegExp`) und `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Die integrierte Auth-Middleware (`createAuthMiddleware` /
`NetronAuthMiddleware`) akzeptiert ebenfalls die Optionen
`skipServices` / `skipMethods` (`AuthMiddlewareOptions`), und jede
Middleware kann `ctx.skipRemaining` setzen, um den Rest ihrer
Stage abzukürzen (wird von der Pipeline über `ctx.skipRemaining` in `MiddlewarePipeline` berücksichtigt).

## Den Request modifizieren {#modifying-the-request}

Middleware kann `ctx.input` vor dem Aufruf von `next()` verändern — zum
Beispiel, um Eingaben zu normalisieren oder abgeleitete Daten einzufügen:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Verändern Sie Eingaben sparsam. Für inhaltliche Regeln eignet sich eine
methodenbezogene Validierung besser; Middleware sollte Querschnittstransformationen
übernehmen (Normalisierung, Trimmen, Umwandlung in eine kanonische Form).

## Die Response modifizieren {#modifying-the-response}

`next()` führt den Dispatch aus und befüllt `ctx.result`; transformieren Sie es danach:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Nützlich für Response-Envelopes, Versionsstempel oder Schwärzungen.

## Fehler abfangen {#error-interception}

Dispatch-Fehler zeigen sich als Exception von `next()` (und werden ebenfalls auf
`ctx.error` gesetzt). Gängiges Muster:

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

Vermeiden Sie das Verschlucken von Fehlern. Fehler, die von einer Middleware unterdrückt werden, führen zu stillen
Fehlschlägen; der Client sieht eine erfolgreiche Antwort ohne echtes
Ergebnis.

## Anti-Patterns {#anti-patterns}

- **`next()` mehr als einmal aufrufen.** Das Ergebnis ist undefiniert.
  Einige Middlewares in der Kette laufen doppelt; der Client erhält möglicherweise
  zwei Antworten oder eine fehlerhafte Antwort.
- **`next()` anhand einer Bedingung überspringen.** Wenn Sie die
  Methode umgehen, müssen Sie einen Rückgabewert erzeugen. Das Umgehen ist das richtige
  Muster für Caching-Middleware (einen zwischengespeicherten Wert zurückgeben); werfen Sie bei
  Guards stattdessen einen Fehler.
- **Langlaufende asynchrone Arbeit.** Jede Middleware verlängert die Aufrufdauer.
  Halten Sie Middleware schnell oder führen Sie sie asynchron aus, nachdem
  `next()` zurückgekehrt ist (z. B. asynchrones Logging).
- **Zustand zwischen Middlewares über globale Variablen teilen.** Verwenden Sie
  `ctx.metadata` — es gilt pro Aufruf und ist isoliert.
