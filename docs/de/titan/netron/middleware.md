---
sidebar_position: 3
id: "de/titan/netron/middleware"
slug: "/de/docs/titan/netron/middleware"
title: "RPC-Middleware"
description: "Aufrufbezogene Kapselung für Querschnittsfunktionen."
locale: "de"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# RPC-Middleware {#rpc-middleware}

RPC-Middleware kapselt Netron-Aufrufe über HTTP. Sie wird serverseitig rund um den Dispatch ausgeführt. Verwenden Sie sie für Querschnittsfunktionen, die einheitlich gelten sollen – etwa Authentifizierungsprüfungen, Rate-Limiting, Tracing, Logging und Metriken.

Middleware ist **ein Feature des HTTP-Transports**. Die Pipeline befindet sich in `netron/transport/http/middleware/`, und die eigentliche Schnittstelle ist die Klasse `MiddlewarePipeline` (`MiddlewarePipeline` in `netron/transport/http/middleware/pipeline.ts`) – es gibt weder ein `INetronMiddleware`-Interface noch eine `netron.use()`-Methode. Die persistenten Transporte (WebSocket / TCP / Unix) instanziieren diese Pipeline **nicht**. Sie rufen beim Paket-Dispatch dieselbe Funktion zur Aufrufautorisierung auf, die auch die HTTP-Authentifizierungs-Middleware nutzt: registrierte ACLs, deklarierte Methodenanforderungen und optionales Default-Deny. Der Aufruf-Wrapper erhält den daraus resultierenden Authority-Kontext. Die Muster auf dieser Seite gelten daher, wenn Sie über HTTP ausliefern. (Der unten verwendete transportagnostische *Kontext*-Typ `NetronMiddlewareContext` ist einmalig als `NetronMiddlewareContext` in `netron/transport/http/middleware/types.ts` definiert und wird von der HTTP-spezifischen Erweiterung wiederverwendet.)

> Nicht zu verwechseln mit **DI-Middleware**, die die Container-Auflösung kapselt. Zur Abgrenzung siehe [DI-Middleware](../di/middleware.md).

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
- `input` – die Eingabe des Aufrufs; `result` – der Rückgabewert (wird rund um `next()` gesetzt).
- `error` – wird gesetzt, wenn der Dispatch eine Ausnahme ausgelöst hat.
- `metadata` – eine `Map<string, unknown>` für aufrufbezogene Daten; hier liegen der Auth-Kontext und der Authorization-Header (`ctx.metadata.get('authContext')`).
- `timing` – `{ start, middlewareTimes }`.
- `skipRemaining` – auf `true` setzen, um den Rest der Stage abzukürzen.

Der HTTP-spezifische `HttpMiddlewareContext` erweitert dies um `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` ruft die nächste Middleware (oder den Dispatch) auf. Sie gibt `Promise<void>` zurück – es wird kein Ergebnis zurückgegeben; lesen und schreiben Sie stattdessen `ctx.result`.

## Middleware registrieren {#registering-middleware}

Middleware wird an der `MiddlewarePipeline` des HTTP-Servers registriert, nicht an `Netron`. Die Pipeline stellt bereit:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Jede Registrierung akzeptiert eine optionale `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) und eine `MiddlewareStage`. In der Praxis verdrahtet der HTTP-Server seine eigenen Standardwerte (Request-ID, Token-Extraktion, die `NetronAuthMiddleware`); der App-Bootstrap-Code fügt benutzerdefinierte Middleware dort hinzu, wo er den Transport erstellt.

## Stages und Reihenfolge {#stages-and-order}

Die Pipeline läuft in fünf **Stages** (`MiddlewareStage`), und innerhalb einer Stage wird die Middleware nach `priority` sortiert (niedrigere Werte laufen zuerst, Standard `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** – früheste Phase; der HTTP-Server registriert hier Request-ID und Token-Extraktion.
- **`PRE_INVOKE`** – vor der Ausführung der Methode; Authentifizierung/Autorisierung (`NetronAuthMiddleware`), Rate-Limiting und Validierung gehören hierher.
- **`POST_INVOKE` / `POST_PROCESS`** – nach dem Dispatch; Response-Shaping, Komprimierung, Logging.
- **`ERROR`** – wird ausgeführt, wenn eine Stage einen Fehler auslöst.

Platzieren Sie günstigere Prüfungen vor aufwendigeren (z. B. ein Rate-Limit-Lookup vor einem rechenintensiven Parsing), indem Sie ihnen eine niedrigere `priority` geben.

