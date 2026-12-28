---
sidebar_position: 5
id: "de/frontend/netron/middleware"
slug: "/de/docs/frontend/netron/middleware"
title: "Middleware-Pipeline"
description: "Dreistufige Middleware-Pipeline, integrierte Middleware und benutzerdefinierte Middleware."
locale: "de"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "d075576522ac8521"
---

# Middleware {#middleware}

Die Middleware-Pipeline umschließt jeden RPC-Aufruf – für Authentifizierung, Logging, Timing, Fehlertransformation, CSRF und benutzerdefinierte Hooks. Sie umfasst drei Phasen (*Stages*), die jeweils intern nach Priorität geordnet sind.

Middleware in `@omnitron-dev/netron-browser` besteht aus **Factory-Funktionen, die eine `MiddlewareFunction` zurückgeben** – es gibt keine Middleware-Klassen. Sie registrieren sie direkt an einem `HttpClient` oder `WebSocketClient` (nicht an `NetronClient` – siehe [Middleware registrieren](#registering-middleware)).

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

| Phase | Konstante | Ausführungszeitpunkt | Typische Anwendungsfälle |
| ----- | --------- | -------------------- | ------------------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Vor dem Transport-Aufruf | Auth-Header anhängen, CSRF-Token anhängen, Timing starten |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Nach erfolgreichem Transport-Aufruf | Antwort protokollieren/messen, Response-Header lesen |
| `error` | `MiddlewareStage.ERROR` | Nachdem der Transport einen Fehler geworfen hat | Token-Refresh und Wiederholungsversuch (Auth), Fehler transformieren |

Innerhalb einer Phase wird eine niedrigere `priority` zuerst ausgeführt (Standardwert `100`). `HttpClient` und `WebSocketClient` führen `PRE_REQUEST`, den Transport-Aufruf, `POST_RESPONSE` und `ERROR` als **getrennte** Pipeline-Durchläufe aus – eine `PRE_REQUEST`-Middleware umschließt den Netzwerk-Request also nicht mit `try { await next(); } catch`, und in der `ERROR`-Phase ist `ctx.error` bereits befüllt, während `next()` keinen Fehler wirft (Ausnahmen, die innerhalb einer `ERROR`-Middleware geworfen werden, fängt `HttpClient` ab, um den ursprünglichen Transport-Fehler zu erhalten). Beim HTTP-Transport löst eine Middleware in der `ERROR`-Phase, die eine Auth-Wiederholung signalisiert, genau **einen** erneuten Versand des Requests aus, sofern sich die `auth:revision`-Session nicht geändert hat (siehe [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Retry, Caching und Circuit-Breaking sind in diesem Paket **keine**
> Middleware – siehe [Keine Middleware](#not-middleware).

## Aufbau einer Middleware {#middleware-shape}

Eine Middleware ist eine einfache Funktion: `(ctx, next) => …`. Rufen Sie `await next()` auf, um den Rest der Kette auszuführen.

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

Die pro Middleware an `client.use(mw, config?, stage?)` übergebene Konfiguration hat den Typ `Partial<MiddlewareConfig>` (jedes Feld einschließlich `name` ist optional):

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

`client.use(middleware, config?, stage?)` registriert eine Middleware und gibt `this` zurück (verkettbar). Verfügbar auf `HttpClient` und `WebSocketClient`. `stage` ist standardmäßig `MiddlewareStage.PRE_REQUEST`.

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

Alternativ können Sie eine Pipeline vorab erstellen und übergeben. Die Option `middleware` erwartet einen **einzelnen** `IMiddlewareManager` (eine `MiddlewarePipeline`-Instanz) – **kein Array**:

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

**`createClient()` / `NetronClient` hat keine Middleware-Option.** Die High-Level-API von `createClient()` / `NetronClient` stellt **keine** Middleware-Option bereit. Um Middleware zu registrieren, instanziieren Sie direkt einen `HttpClient` oder `WebSocketClient` und verwenden `.use(...)` (oder die oben gezeigte `middleware`-Pipeline-Option).

## Integrierte Middleware {#built-in-middleware}

Die meisten Factory-Funktionen lassen sich direkt aus dem Paket-Root (`@omnitron-dev/netron-browser`) importieren. Die beiden Auth-**Error**-Hilfsfunktionen befinden sich ausschließlich im Subpath `/middleware` – sie sind jeweils im Text gekennzeichnet.

### `createAuthMiddleware` {#createauthmiddleware}

Hängt das Auth-Token in der **Pre-Request**-Phase an ausgehende Requests an. `tokenProvider` ist erforderlich; alles andere ist optional. Für den Cookie-Modus (T#176) kann eine `transport`-Strategie (bearer / cookie / hybrid) übergeben werden; wird sie weggelassen, wird aus den Legacy-Optionen `headerName` / `tokenPrefix` ein Bearer-Transport synthetisiert.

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
| ------ | ------------ | -------- |
| `tokenProvider` | — | **Erforderlich.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | Bearer (synthetisiert) | `IClientTokenTransport`-Strategie; Cookie/Hybrid setzen `credentials: 'include'` |
| `headerName` | `'Authorization'` | Legacy, nur für Bearer; wird ignoriert, wenn `transport` angegeben ist |
| `tokenPrefix` | `'Bearer '` | Legacy, nur für Bearer; wird ignoriert, wenn `transport` angegeben ist |
| `skipServices` | `[]` | Zu überspringende Service-Namen |
| `skipMethods` | `[]` | Zu überspringende `service.method`-Paare |

Hilfsfunktionen für Token-Provider:

- `SimpleTokenProvider(token | () => string | null)` – verpackt einen statischen String oder eine Getter-Funktion.
- `StorageTokenProvider(storage, key)` – liest aus `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importieren Sie diese aus dem **Subpath `/middleware`** –
> `@omnitron-dev/netron-browser/middleware`. Diese beiden Hilfsfunktionen werden
> nicht aus dem Paket-Root re-exportiert.

Eine Middleware für die **Error**-Phase, die Authentifizierungsfehler behandelt: Bei 401 prüft sie sowohl vor als auch nach `refreshToken()`, ob `auth:revision` noch mit `authClient.getSessionRevision()` übereinstimmt (sodass ein veraltetes 401 aus einer früheren Session niemals eine neuere Session löscht oder darin wiederholt wird), und signalisiert einen Wiederholungsversuch (der HTTP-Transport sendet den Request einmalig erneut); 403 und 429 werden über Callbacks weitergereicht (bei 429/503 unter Verwendung des geparsten Zeitfensters `retryAfterMs` / `Retry-After`). Registrieren Sie sie in der Phase `ERROR`.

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
| ------ | ------------ | -------- |
| `authClient` | — | **Erforderlich.** `AuthenticationClient`, der für das Refresh verwendet wird |
| `onSessionExpired` | — | Wird bei 401 aufgerufen, wenn das Refresh fehlschlägt |
| `onAccessDenied` | — | Wird bei 403 mit `{ service, method, userId?, requiredPermissions?, details? }` aufgerufen |
| `onRateLimited` | — | Wird bei 429 mit `retryAfter` in Sekunden aufgerufen |
| `maxRetries` | `1` | Maximale Anzahl an Refresh-und-Retry-Versuchen |
| `retryStatusCodes` | `[401]` | Statuscodes, die ein Refresh + Retry auslösen |
| `emitEvents` | `true` | Events auf dem Auth-Client auslösen |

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

Der Subpath `/middleware` exportiert außerdem die Klassifizierungs-Hilfsfunktionen `errorStatus(error)`, `isAuthError(error)` und `isRateLimitError(error)` (`errorStatus` und `isAuthError` werden ebenfalls aus `@omnitron-dev/prism/netron` re-exportiert) sowie die Event-Namen-Konstanten `AuthErrorEvents`, die bei `emitEvents: true` ausgelöst werden.

### `createLoggingMiddleware` {#createloggingmiddleware}

Protokolliert Request-Metadaten, Antworten oder Fehler je nach der Phase, in der die Middleware registriert ist. Da `PRE_REQUEST`, der Transport-Versand, `POST_RESPONSE` und `ERROR` als getrennte Pipeline-Durchläufe ausgeführt werden, protokolliert eine Registrierung in `PRE_REQUEST` vor der Übertragung (und umfasst nicht die Transport-Latenz); registrieren Sie bei Bedarf separate Handler oder übergeben Sie sie an `POST_RESPONSE` / `ERROR`.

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
| ------ | ------------ | -------- |
| `logger` | `new ConsoleLogger()` | Beliebiger `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | `ctx.args` einschließen – in der Produktion vermeiden |
| `logResponsePayload` | `false` | `ctx.response.data` einschließen |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: das Interface `Logger`, die Klasse `ConsoleLogger` und der Typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Misst die Ausführung der Middleware-Phase über die `performance`-API, erfasst Messwerte in einem Collector und kann langsame Laufzeiten markieren. Da die Transport-Ausführung zwischen den Durchläufen `PRE_REQUEST` und `POST_RESPONSE` statt innerhalb von `next()` in `PRE_REQUEST` stattfindet, verwenden Sie `ctx.timing.start` in einem `POST_RESPONSE`-Handler, wenn Sie die Ende-zu-Ende-Transport-Latenz messen möchten.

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
| ------ | ------------ | -------- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` wird mitgeliefert |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` pro Aufruf |
| `slowThreshold` | — | Schwellenwert in ms für den Callback bei langsamen Aufrufen |
| `onSlowRequest` | console.warn | Wird aufgerufen, wenn `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: die Typen `MetricsCollector` / `PerformanceMetrics` und `InMemoryMetricsCollector` (Paket-Root). Zum Beobachten der erzeugten `performance.measure`-Einträge gibt es zudem `createPerformanceObserver(cb)`, das ausschließlich über den Subpath `/middleware` (`@omnitron-dev/netron-browser/middleware`) und nicht über den Paket-Root exportiert wird.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Eine Hilfsfunktion für die **Error**-Phase, die Fehler in eine einheitliche `NormalizedError`-Struktur überführt und Codes (optional) auf benutzerfreundliche Meldungen abbildet. Registrieren Sie sie in `MiddlewareStage.ERROR` (beachten Sie, dass `HttpClient` und `WebSocketClient` `ERROR` als separaten Durchlauf mit bereits gesetztem `ctx.error` ausführen, anstatt aus `next()` heraus einen Fehler zu werfen – prüfen Sie daher `ctx.error` direkt, wenn Sie eigene Middleware für die Error-Phase schreiben):

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| Option | Standardwert | Hinweise |
| ------ | ------------ | -------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Wird mit dem normalisierten Fehler aufgerufen |
| `includeStack` | `true` | `error.stack` einschließen |
| `includeContext` | `true` | `service` / `method` einschließen |
| `errorMessages` | `{}` | Zuordnung von Fehlercode → Meldung |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: `defaultErrorTransformer`, `CommonErrorMessages` sowie die Type-Guards `isRetryableError`, `isClientError` und `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Pre-Request-Middleware für die Cookie-basierte Authentifizierung (T#176). Liest das CSRF-Cookie aus und sendet es im Header `X-CSRF-Token` zurück (Double-Submit). Außerhalb des Browsers oder bevor das Cookie gesetzt ist, hat sie keine Auswirkung (No-Op).

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Option | Standardwert | Hinweise |
| ------ | ------------ | -------- |
| `cookieName` | `'omni_csrf'` | Auszulesendes CSRF-Cookie |
| `headerName` | `'X-CSRF-Token'` | Header für die Rücksendung |
| `skipMethods` | `[]` | Vom Server ausgenommene `service.method`-Paare |

Registrieren Sie diese zusammen mit `createAuthMiddleware`, wenn Sie den Cookie-Token-Transport verwenden; im Bearer-Modus wird sie nicht benötigt.

## Benutzerdefinierte Middleware {#custom-middleware}

Jede `(ctx, next)`-Funktion funktioniert. Lesen oder schreiben Sie `ctx.request.headers` vor `next()` und prüfen Sie `ctx.response` / `ctx.error` danach.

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

**Transport bei einem Cache-Treffer überspringen** (setzen Sie `skipRemaining` und befüllen Sie `ctx.response`):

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

**Fehler-Tagging für Sentry** (in der `ERROR`-Phase registrieren und `ctx.error` direkt prüfen – Transport-Fehler werden über `ctx.error` übergeben und nicht von `next()` geworfen):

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

**Auf bestimmte Services/Methoden einschränken** per Konfiguration (`methods` vergleicht den reinen Methodennamen `ctx.method`, nicht `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Reihenfolgeregeln {#ordering-rules}

Innerhalb einer Phase wird eine niedrigere `priority` zuerst ausgeführt (Standardwert `100`). Service- und methodenspezifische Middleware wird mit globaler Middleware zusammengeführt und die gesamte Menge neu nach Priorität sortiert. Eine typische Reihenfolge:

| Phase | Priorität | Middleware | Zweck |
| ----- | --------- | ---------- | ----- |
| pre-request | 10 | Auth | Token vor dem Transport anhängen |
| pre-request | 20 | CSRF | CSRF-Header anhängen (Cookie-Modus) |
| pre-request | 30 | Timing (Start) | Aufruf zeitlich umschließen |
| pre-request | 50 | Tenant / Kontext | Weitere Request-Attribute |
| post-response | 30 | Logging | Abschließendes Protokoll |
| post-response | 50 | Timing (Erfassung) | Latenz erfassen |
| error | 10 | Auth-Fehlerhandler | Refresh + Retry bei 401 |
| error | 100 | Fehlertransformation | Geworfenen Fehler normalisieren |
| error | 200 | Sentry | Melden, dann erneut werfen |

## Keine Middleware {#not-middleware}

Einige Funktionen, die wie Middleware *aussehen*, werden an anderer Stelle in diesem Paket konfiguriert – suchen Sie dafür nicht nach Middleware-Factories.

### Retry – eine `HttpClient`-Option {#retry--an-httpclient-option}

Request-Retries sind **keine** Middleware. Sie sind eine integrierte `HttpClient`-Option: Setzen Sie `retry: true` und `maxRetries` und kennzeichnen Sie jeden wiederholbaren Aufruf mit `{ idempotent: true }` (`HttpClient` wiederholt einen nicht-idempotenten Aufruf niemals automatisch). Der Backoff ist exponentiell (`2^n × 1000ms`), berücksichtigt HTTP `429` / `503` `Retry-After` (`retryAfterMs`) und gilt **nur für den HTTP-Transport**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Siehe [Browser-Client](./browser.md) für die vollständigen Client-Optionen.

### Circuit-Breaking & Caching – die Fluent-HTTP-Schnittstelle {#circuit-breaking--caching--the-fluent-http-interface}

Circuit-Breaking und Response-Caching befinden sich in der **erweiterten Fluent-HTTP-Schnittstelle** (`HttpRemotePeer` / `FluentInterface`, dieselbe Oberfläche wie `@omnitron-dev/netron-http-core`), nicht in der Middleware-Pipeline:

- **Caching** – `HttpCacheManager`, `CacheOptions` (sowie der aufrufbezogene `.cache({ ... })`-Fluent-Builder).
- **Circuit-Breaking** – `CircuitBreakerOptions`.
- **Fluent-Retry** – `RetryOptions` mit einem `attempts`-Feld (z. B. `.retry({ attempts: 3 })`). Beachten Sie, dass dieses `attempts`-Feld die *Fluent*-Retry-Option ist – es steht in keinem Zusammenhang mit den oben genannten `HttpClient`-Optionen `retry`/`maxRetries`, und es gibt keine Retry-Middleware.

Diese werden für die erweiterte Nutzung aus dem Paket-Root exportiert (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Sie sind bei der Fluent-Schnittstelle dokumentiert, nicht hier.

## Best Practices {#best-practices}

- **Immer `await next()` verwenden.** Fire-and-Forget unterbricht die Reihenfolge und verliert die Antwort bzw. den Fehler.
- **`ctx.request.headers` vor dem Schreiben initialisieren.** Beide können `undefined` sein (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Fehler in Error-Middleware erneut werfen**, sofern Sie ihn nicht tatsächlich beheben – das Verschlucken des Fehlers verbirgt Ausfälle.
- **Benennen Sie Ihre Middleware.** `config.name` erscheint in den Middleware-spezifischen Metriken der Pipeline (`getMetrics()`).
- **Protokollieren Sie keine Payloads in der Produktion.** Lassen Sie `logRequestPayload` deaktiviert oder verwenden Sie `skipServices` / `skipMethods` für sensible Aufrufe.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md) – `HttpClient`-Optionen einschließlich `retry` / `maxRetries`
- [Authentifizierung](./auth.md) – `AuthenticationClient`, Token-Transports, Cookie-Modus
- [Fehlerbehandlung](./errors.md) – Fehlertypen und -codes
- [Transports](./transports.md) – was Middleware umschließt
