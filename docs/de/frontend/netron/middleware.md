---
sidebar_position: 5
id: "de/frontend/netron/middleware"
slug: "/de/docs/frontend/netron/middleware"
title: "Middleware-Pipeline"
description: "Dreistufige Middleware-Pipeline, integrierte Middleware und benutzerdefinierte Middleware."
locale: "de"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# Middleware {#middleware}

Die Middleware-Pipeline umschließt jeden RPC-Aufruf – Authentifizierung,
Logging, Zeitmessung, Fehlertransformation, CSRF und benutzerdefinierte
Hooks. Drei Phasen, jeweils innerhalb priorisiert.

Middleware in `@omnitron-dev/netron-browser` sind **Factory-Funktionen, die
eine `MiddlewareFunction` zurückgeben** – es gibt keine Middleware-Klassen.
Sie registrieren sie an einem `HttpClient` oder `WebSocketClient` (nicht an
`NetronClient` – siehe [Middleware registrieren](#registering-middleware)).

## Dreistufige Pipeline {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Phase | Konstante | Ausführung | Typische Einsatzbereiche |
| ----- | --------- | ---------- | ------------------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Vor dem Transport-Aufruf | Auth-Header anhängen, CSRF-Token anhängen, Zeitmessung starten |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Nach erfolgreichem Transport-Aufruf | Antwort protokollieren/messen, Antwort-Header auslesen |
| `error` | `MiddlewareStage.ERROR` | Nachdem der Transport eine Ausnahme wirft | Token erneuern und wiederholen (Auth), Fehler transformieren |

Innerhalb einer Phase wird eine niedrigere `priority` zuerst ausgeführt
(Standardwert `100`). `HttpClient` und `WebSocketClient` führen `PRE_REQUEST`,
den Transport-Aufruf, `POST_RESPONSE` und `ERROR` als **getrennte**
Pipeline-Durchläufe aus – eine `PRE_REQUEST`-Middleware umschließt die
Netzwerkanfrage nicht mit `try { await next(); } catch`, und in der
`ERROR`-Phase ist `ctx.error` bereits befüllt, während `next()` keinen Fehler
wirft (Ausnahmen, die innerhalb einer `ERROR`-Middleware geworfen werden,
fängt `HttpClient` ab, um den ursprünglichen Transportfehler zu bewahren).
Beim HTTP-Transport löst eine `ERROR`-Middleware, die eine Auth-Wiederholung
signalisiert, höchstens **eine** erneute Sendung der Anfrage aus, wenn sich
die `auth:revision`-Sitzung nicht geändert hat **und** der Server entweder
einen expliziten Titan-401-Envelope vor dem RPC (ohne `id`, `success` oder
`data`) zurückgegeben hat oder der Aufruf mit `idempotent: true` markiert
wurde. Ein leerer HTTP-401-Status oder ein RPC-Fehler erfordert
`idempotent: true`, und ein Fehler, der in einer `POST_RESPONSE`-Middleware
geworfen wird, wiederholt niemals einen erfolgreichen RPC (siehe
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Retry, Caching und Circuit-Breaking sind in diesem Paket **keine**
> Middleware – siehe [Keine Middleware](#not-middleware).

## Struktur einer Middleware {#middleware-shape}

Eine Middleware ist eine einfache Funktion: `(ctx, next) => …`. Rufen Sie
`await next()` auf, um den Rest der Kette auszuführen.

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

Der Kontext (`ClientMiddlewareContext`):

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

Die pro Middleware an `client.use(mw, config?, stage?)` übergebene
Konfiguration ist vom Typ `Partial<MiddlewareConfig>` (jedes Feld
einschließlich `name` ist optional):

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## Middleware registrieren {#registering-middleware}

`client.use(middleware, config?, stage?)` registriert eine Middleware und gibt
`this` zurück (verkettbar). Verfügbar auf `HttpClient` und `WebSocketClient`.
`stage` ist standardmäßig `MiddlewareStage.PRE_REQUEST`.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

Alternativ können Sie eine Pipeline vorab erstellen und übergeben. Die Option
`middleware` ist ein **einzelner** `IMiddlewareManager` (eine
`MiddlewarePipeline`-Instanz) – **kein Array**:

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` hat keine Middleware-Option.** Die
High-Level-API `createClient()` / `NetronClient` stellt **keine**
Middleware-Option bereit. Um Middleware zu registrieren, instanziieren Sie
direkt einen `HttpClient` oder `WebSocketClient` und verwenden `.use(...)`
(oder die obige Pipeline-Option `middleware`).

## Integrierte Middleware {#built-in-middleware}

Die meisten Factory-Funktionen können direkt aus dem Paket-Root
(`@omnitron-dev/netron-browser`) importiert werden. Die beiden
Auth-**Fehler**-Hilfsfunktionen befinden sich ausschließlich im Subpath
`/middleware` – dies ist im jeweiligen Abschnitt vermerkt.

### `createAuthMiddleware` {#createauthmiddleware}

Hängt in der **Pre-Request**-Phase das Auth-Token an ausgehende Anfragen an.
`tokenProvider` ist erforderlich; alles andere ist optional. Für den
Cookie-Modus (T#176) kann eine `transport`-Strategie (`bearer` / `cookie` /
`hybrid`) angegeben werden; wird sie weggelassen, wird ein Bearer-Transport
aus den älteren Optionen `headerName` / `tokenPrefix` synthetisiert.

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
| `tokenProvider` | — | **Erforderlich.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | Bearer (synthetisiert) | `IClientTokenTransport`-Strategie; Cookie/Hybrid setzen `credentials: 'include'` |
| `headerName` | `'Authorization'` | Veraltet, nur für Bearer; wird ignoriert, wenn `transport` angegeben ist |
| `tokenPrefix` | `'Bearer '` | Veraltet, nur für Bearer; wird ignoriert, wenn `transport` angegeben ist |
| `skipServices` | `[]` | Zu überspringende Service-Namen |
| `skipMethods` | `[]` | Zu überspringende `service.method`-Paare |

Token-Provider-Hilfsfunktionen:

- `SimpleTokenProvider(token | () => string | null)` – umschließt einen
  statischen String oder eine Getter-Funktion.
- `StorageTokenProvider(storage, key)` – liest aus
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Import aus dem **Subpath `/middleware`** –
> `@omnitron-dev/netron-browser/middleware`. Diese beiden Hilfsfunktionen
> werden nicht aus dem Paket-Root re-exportiert.

Eine Middleware für die **Error**-Phase, die Auth-Fehler behandelt: Bei 401
prüft sie sowohl vor als auch nach `refreshToken()`, ob `auth:revision`
weiterhin mit `authClient.getSessionRevision()` übereinstimmt (sodass ein
veralteter 401 aus einer früheren Sitzung niemals eine neuere Sitzung löscht
oder darin erneut versucht wird), und signalisiert eine Wiederholung. Der
HTTP-Transport sendet genau einmal erneut, wenn der Fehler ein expliziter
Titan-401-Envelope vor dem RPC war oder der Aufruf `idempotent: true` trägt
(leere HTTP-401-Antworten und RPC-Fehler erfordern `idempotent: true`, und
`POST_RESPONSE`-Fehler wiederholen niemals einen bereits ausgeführten Aufruf).
403 ruft `onAccessDenied` auf und 429 ruft `onRateLimited` auf (liest
`error.details?.retryAfter` in Sekunden oder
`ctx.response?.headers?.['retry-after']`, Standardwert `60` s; reagiert nicht
auf `503` und liest nicht `error.retryAfterMs`). Registrieren Sie sie in der
`ERROR`-Phase.

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
| `authClient` | — | **Erforderlich.** `AuthenticationClient`, der für das Refresh verwendet wird |
| `onSessionExpired` | — | Wird bei 401 aufgerufen, wenn das Refresh fehlschlägt |
| `onAccessDenied` | — | Wird bei 403 mit `{ service, method, userId?, requiredPermissions?, details? }` aufgerufen |
| `onRateLimited` | — | Wird bei 429 mit `retryAfter` in Sekunden aufgerufen |
| `maxRetries` | `1` | Maximale Anzahl an Refresh-und-Retry-Versuchen |
| `retryStatusCodes` | `[401]` | Statuscodes, die Refresh+Retry auslösen |
| `emitEvents` | `true` | Events auf dem Auth-Client emittieren |

Es gibt außerdem eine Kurzschreibweise:

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

Der Subpath `/middleware` exportiert außerdem die
Klassifizierungs-Hilfsfunktionen `errorStatus(error)` (die
`TitanError.responseStatus` vor dem gemappten `httpStatus` prüft),
`isAuthError(error)` und `isRateLimitError(error)` (`errorStatus` und
`isAuthError` werden ebenfalls aus `@omnitron-dev/prism/netron` re-exportiert)
sowie die Event-Namenskonstanten `AuthErrorEvents`, die bei `emitEvents: true`
emittiert werden.

### `createLoggingMiddleware` {#createloggingmiddleware}

Protokolliert Anfrage-Metadaten und Antworten über einen Wrapper um `next()`
(`try { await next(); } catch ...`). Da `PRE_REQUEST`, Transport-Versand,
`POST_RESPONSE` und `ERROR` als getrennte Pipeline-Durchläufe ausgeführt
werden, protokolliert eine Registrierung in `PRE_REQUEST` vor der Übertragung
(und misst nicht die Transportlatenz) und fängt nur Fehler ab, die von
nachgelagerten Middleware-Funktionen innerhalb desselben Durchlaufs geworfen
werden – `ctx.error` wird dabei niemals gelesen. Um Transport- oder RPC-Fehler
in `MiddlewareStage.ERROR` zu protokollieren, registrieren Sie eine
benutzerdefinierte Fehler-Middleware, die `ctx.error` direkt ausliest.

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
| `logger` | `new ConsoleLogger()` | Beliebiger `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | `ctx.args` einbeziehen – in der Produktion vermeiden |
| `logResponsePayload` | `false` | `ctx.response.data` einbeziehen |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: das Interface `Logger`, die Klasse `ConsoleLogger` und
der Typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Misst die Ausführung der Middleware-Phase über die `performance`-API, zeichnet
die Werte in einem Collector auf und kann langsame Laufzeiten markieren. Da
die Transportausführung zwischen den Durchläufen `PRE_REQUEST` und
`POST_RESPONSE` stattfindet und nicht innerhalb von `next()` in
`PRE_REQUEST`, verwenden Sie `ctx.timing.start` in einem
`POST_RESPONSE`-Handler, um die End-to-End-Transportlatenz zu messen.

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` wird mitgeliefert |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` pro Aufruf |
| `slowThreshold` | — | Schwellenwert in ms für den Slow-Call-Callback |
| `onSlowRequest` | console.warn | Wird aufgerufen, wenn `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: die Typen `MetricsCollector` / `PerformanceMetrics` und
`InMemoryMetricsCollector` (Paket-Root). Zur Beobachtung der erzeugten
`performance.measure`-Einträge gibt es außerdem
`createPerformanceObserver(cb)`, das ausschließlich über den Subpath
`/middleware` (`@omnitron-dev/netron-browser/middleware`) exportiert wird, nicht
über den Paket-Root.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Eine Hilfsfunktion im Wrapper-Stil, die innerhalb von `try { return await next(); } catch (error)` geworfene Fehler in eine einheitliche `NormalizedError`-Struktur normalisiert und (optional) Fehlercodes auf benutzerfreundliche Meldungen abbildet.

:::warning{title="Nur für Pipelines im Wrapper-Stil"}
`createErrorTransformMiddleware` fängt Fehler ab, die von `next()` geworfen werden, und liest **nicht** `ctx.error`. Da `HttpClient` und `WebSocketClient` `MiddlewareStage.ERROR` als separaten Durchlauf mit bereits befülltem `ctx.error` ausführen (und von `ERROR`-Handlern geworfene Fehler verwerfen sowie den ursprünglichen Transportfehler erneut werfen), ist die Registrierung von `createErrorTransformMiddleware` auf `HttpClient` oder `WebSocketClient` wirkungslos (No-Op). Schreiben Sie auf diesen Clients stattdessen einen `MiddlewareStage.ERROR`-Handler, der `ctx.error` direkt liest (z. B. zur Meldung an Sentry) und `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })` aufruft.
:::

```typescript
import {
  defaultErrorTransformer,
  CommonErrorMessages,
  MiddlewareStage,
  type MiddlewareFunction,
} from '@omnitron-dev/netron-browser';

const reportNormalizedError: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    const normalized = defaultErrorTransformer(ctx.error, {
      service: ctx.service,
      method: ctx.method,
      transport: ctx.transport,
    });
    Sentry.captureException(normalized);
  }
  await next();
};

