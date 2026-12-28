---
sidebar_position: 3
id: "de/titan/netron/middleware"
slug: "/de/docs/titan/netron/middleware"
title: "RPC-Middleware"
description: "Aufrufbezogenes Wrapping für Querschnittsfunktionen."
locale: "de"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# RPC-Middleware {#rpc-middleware}

RPC-Middleware umschließt Netron-Aufrufe über HTTP. Sie wird serverseitig
rund um den Dispatch ausgeführt. Verwenden Sie sie für Querschnittsfunktionen,
die einheitlich greifen sollen — Authentifizierungsprüfungen, Rate-Limiting,
Tracing, Logging und Metriken.

Middleware ist **ein HTTP-Transport-Feature**. Die Pipeline befindet sich in
`netron/transport/http/middleware/`, und die eigentliche Schnittstelle ist die
Klasse `MiddlewarePipeline` (`MiddlewarePipeline` in `netron/transport/http/middleware/pipeline.ts`) — es gibt weder ein
`INetronMiddleware`-Interface noch eine `netron.use()`-Methode. Die
persistenten Transporte (WebSocket / TCP / Unix) instanziieren diese Pipeline
**nicht**. Sie rufen beim Paket-Dispatch dieselbe Funktion zur
Aufrufautorisierung auf, die auch die HTTP-Authentifizierungs-Middleware
verwendet: registrierte ACLs, deklarierte Methodenanforderungen und optionales
Default-Deny. Der Aufruf-Wrapper erhält den daraus resultierenden
Berechtigungskontext. Die Muster auf dieser Seite gelten daher, wenn Sie über
HTTP ausliefern. (Der unten verwendete transportunabhängige *Kontext*-Typ
`NetronMiddlewareContext` ist einmalig in
`NetronMiddlewareContext` in `netron/transport/http/middleware/types.ts` definiert und wird von der HTTP-spezifischen Erweiterung wiederverwendet.)

> Nicht zu verwechseln mit **DI-Middleware**, die die Container-Auflösung
> umschließt. Informationen zur Unterscheidung finden Sie unter
> [DI-Middleware](../di/middleware.md).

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

- `peer` — den `LocalPeer | RemotePeer`, der den Aufruf verarbeitet.
- `serviceName` / `methodName` — was aufgerufen wird.
- `input` — die Eingabe des Aufrufs; `result` — der Rückgabewert (wird rund um `next()` gesetzt).
- `error` — gesetzt, falls beim Dispatch ein Fehler ausgelöst wurde.
- `metadata` — eine `Map<string, unknown>` für aufrufbezogene Daten; der
  Authentifizierungskontext und der Authorization-Header liegen hier
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — auf `true` setzen, um den Rest der aktuellen Phase abzukürzen.

Der HTTP-spezifische `HttpMiddlewareContext` erweitert dies um `request`,
`response`, `route`, `params`, `query`, `body` und `cookies`.

`next()` ruft die nächste Middleware (oder den Dispatch) auf. Es gibt
`Promise<void>` zurück — es gibt keinen Rückgabewert; lesen und schreiben Sie
stattdessen `ctx.result`.

## Middleware registrieren {#registering-middleware}

Middleware wird auf der `MiddlewarePipeline` des HTTP-Servers registriert,
nicht auf `Netron`. Die Pipeline stellt Folgendes bereit:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Jede Registrierung akzeptiert eine optionale `MiddlewareConfig`
(`{ name, priority?, condition?, onError?, services?, methods? }`) und eine
`MiddlewareStage`. In der Praxis verdrahtet der HTTP-Server seine eigenen
Standards (Request-ID, Token-Extraktion, die `NetronAuthMiddleware`);
Bootstrap-Code der Anwendung fügt benutzerdefinierte Middleware dort hinzu, wo
er den Transport konstruiert.

## Phasen und Reihenfolge {#stages-and-order}

