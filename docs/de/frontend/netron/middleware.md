---
sidebar_position: 5
id: "de/frontend/netron/middleware"
slug: "/de/docs/frontend/netron/middleware"
title: "Middleware-Pipeline"
description: "Dreistufige Middleware-Pipeline, integrierte Komponenten und benutzerdefinierte Middleware."
locale: "de"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "01f93642297bb9e7"
---

# Middleware {#middleware}

Die Middleware-Pipeline umschließt jeden RPC-Aufruf — Authentifizierung,
Protokollierung, Zeitmessung, Fehlertransformation, CSRF und benutzerdefinierte Hooks.
Sie besteht aus drei Stufen, die jeweils intern priorisiert werden.

Middleware in `@omnitron-dev/netron-browser` besteht aus **Factory-Funktionen,
die eine `MiddlewareFunction` zurückgeben** — es gibt keine
Middleware-Klassen. Sie registrieren sie an einem `HttpClient` oder
`WebSocketClient` (nicht am `NetronClient` — siehe
[Middleware registrieren](#registering-middleware)).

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

| Stufe | Konstante | Ausführungszeitpunkt | Typische Anwendungsfälle |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Vor dem Transport-Aufruf | Auth-Header anhängen, CSRF-Token anhängen, Zeitmessung starten |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Nach erfolgreichem Transport-Aufruf | Antwort protokollieren/messen, Antwort-Header auslesen |
| `error` | `MiddlewareStage.ERROR` | Nachdem der Transport einen Fehler geworfen hat | Token-Refresh und Wiederholungsversuch (Auth), Fehler transformieren |

Innerhalb einer Stufe wird eine niedrigere `priority` zuerst ausgeführt (Standardwert `100`). `HttpClient` und
`WebSocketClient` führen `PRE_REQUEST`, den Transport-Aufruf, `POST_RESPONSE`
und `ERROR` als **getrennte** Pipeline-Durchläufe aus — eine `PRE_REQUEST`-Middleware
umschließt die Netzwerkanfrage nicht mit `try { await next(); } catch`, und in der
`ERROR`-Stufe ist `ctx.error` bereits befüllt, während `next()` keinen Fehler wirft
(innerhalb einer `ERROR`-Middleware geworfene Ausnahmen werden vom `HttpClient` abgefangen,
um den ursprünglichen Transportfehler zu erhalten). Beim HTTP-Transport löst eine
`ERROR`-Middleware, die eine Auth-Wiederholung signalisiert, höchstens **ein** erneutes
Senden der Anfrage aus, wenn sich die `auth:revision`-Sitzung nicht geändert hat **und**
entweder der Server einen expliziten Pre-RPC-Titan-401-Envelope (ohne `id`, `success` oder
`data`) zurückgegeben hat oder der Aufruf mit `idempotent: true` markiert wurde. Ein leerer
HTTP-401 oder ein RPC-Fehler erfordert `idempotent: true`, und ein in der `POST_RESPONSE`-Middleware
geworfener Fehler wiederholt niemals einen erfolgreichen RPC (siehe
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Retry, Caching und Circuit-Breaking sind in diesem Paket **keine**
> Middleware — siehe [Keine Middleware](#not-middleware).

## Aufbau einer Middleware {#middleware-shape}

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

Die pro Middleware an `client.use(mw, config?, stage?)` übergebene Konfiguration
hat den Typ `Partial<MiddlewareConfig>` (jedes Feld einschließlich `name` ist optional):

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

`client.use(middleware, config?, stage?)` registriert eine Middleware
und gibt `this` zurück (verkettbar). Verfügbar auf `HttpClient` und
`WebSocketClient`. `stage` verwendet standardmäßig
`MiddlewareStage.PRE_REQUEST`.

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

Alternativ können Sie eine Pipeline vorab erstellen und übergeben. Die Option `middleware`
erwartet einen **einzelnen** `IMiddlewareManager` (eine `MiddlewarePipeline`-Instanz) — **kein Array**:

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
High-Level-API `createClient()` / `NetronClient` bietet **keine**
Middleware-Option. Um Middleware zu registrieren, instanziieren Sie direkt einen
`HttpClient` oder `WebSocketClient` und verwenden `.use(...)` (oder
die obige Pipeline-Option `middleware`).

## Integrierte Middleware {#built-in-middleware}

Die meisten Factories können direkt über das Paket-Root
(`@omnitron-dev/netron-browser`) importiert werden. Die beiden Auth-**Error**-Hilfsfunktionen
befinden sich ausschließlich unter dem Subpfad `/middleware` — sie sind jeweils direkt im Text gekennzeichnet.

### `createAuthMiddleware` {#createauthmiddleware}

Hängt in der **pre-request**-Stufe das Auth-Token an ausgehende Anfragen an.
`tokenProvider` ist erforderlich; alle anderen Optionen sind optional.
Für den Cookie-Modus (T#176) kann eine `transport`-Strategie (Bearer / Cookie / Hybrid)
angegeben werden; wird sie weggelassen, wird ein Bearer-Transport
aus den Legacy-Optionen `headerName` / `tokenPrefix` synthetisiert.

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

| Option | Standardwert | Hinweise |
| ------ | ------- | ----- |
| `tokenProvider` | — | **Erforderlich.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | Bearer (synthetisiert) | `IClientTokenTransport`-Strategie; Cookie/Hybrid setzen `credentials: 'include'` |
| `headerName` | `'Authorization'` | Legacy nur für Bearer; wird ignoriert, wenn `transport` angegeben ist |
| `tokenPrefix` | `'Bearer '` | Legacy nur für Bearer; wird ignoriert, wenn `transport` angegeben ist |
| `skipServices` | `[]` | Zu überspringende Service-Namen |
| `skipMethods` | `[]` | Zu überspringende `service.method`-Paare |

Token-Provider-Hilfsfunktionen:

- `SimpleTokenProvider(token | () => string | null)` — verpackt einen
  statischen String oder einen Getter.
- `StorageTokenProvider(storage, key)` — liest aus
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importieren Sie diese über den **Subpfad `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Diese beiden Hilfsfunktionen werden
> nicht über das Paket-Root re-exportiert.

Eine Middleware für die **error**-Stufe, die Authentifizierungsfehler behandelt: Bei 401
prüft sie sowohl vor als auch nach `refreshToken()`, dass `auth:revision` noch mit
`authClient.getSessionRevision()` übereinstimmt (sodass ein veralteter 401 aus einer
früheren Sitzung niemals eine neuere Sitzung löscht oder in ihr wiederholt wird), und
signalisiert einen Wiederholungsversuch. Der HTTP-Transport sendet genau einmal erneut,
wenn der Fehler ein expliziter Pre-RPC-Titan-401-Envelope war oder der Aufruf `idempotent: true`
trägt (leere HTTP-401-Antworten und RPC-Fehler erfordern `idempotent: true`, und
`POST_RESPONSE`-Fehler wiederholen niemals einen bereits ausgeführten Aufruf). 403 ruft
`onAccessDenied` auf und 429 ruft `onRateLimited` auf (dabei wird `error.details?.retryAfter`
in Sekunden oder `ctx.response?.headers?.['retry-after']` ausgelesen, mit einem Standardwert von
`60` s; bei `503` wird es nicht ausgelöst und `error.retryAfterMs` wird nicht gelesen). Registrieren Sie sie in der `ERROR`-Stufe.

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

| Option | Standardwert | Hinweise |
| ------ | ------- | ----- |
| `authClient` | — | **Erforderlich.** `AuthenticationClient`, der für den Refresh verwendet wird |
| `onSessionExpired` | — | Wird bei 401 aufgerufen, wenn der Refresh fehlschlägt |
| `onAccessDenied` | — | Wird bei 403 mit `{ service, method, userId?, requiredPermissions?, details? }` aufgerufen |
| `onRateLimited` | — | Wird bei 429 mit `retryAfter` in Sekunden aufgerufen |
| `maxRetries` | `1` | Maximale Anzahl an Refresh-und-Retry-Versuchen |
| `retryStatusCodes` | `[401]` | Statuscodes, die einen Refresh+Retry auslösen |
| `emitEvents` | `true` | Löst Events auf dem Auth-Client aus |

Es gibt außerdem eine Kurzform:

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

Der Subpfad `/middleware` exportiert außerdem die Klassifizierungs-Hilfsfunktionen
`errorStatus(error)` (die `TitanError.responseStatus` vor dem abgebildeten
`httpStatus` prüft), `isAuthError(error)` und `isRateLimitError(error)`
(`errorStatus` und `isAuthError` werden ebenfalls von
`@omnitron-dev/prism/netron` re-exportiert) sowie die Event-Namen-Konstanten `AuthErrorEvents`,
die bei `emitEvents: true` ausgelöst werden.

### `createLoggingMiddleware` {#createloggingmiddleware}

Protokolliert Anfrage-Metadaten, Antworten oder Fehler, je nachdem, in welcher Stufe sie
registriert ist. Da `PRE_REQUEST`, der Transport-Versand, `POST_RESPONSE` und
`ERROR` als getrennte Pipeline-Durchläufe ausgeführt werden, protokolliert eine Registrierung
in `PRE_REQUEST` vor der Übertragung (und umfasst nicht die Transportlatenz); registrieren Sie
bei Bedarf separate Handler oder übergeben Sie sie an `POST_RESPONSE` / `ERROR`.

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

| Option | Standardwert | Hinweise |
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | Beliebiger `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | `ctx.args` einschließen — in Produktion vermeiden |
| `logResponsePayload` | `false` | `ctx.response.data` einschließen |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: das `Logger`-Interface, die Klasse `ConsoleLogger` und
der Typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Misst die Ausführung der Middleware-Stufe über die `performance`-API, zeichnet die Werte in einem
Collector auf und kann langsame Laufzeiten markieren. Da die Transportausführung zwischen
den Durchläufen `PRE_REQUEST` und `POST_RESPONSE` statt innerhalb des `next()` von `PRE_REQUEST`
stattfindet, verwenden Sie `ctx.timing.start` in einem `POST_RESPONSE`-Handler, um die
Ende-zu-Ende-Transportlatenz zu messen.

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

| Option | Standardwert | Hinweise |
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` wird mitgeliefert |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` pro Aufruf |
| `slowThreshold` | — | Schwellenwert in ms für den Slow-Call-Callback |
| `onSlowRequest` | console.warn | Wird aufgerufen, wenn `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: die Typen `MetricsCollector` / `PerformanceMetrics` und
`InMemoryMetricsCollector` (Paket-Root). Zur Beobachtung der erzeugten
`performance.measure`-Einträge gibt es außerdem `createPerformanceObserver(cb)`,
das ausschließlich über den Subpfad `/middleware`
(`@omnitron-dev/netron-browser/middleware`) und nicht über das Paket-Root exportiert wird.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Eine Hilfsfunktion im Wrapper-Stil, die innerhalb von `try { return await next(); } catch (error)` geworfene Fehler in eine konsistente `NormalizedError`-Struktur normalisiert und (optional) Fehlercodes auf benutzerfreundliche Meldungen abbildet.

:::warning{title="Nur für Pipelines im Wrapper-Stil"}
`createErrorTransformMiddleware` fängt Fehler ab, die von `next()` geworfen werden, und liest `ctx.error` **nicht** aus. Da `HttpClient` und `WebSocketClient` `MiddlewareStage.ERROR` als separaten Durchlauf mit bereits befülltem `ctx.error` ausführen (und von `ERROR`-Handlern geworfene Fehler verwerfen, um den ursprünglichen Transportfehler erneut zu werfen), ist die Registrierung von `createErrorTransformMiddleware` an `HttpClient` oder `WebSocketClient` wirkungslos (ein No-op). Schreiben Sie bei diesen Clients stattdessen einen `MiddlewareStage.ERROR`-Handler, der `ctx.error` direkt ausliest (z. B. zur Meldung an Sentry) und `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })` aufruft.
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

| Option | Standardwert | Hinweise |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Wird mit dem normalisierten Fehler aufgerufen |
| `includeStack` | `true` | `error.stack` einschließen |
| `includeContext` | `true` | `service` / `method` einschließen |
| `errorMessages` | `{}` | Zuordnung von Fehlercode → Meldung |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: `defaultErrorTransformer`, `CommonErrorMessages`
sowie die Type-Guards `isRetryableError`, `isClientError` und
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Pre-Request-Middleware für die Cookie-basierte Authentifizierung (T#176). Liest das
CSRF-Cookie aus und sendet es im `X-CSRF-Token`-Header zurück
(Double-Submit). Ist außerhalb des Browsers oder bevor das Cookie
gesetzt wurde wirkungslos (No-op).

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Option | Standardwert | Hinweise |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | Auszulesendes CSRF-Cookie |
| `headerName` | `'X-CSRF-Token'` | Header, in dem es zurückgesendet wird |
| `skipMethods` | `[]` | `service.method`-Paare, die der Server ausgenommen hat |

Registrieren Sie diese Middleware zusammen mit `createAuthMiddleware`, wenn Sie den
Cookie-Token-Transport verwenden; im Bearer-Modus wird sie nicht benötigt.

## Benutzerdefinierte Middleware {#custom-middleware}

Jede `(ctx, next)`-Funktion funktioniert. Lesen oder schreiben Sie `ctx.request.headers`
vor `next()`; prüfen Sie `ctx.response` / `ctx.error` danach.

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

**Transport bei einem Cache-Treffer überspringen** (`skipRemaining` setzen und
`ctx.response` befüllen):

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

**Fehler-Tagging für Sentry** (in der `ERROR`-Stufe registrieren und
`ctx.error` direkt prüfen — Transportfehler werden über `ctx.error` bereitgestellt und
nicht von `next()` geworfen):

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

**Auf bestimmte Services/Methoden beschränken** über die Konfiguration (`methods` vergleicht nur den
reinen Methodennamen `ctx.method`, nicht `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Reihenfolgeregeln {#ordering-rules}

Innerhalb einer Stage wird eine niedrigere `priority` zuerst ausgeführt (Standard: `100`).
Service- und methodenbezogene Middleware wird mit globaler
Middleware zusammengeführt und das gesamte Set nach Priorität neu sortiert. Eine typische
Reihenfolge:

| Stage | Priorität | Middleware | Warum |
| ----- | --------- | ---------- | ----- |
| pre-request | 10 | Auth | Token vor dem Transport anhängen |
| pre-request | 20 | CSRF | CSRF-Header anhängen (Cookie-Modus) |
| pre-request | 30 | Timing (Start) | Aufruf zeitlich einrahmen |
| pre-request | 50 | Tenant / Kontext | Weitere Request-Attribute |
| post-response | 30 | Logging | Abschließendes Logging |
| post-response | 50 | Timing (Erfassung) | Latenz erfassen |
| error | 10 | Auth-Fehlerhandler | Refresh + Retry bei 401 |
| error | 100 | Fehlertransformation | Geworfenen Fehler normalisieren |
| error | 200 | Sentry | Melden, dann erneut werfen |

## Keine Middleware {#not-middleware}

Einige Funktionen, die wie Middleware *aussehen*, werden
an anderer Stelle in diesem Paket konfiguriert — suchen Sie nicht
nach Middleware-Factories für sie.

### Retry — eine `HttpClient`-Option {#retry--an-httpclient-option}

Request-Retry ist **keine** Middleware. Es handelt sich um eine integrierte
`HttpClient`-Option: Setzen Sie `retry: true` sowie `maxRetries` und markieren Sie jeden
wiederholbaren Aufruf mit `{ idempotent: true }` (`HttpClient` wiederholt einen
nicht-idempotenten Aufruf niemals automatisch). `HttpClient` wiederholt **ausschließlich
`fetch()`-Fehler auf Netzwerkebene** mit exponentiellem Backoff (`Math.min(2 ** attempt * 1000, 30_000)` ms);
HTTP-`429`/`503`-Antworten werden nicht wiederholt und `retryAfterMs` wird nicht ausgewertet. Für
statusbewusstes `429`/`503`-Retry und `Retry-After`-Untergrenzen (`retryAfterMs`) verwenden Sie
das Fluent-HTTP-Interface (`RetryManager` / `.retry({ ... })`) weiter unten.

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

### Circuit-Breaking & Caching — das Fluent-HTTP-Interface {#circuit-breaking--caching--the-fluent-http-interface}

Circuit-Breaking und Response-Caching befinden sich im **erweiterten
Fluent-HTTP-Interface** (`HttpRemotePeer` / `FluentInterface`,
derselben API-Oberfläche wie `@omnitron-dev/netron-http-core`), nicht in der
Middleware-Pipeline:

- **Caching** — `HttpCacheManager`, `CacheOptions` (sowie der
  Fluent-Builder `.cache({ ... })` pro Aufruf).
- **Circuit-Breaking** — `CircuitBreakerOptions`.
- **Fluent-Retry** — `RetryOptions` mit einem `attempts`-Feld
  (z. B. `.retry({ attempts: 3 })`). Beachten Sie, dass dieses `attempts`-Feld
  die *Fluent*-Retry-Option ist — sie steht in keinem Zusammenhang mit den
  obigen `HttpClient`-Optionen `retry`/`maxRetries`, und es gibt
  keine Retry-Middleware.

Diese werden für fortgeschrittene Anwendungsfälle aus dem Paketstamm exportiert
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Sie sind
beim Fluent-Interface dokumentiert, nicht hier.

## Best Practices {#best-practices}

- **Verwenden Sie immer `await next()`.** Fire-and-Forget zerstört die Reihenfolge und
  führt zum Verlust der Response oder des Fehlers.
- **Initialisieren Sie `ctx.request.headers` vor dem Schreiben.** Beides kann
  `undefined` sein (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Beobachten Sie `ctx.error` in `MiddlewareStage.ERROR`, ohne ein Ersetzen zu erwarten.**
  `HttpClient` und `WebSocketClient` verwerfen Fehler, die von `ERROR`-Middleware geworfen werden,
  und werfen nach Abschluss der Stage den ursprünglichen Transportfehler erneut.
- **Benennen Sie Ihre Middleware.** `config.name` erscheint in den
  Middleware-spezifischen Metriken der Pipeline (`getMetrics()`).
- **Protokollieren Sie in der Produktion keine Payloads.** Lassen Sie `logRequestPayload`
  deaktiviert oder nutzen Sie `skipServices` / `skipMethods` für sensible Aufrufe.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md) — `HttpClient`-Optionen einschließlich `retry` / `maxRetries`
- [Authentifizierung](./auth.md) — `AuthenticationClient`, Token-Transporte, Cookie-Modus
- [Fehlerbehandlung](./errors.md) — Fehlertypen und Fehlercodes
- [Transporte](./transports.md) — was Middleware umschließt