## Eine eigene Middleware – Zeitmessung {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan liefert zudem fertige Factories auf `NetronBuiltinMiddleware` (Metriken, Logging, Circuit-Breaker, Retry, Caching, …) und `HttpBuiltinMiddleware` (CORS, Komprimierung, Body-Parsing, Security-Header).

## Methodenbezogene Richtlinien über Decorators {#per-method-policy-via-decorators}

Methoden-Decorators (`@Auth`, `@RateLimit`, `@Cache`) sind **keine** Middleware-Klassen – sie schreiben `reflect-metadata` auf die Methode (der `Auth`-Decorator in `decorators/core.ts`, `:805`, `:822`, speichert `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Die Auth-Middleware (und bei WS/TCP der Inline-Dispatch-Pfad) liest diese Metadaten aus und setzt sie durch:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Dieselbe Richtlinie lässt sich auch inline direkt auf `@Public` ausdrücken (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); die eigenständigen Decorators trennen die Anliegen lediglich optisch.

In beiden Fällen läuft die Durchsetzung *innerhalb* des Auth-/Rate-Limit-Schritts der Pipeline (oder inline bei WS/TCP) – es gibt keine separate Middleware-Instanz pro Methode. Der globale Schritt übernimmt die Hauptarbeit (Token validieren, Benutzer auflösen); die Decorator-Metadaten liefern die konkrete Richtlinie.

## Middleware auf bestimmte Methoden eingrenzen {#scoping-middleware-to-specific-methods}

Einen `@Skip`-Decorator gibt es nicht. Um Middleware einzugrenzen (oder auszuschließen), verwenden Sie die Registrierungsfilter in `MiddlewareConfig` – `services` / `methods` (String-Liste oder `RegExp`) sowie `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Die integrierte Auth-Middleware (`createAuthMiddleware` / `NetronAuthMiddleware`) akzeptiert ebenfalls die Optionen `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), und jede Middleware kann `ctx.skipRemaining` setzen, um den Rest ihrer Stage abzukürzen (von der Pipeline bei `ctx.skipRemaining` in `MiddlewarePipeline` berücksichtigt).

## Den Request modifizieren {#modifying-the-request}

Middleware kann `ctx.input` vor dem Aufruf von `next()` verändern – zum Beispiel zur Normalisierung der Eingabe oder zum Injizieren abgeleiteter Daten:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Nehmen Sie Mutationen sparsam vor. Für inhaltliche Regeln eignet sich eine methodenbezogene Validierung besser; Middleware sollte querschnittsübergreifende Transformationen übernehmen (Normalisierung, Trimming, Umwandlung in eine kanonische Form).

## Die Response modifizieren {#modifying-the-response}

`next()` führt den Dispatch aus und füllt `ctx.result`; transformieren Sie das Ergebnis anschließend:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Nützlich für Response-Envelopes, Versionsstempel oder Schwärzung (Redaction).

## Fehler abfangen {#error-interception}

Fehler beim Dispatch äußern sich als Ausnahme aus `next()` (und werden zusätzlich auf `ctx.error` gesetzt). Gängiges Muster:

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Vermeiden Sie das Verschlucken von Fehlern. Fehler, die von einer Middleware unterdrückt werden, führen zu stillen Ausfällen; der Client erhält eine erfolgreiche Antwort ohne echtes Ergebnis.

## Anti-Patterns {#anti-patterns}

- **`next()` mehr als einmal aufrufen.** Das Ergebnis ist undefiniert. Ein Teil der Middleware in der Kette läuft zweimal; der Client erhält möglicherweise zwei Antworten oder eine fehlerhafte Antwort.
- **`next()` aufgrund einer Bedingung überspringen.** Wenn Sie die Methode umgehen, müssen Sie einen Rückgabewert erzeugen. Ein Bypass ist das richtige Muster für Caching-Middleware (Rückgabe eines gecachten Werts); werfen Sie bei Guards stattdessen einen Fehler.
- **Lang laufende asynchrone Aufgaben.** Jede Middleware verlängert die Aufrufdauer. Halten Sie Middleware schnell oder führen Sie Arbeiten asynchron aus, nachdem `next()` zurückgekehrt ist (z. B. asynchrones Logging).
- **Zustand zwischen Middlewares über globale Variablen teilen.** Verwenden Sie `ctx.metadata` – dies ist aufrufbezogen und isoliert.