Die Pipeline läuft in fünf **Phasen** (`MiddlewareStage`), und innerhalb einer
Phase wird Middleware nach `priority` geordnet (kleinere Werte laufen zuerst,
Standard ist `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — am frühesten; der HTTP-Server registriert hier die
  Request-ID und die Token-Extraktion.
- **`PRE_INVOKE`** — bevor die Methode ausgeführt wird;
  Authentifizierung/Autorisierung (`NetronAuthMiddleware`), Rate-Limiting und
  Validierung gehören hierher.
- **`POST_INVOKE` / `POST_PROCESS`** — nach dem Dispatch; Anpassung der
  Antwortstruktur, Komprimierung und Logging.
- **`ERROR`** — wird ausgeführt, wenn eine Phase einen Fehler auslöst.

Platzieren Sie günstigere Prüfungen vor aufwendigeren (z. B. ein
Rate-Limit-Lookup vor einem aufwendigen Parsing), indem Sie ihnen eine
niedrigere `priority` geben.

## Eine eigene Middleware — Zeitmessung {#a-custom-middleware--timing}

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

Titan liefert außerdem vorgefertigte Middleware-Factories auf
`NetronBuiltinMiddleware` und `HttpBuiltinMiddleware`
(`@omnitron-dev/titan/netron/transport/http`) mit:

| Namespace | Vorgefertigte Middleware-Helfer |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Richtlinien pro Methode über Dekoratoren {#per-method-policy-via-decorators}

Methoden-Dekoratoren (`@Auth`, `@RateLimit`, `@Cache`) sind **keine**
Middleware-Klassen — sie schreiben `reflect-metadata` auf die Methode
(der `Auth`-Dekorator in `decorators/core.ts`, `:805`, `:822`, speichert
`METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Die
Authentifizierungs-Middleware (und bei WS/TCP der Inline-Dispatch-Pfad) liest
diese Metadaten aus und setzt sie durch:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Dieselbe Richtlinie lässt sich auch direkt inline auf `@Public` ausdrücken
(`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`);
die eigenständigen Dekoratoren trennen die Belange lediglich optisch voneinander.

In beiden Fällen erfolgt die Durchsetzung *innerhalb* des Auth-/Rate-Limit-Schritts
der Pipeline (oder inline bei WS/TCP) — es gibt keine separate
Middleware-Instanz pro Methode. Der globale Schritt übernimmt die eigentliche
Arbeit (Token validieren, Benutzer auflösen); die Dekorator-Metadaten liefern
die spezifische Richtlinie.

## Middleware auf bestimmte Methoden beschränken {#scoping-middleware-to-specific-methods}

Es gibt keinen `@Skip`-Dekorator. Um Middleware einzugrenzen (oder
auszuschließen), verwenden Sie die Registrierungsfilter auf `MiddlewareConfig`
— `services` / `methods` (String-Liste oder `RegExp`) und `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Die integrierte Authentifizierungs-Middleware (`createAuthMiddleware` /
`NetronAuthMiddleware`) akzeptiert ebenfalls die Optionen
`skipServices` / `skipMethods` (`AuthMiddlewareOptions`), und jede Middleware
kann `ctx.skipRemaining` setzen, um den Rest ihrer Phase abzukürzen (dies wird
von der Pipeline bei `ctx.skipRemaining` in `MiddlewarePipeline` berücksichtigt).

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

Gehen Sie sparsam mit Mutationen um. Eine Validierung pro Methode eignet sich
besser für inhaltliche Regeln; Middleware sollte sich um übergreifende
Transformationen kümmern (Normalisierung, Trimmen, Umwandlung in eine kanonische
Form).

## Die Response modifizieren {#modifying-the-response}

`next()` führt den Dispatch aus und füllt `ctx.result`; transformieren Sie es
danach:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Nützlich für Response-Envelopes, Versionskennzeichnungen oder Schwärzungen.

## Fehler abfangen {#error-interception}

Fehler beim Dispatch treten als Exception aus `next()` zutage (und werden auch
auf `ctx.error` gesetzt). Gängiges Muster:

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

Vermeiden Sie es, Fehler zu verschlucken. Fehler, die von einer Middleware
unterdrückt werden, führen zu stillen Ausfällen; der Client sieht eine
erfolgreiche Antwort ohne echtes Ergebnis.

## Anti-Patterns {#anti-patterns}

- **`next()` mehr als einmal aufrufen.** Das Ergebnis ist undefiniert. Ein Teil
  der Middleware-Kette wird doppelt ausgeführt; der Client erhält unter
  Umständen zwei Antworten oder eine fehlerhafte Antwort.
- **`next()` aufgrund einer Bedingung überspringen.** Wenn Sie die Methode
  umgehen, müssen Sie einen Rückgabewert erzeugen. Das Umgehen ist das richtige
  Muster für Caching-Middleware (einen zwischengespeicherten Wert zurückgeben);
  bei Guards sollten Sie stattdessen einen Fehler auslösen.
- **Langlaufende asynchrone Aufgaben.** Jede Middleware verlängert die
  Aufrufdauer. Halten Sie Middleware schnell oder führen Sie Aufgaben asynchron
  aus, nachdem `next()` zurückgekehrt ist (z. B. asynchrones Logging).
- **Zustand zwischen Middlewares über globale Variablen teilen.** Verwenden Sie
  `ctx.metadata` — es ist aufrufbezogen und isoliert.