client.use(reportNormalizedError, { name: 'error-report', priority: 100 }, MiddlewareStage.ERROR);
```

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Wird mit dem normalisierten Fehler aufgerufen |
| `includeStack` | `true` | `error.stack` einbeziehen |
| `includeContext` | `true` | `service` / `method` einbeziehen |
| `errorMessages` | `{}` | Zuordnung von Fehlercode → Meldung |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: `defaultErrorTransformer`, `CommonErrorMessages` sowie
die Type-Guards `isRetryableError`, `isClientError` und `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Pre-Request-Middleware für die Authentifizierung im Cookie-Modus (T#176). Liest
das CSRF-Cookie und sendet es im Header `X-CSRF-Token` zurück (Double-Submit).
Ist außerhalb des Browsers oder bevor das Cookie gesetzt ist ein No-Op.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
| `cookieName` | `'omni_csrf'` | Zu lesendes CSRF-Cookie |
| `headerName` | `'X-CSRF-Token'` | Header, in dem es mitgesendet wird |
| `skipMethods` | `[]` | `service.method`-Paare, die der Server ausgenommen hat |

Registrieren Sie diese Middleware zusammen mit `createAuthMiddleware`, wenn Sie
den Cookie-Token-Transport verwenden; im Bearer-Modus wird sie nicht benötigt.

## Benutzerdefinierte Middleware {#custom-middleware}

Jede `(ctx, next)`-Funktion funktioniert. Lesen/schreiben Sie
`ctx.request.headers` vor `next()`; prüfen Sie `ctx.response` / `ctx.error`
danach.

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### Nützliche Muster {#useful-patterns}

**Transport bei einem Cache-Treffer überspringen** (setzen Sie `skipRemaining`
und befüllen Sie `ctx.response`):

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Fehler-Tagging für Sentry** (in der `ERROR`-Phase registrieren und
`ctx.error` direkt prüfen – Transportfehler werden über `ctx.error`
bereitgestellt, nicht von `next()` geworfen):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Auf bestimmte Services/Methoden beschränken** über die Konfiguration
(`methods` prüft den reinen Methodennamen `ctx.method`, nicht `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Reihenfolgeregeln {#ordering-rules}

Innerhalb einer Phase wird eine niedrigere `priority` zuerst ausgeführt (Standardwert `100`).
Middleware auf Service- und Methodenebene wird mit globaler
Middleware zusammengeführt, und die gesamte Menge wird nach Priorität neu sortiert. Eine typische
Reihenfolge:

| Phase | Priorität | Middleware | Warum |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Token vor dem Transport anhängen |
| pre-request | 20 | CSRF | CSRF-Header anhängen (Cookie-Modus) |
| pre-request | 30 | Timing (Start) | Den Aufruf zeitlich einklammern |
| pre-request | 50 | Mandant / Kontext | Weitere Request-Attribute |
| post-response | 30 | Logging | Abschließendes Protokoll |
| post-response | 50 | Timing (Erfassung) | Latenz erfassen |
| error | 10 | Auth-Fehlerbehandlung | Aktualisierung + Wiederholung bei 401 |
| error | 100 | Fehlertransformation | Ausgelösten Fehler normalisieren |
| error | 200 | Sentry | Melden, dann erneut auslösen |

## Keine Middleware {#not-middleware}

Einige Funktionen, die wie Middleware *aussehen*, werden an anderer Stelle
in diesem Paket konfiguriert – suchen Sie dafür nicht nach
Middleware-Fabriken.

### Retry – eine `HttpClient`-Option {#retry--an-httpclient-option}

Die Wiederholung von Anfragen (Retry) ist **keine** Middleware. Sie ist eine integrierte
Option von `HttpClient`: Setzen Sie `retry: true` sowie `maxRetries` und kennzeichnen Sie jeden
wiederholbaren Aufruf mit `{ idempotent: true }` (`HttpClient` wiederholt niemals einen
nicht-idempotenten Aufruf automatisch). `HttpClient` wiederholt **ausschließlich `fetch()`-Fehler auf
Netzwerkebene** mit exponentiellem Backoff (`Math.min(2 ** attempt * 1000, 30_000)` ms);
HTTP-Antworten mit `429`/`503` werden nicht wiederholt und `retryAfterMs` wird nicht ausgewertet. Für
statusabhängige `429`/`503`-Wiederholungen und `Retry-After`-Untergrenzen (`retryAfterMs`) verwenden Sie
das unten beschriebene Fluent-HTTP-Interface (`RetryManager` / `.retry({ ... })`).

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Alle Client-Optionen finden Sie unter [Browser-Client](./browser.md).

### Circuit-Breaking & Caching – das Fluent-HTTP-Interface {#circuit-breaking--caching--the-fluent-http-interface}

Circuit-Breaking und Response-Caching befinden sich im **erweiterten
Fluent-HTTP-Interface** (`HttpRemotePeer` / `FluentInterface`,
dieselbe Schnittstelle wie `@omnitron-dev/netron-http-core`), nicht in der
Middleware-Pipeline:

- **Caching** – `HttpCacheManager`, `CacheOptions` (sowie der
  aufrufbezogene Fluent-Builder `.cache({ ... })`).
- **Circuit-Breaking** – `CircuitBreakerOptions`.
- **Fluent-Retry** – `RetryOptions` mit einem Feld `attempts`
  (z. B. `.retry({ attempts: 3 })`). Beachten Sie, dass dieses Feld `attempts`
  die *Fluent*-Retry-Option ist – es steht in keinem Zusammenhang mit den oben genannten
  `HttpClient`-Optionen `retry`/`maxRetries`, und es gibt
  keine Retry-Middleware.

Diese werden für die erweiterte Nutzung aus dem Paket-Root exportiert
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Sie sind
beim Fluent-Interface dokumentiert, nicht hier.

## Best Practices {#best-practices}

- **Verwenden Sie immer `await next()`.** Fire-and-Forget unterbricht die Reihenfolge und
  verliert die Antwort bzw. den Fehler.
- **Initialisieren Sie `ctx.request.headers` vor dem Schreiben.** Beides kann
  `undefined` sein (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Beobachten Sie `ctx.error` in `MiddlewareStage.ERROR`, ohne einen Ersatz zu erwarten.**
  `HttpClient` und `WebSocketClient` verwerfen Fehler, die von `ERROR`-Middleware ausgelöst werden,
  und lösen nach Abschluss der Phase erneut den ursprünglichen Transportfehler aus.
- **Benennen Sie Ihre Middleware.** `config.name` erscheint in den
  Middleware-spezifischen Metriken der Pipeline (`getMetrics()`).
- **Protokollieren Sie keine Payloads in der Produktion.** Lassen Sie `logRequestPayload`
  deaktiviert oder verwenden Sie `skipServices` / `skipMethods` für sensible Aufrufe.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md) – `HttpClient`-Optionen einschließlich `retry` / `maxRetries`
- [Authentifizierung](./auth.md) – `AuthenticationClient`, Token-Transporte, Cookie-Modus
- [Fehlerbehandlung](./errors.md) – Fehlertypen und Fehlercodes
- [Transporte](./transports.md) – was Middleware umschließt
