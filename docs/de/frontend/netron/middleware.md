---
sidebar_position: 5
id: "de/frontend/netron/middleware"
slug: "/de/docs/frontend/netron/middleware"
title: "Middleware-Pipeline"
description: "Dreistufige Middleware-Pipeline, integrierte Hilfsfunktionen und benutzerdefinierte Middleware."
locale: "de"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# Middleware {#middleware}

Die Middleware-Pipeline umschließt jeden RPC-Aufruf – für Authentifizierung, Logging, Timing, Fehlertransformation, CSRF und benutzerdefinierte Hooks. Sie umfasst drei Phasen, innerhalb derer jeweils nach Priorität sortiert wird.

Middleware in `@omnitron-dev/netron-browser` besteht aus **Factory-Funktionen, die eine `MiddlewareFunction` zurückgeben** – es gibt keine Middleware-Klassen. Sie registrieren sie an einem `HttpClient` oder `WebSocketClient` (nicht an `NetronClient` – siehe [Middleware registrieren](#registering-middleware)).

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Vor dem Transportaufruf | Auth-Header anhängen, CSRF-Token anhängen, Timing starten |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Nach erfolgreichem Transportaufruf | Antwort protokollieren/messen, Antwort-Header auslesen |
| `error` | `MiddlewareStage.ERROR` | Nachdem der Transport einen Fehler geworfen hat | Token aktualisieren und erneut versuchen (Auth), Fehler transformieren |

Innerhalb einer Phase wird ein niedrigerer Wert für `priority` zuerst ausgeführt (Standardwert `100`). `HttpClient` und `WebSocketClient` führen `PRE_REQUEST`, den Transportaufruf, `POST_RESPONSE` und `ERROR` als **getrennte** Pipeline-Durchläufe aus – eine `PRE_REQUEST`-Middleware umschließt die Netzwerkanfrage nicht mit `try { await next(); } catch`, und in der `ERROR`-Phase ist `ctx.error` bereits befüllt, während `next()` keinen Fehler wirft (Ausnahmen, die innerhalb von `ERROR`-Middleware geworfen werden, werden von `HttpClient` abgefangen, um den ursprünglichen Transportfehler zu erhalten). Beim HTTP-Transport löst eine `ERROR`-Middleware, die einen Auth-Wiederholungsversuch signalisiert, höchstens **eine** erneute Übermittlung der Anfrage aus, wenn sich die `auth:revision`-Sitzung nicht geändert hat **und** der Server entweder einen expliziten Pre-RPC-Titan-401-Umschlag (ohne `id`, `success` oder `data`) zurückgegeben hat oder der Aufruf mit `idempotent: true` markiert war. Ein leerer HTTP-401-Status oder ein RPC-Fehler erfordert `idempotent: true`, und ein Fehler, der in einer `POST_RESPONSE`-Middleware geworfen wird, wiederholt niemals einen erfolgreichen RPC (siehe [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Wiederholungsversuche, Caching und Circuit-Breaking sind in diesem Paket **keine** Middleware – siehe [Keine Middleware](#not-middleware).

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

Die pro Middleware an `client.use(mw, config?, stage?)` übergebene Konfiguration ist vom Typ `Partial<MiddlewareConfig>` (jedes Feld einschließlich `name` ist optional):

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

Alternativ können Sie eine Pipeline vorab erstellen und übergeben. Die Option `middleware` ist ein **einzelnes** `IMiddlewareManager` (eine `MiddlewarePipeline`-Instanz) – **kein Array**:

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

**`createClient()` / `NetronClient` besitzt keine Middleware-Option.** Die High-Level-API von `createClient()` / `NetronClient` stellt **keine** Middleware-Option bereit. Um Middleware zu registrieren, instanziieren Sie direkt einen `HttpClient` oder `WebSocketClient` und verwenden `.use(...)` (oder die oben gezeigte `middleware`-Pipeline-Option).

## Integrierte Middleware {#built-in-middleware}

Die meisten Factory-Funktionen lassen sich aus dem Paket-Root (`@omnitron-dev/netron-browser`) importieren. Die beiden Auth-**Error**-Hilfsfunktionen befinden sich ausschließlich auf dem Subpfad `/middleware` – dies ist im Text jeweils vermerkt.

### `createAuthMiddleware` {#createauthmiddleware}

Hängt das Auth-Token in der **Pre-Request**-Phase an ausgehende Anfragen an. `tokenProvider` ist erforderlich; alles andere ist optional. Für den T#176-Cookie-Modus kann eine `transport`-Strategie (Bearer / Cookie / Hybrid) angegeben werden; wird sie weggelassen, wird ein Bearer-Transport aus den älteren Optionen `headerName` / `tokenPrefix` synthetisiert.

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
| `skipServices` | `[]` | Zu überspringende Servicenamen |
| `skipMethods` | `[]` | Zu überspringende `service.method`-Paare |

Token-Provider-Hilfsfunktionen:

- `SimpleTokenProvider(token | () => string | null)` — umschließt einen statischen String oder eine Getter-Funktion.
- `StorageTokenProvider(storage, key)` — liest aus `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importieren Sie diese aus dem **Subpfad `/middleware`** – `@omnitron-dev/netron-browser/middleware`. Diese beiden Hilfsfunktionen werden nicht aus dem Paket-Root re-exportiert.

Eine Middleware für die **Error**-Phase, die Auth-Fehler behandelt: Bei 401 prüft sie sowohl vor als auch nach `refreshToken()`, ob `auth:revision` weiterhin mit `authClient.getSessionRevision()` übereinstimmt (sodass ein veralteter 401-Status aus einer früheren Sitzung niemals eine neuere Sitzung löscht oder darin wiederholt wird), und signalisiert einen erneuten Versuch. Der HTTP-Transport sendet genau dann einmal erneut, wenn der Fehler ein expliziter Pre-RPC-Titan-401-Umschlag war oder der Aufruf `idempotent: true` trägt (leere HTTP-401-Antworten und RPC-Fehler erfordern `idempotent: true`, und `POST_RESPONSE`-Fehler wiederholen niemals einen bereits abgeschlossenen Aufruf). 403 und 429 werden über Callbacks weitergereicht (bei 429/503 unter Verwendung des geparsten `retryAfterMs`- / `Retry-After`-Zeitfensters). Registrieren Sie sie in der `ERROR`-Phase.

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
| `authClient` | — | **Erforderlich.** Für den Refresh verwendeter `AuthenticationClient` |
| `onSessionExpired` | — | Wird bei 401 aufgerufen, wenn der Refresh fehlschlägt |
| `onAccessDenied` | — | Wird bei 403 mit `{ service, method, userId?, requiredPermissions?, details? }` aufgerufen |
| `onRateLimited` | — | Wird bei 429 mit `retryAfter` in Sekunden aufgerufen |
| `maxRetries` | `1` | Maximale Anzahl an Refresh-und-Retry-Versuchen |
| `retryStatusCodes` | `[401]` | Statuscodes, die Refresh+Retry auslösen |
| `emitEvents` | `true` | Löst Events auf dem Auth-Client aus |

Es gibt auch eine Kurzschreibweise:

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

Der Subpfad `/middleware` exportiert außerdem die Klassifizierungshilfsfunktionen `errorStatus(error)` (die `TitanError.responseStatus` vor dem abgebildeten `httpStatus` prüft), `isAuthError(error)` und `isRateLimitError(error)` (`errorStatus` und `isAuthError` werden ebenfalls aus `@omnitron-dev/prism/netron` re-exportiert) sowie die Event-Namenskonstanten `AuthErrorEvents`, die bei `emitEvents: true` ausgelöst werden.

### `createLoggingMiddleware` {#createloggingmiddleware}

Protokolliert je nach registrierter Phase Anfragemetadaten, Antworten oder Fehler. Da `PRE_REQUEST`, Transportversand, `POST_RESPONSE` und `ERROR` als getrennte Pipeline-Durchläufe ausgeführt werden, protokolliert eine Registrierung in `PRE_REQUEST` vor der Übertragung (und umfasst nicht die Transportlatenz); registrieren Sie bei Bedarf separate Handler oder übergeben Sie die Middleware an `POST_RESPONSE` / `ERROR`.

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
| `logRequestPayload` | `false` | `ctx.args` einschließen – in Produktion vermeiden |
| `logResponsePayload` | `false` | `ctx.response.data` einschließen |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: das Interface `Logger`, die Klasse `ConsoleLogger` und der Typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Misst die Ausführung der Middleware-Phase über die `performance`-API, zeichnet Werte in einem Collector auf und kann langsame Laufzeiten markieren. Da die Transportausführung zwischen den Durchläufen `PRE_REQUEST` und `POST_RESPONSE` statt innerhalb von `PRE_REQUEST`'s `next()` läuft, verwenden Sie `ctx.timing.start` in einem `POST_RESPONSE`-Handler, wenn Sie die End-to-End-Transportlatenz messen möchten.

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
| `slowThreshold` | — | Schwellenwert in ms für den Callback bei langsamen Aufrufen |
| `onSlowRequest` | console.warn | Wird aufgerufen, wenn `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: die Typen `MetricsCollector` / `PerformanceMetrics` sowie `InMemoryMetricsCollector` (Paket-Root). Zur Beobachtung der erzeugten `performance.measure`-Einträge gibt es außerdem `createPerformanceObserver(cb)`, das ausschließlich über den Subpfad `/middleware` (`@omnitron-dev/netron-browser/middleware`) und nicht über den Paket-Root exportiert wird.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Eine Hilfsfunktion für die **Error**-Phase, die Fehler in eine einheitliche `NormalizedError`-Struktur normalisiert und (optional) Fehlercodes auf benutzerfreundliche Meldungen abbildet. Registrieren Sie sie unter `MiddlewareStage.ERROR` (beachten Sie, dass `HttpClient` und `WebSocketClient` `ERROR` als separaten Durchlauf ausführen, bei dem `ctx.error` bereits gesetzt ist, anstatt aus `next()` zu werfen; prüfen Sie daher `ctx.error` direkt, wenn Sie eigene Middleware für die Error-Phase schreiben):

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

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Wird mit dem normalisierten Fehler aufgerufen |
| `includeStack` | `true` | `error.stack` einschließen |
| `includeContext` | `true` | `service` / `method` einschließen |
| `errorMessages` | `{}` | Zuordnung von Fehlercode → Meldung |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: `defaultErrorTransformer`, `CommonErrorMessages` sowie die Type-Guards `isRetryableError`, `isClientError` und `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Pre-Request-Middleware für Cookie-basierte Authentifizierung (T#176). Liest das CSRF-Cookie aus und sendet es im `X-CSRF-Token`-Header zurück (Double-Submit). Ist außerhalb des Browsers oder bevor das Cookie gesetzt wurde ein No-Op.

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
| `cookieName` | `'omni_csrf'` | Auszulesendes CSRF-Cookie |
| `headerName` | `'X-CSRF-Token'` | Header, in dem das Token zurückgesendet wird |
| `skipMethods` | `[]` | `service.method`-Paare, die der Server ausgenommen hat |

Registrieren Sie diese zusammen mit `createAuthMiddleware`, wenn Sie den Cookie-Token-Transport verwenden; im Bearer-Modus wird sie nicht benötigt.

## Benutzerdefinierte Middleware {#custom-middleware}

Jede `(ctx, next)`-Funktion funktioniert. Lesen/schreiben Sie `ctx.request.headers` vor `next()`; prüfen Sie `ctx.response` / `ctx.error` danach.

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

**Transport bei einem Cache-Treffer überspringen** (`skipRemaining` setzen und `ctx.response` befüllen):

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

**Fehler-Tagging für Sentry** (in der `ERROR`-Phase registrieren und `ctx.error` direkt prüfen – Transportfehler werden über `ctx.error` bereitgestellt und nicht von `next()` geworfen):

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

**Auf bestimmte Services/Methoden beschränken** über die Konfiguration (`methods` vergleicht mit dem reinen Methodennamen `ctx.method`, nicht mit `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Reihenfolgeregeln {#ordering-rules}

Innerhalb einer Phase wird ein niedrigerer Wert für `priority` zuerst ausgeführt (Standardwert `100`). Service- und methodenbezogene Middleware wird mit globaler Middleware zusammengeführt und die gesamte Menge neu nach Priorität sortiert. Eine typische Reihenfolge:

| Phase | Priorität | Middleware | Zweck |
| ----- | --------- | ---------- | ----- |
| pre-request | 10 | Auth | Token vor dem Transport anhängen |
| pre-request | 20 | CSRF | CSRF-Header anhängen (Cookie-Modus) |
| pre-request | 30 | Timing (Start) | Aufruf zeitlich einrahmen |
| pre-request | 50 | Mandant / Kontext | Weitere Anfrageattribute |
| post-response | 30 | Logging | Abschließendes Protokoll |
| post-response | 50 | Timing (Aufzeichnung) | Latenz erfassen |
| error | 10 | Auth-Fehlerbehandlung | Refresh + Retry bei 401 |
| error | 100 | Fehlertransformation | Geworfenen Fehler normalisieren |
| error | 200 | Sentry | Melden, dann erneut werfen |

## Keine Middleware {#not-middleware}

Einige Funktionen, die wie Middleware *aussehen*, werden an anderer Stelle in diesem Paket konfiguriert — suchen Sie dafür also nicht nach Middleware-Factories.

### Retry — eine `HttpClient`-Option {#retry--an-httpclient-option}

Request-Retries sind **keine** Middleware. Es handelt sich um eine integrierte `HttpClient`-Option: Setzen Sie `retry: true` und `maxRetries` und markieren Sie jeden wiederholbaren Aufruf mit `{ idempotent: true }` (`HttpClient` wiederholt einen nicht-idempotenten Aufruf niemals automatisch). Das Backoff erfolgt exponentiell (`2^n × 1000ms`), berücksichtigt HTTP `429` / `503` `Retry-After` (`retryAfterMs`) und gilt **nur für den HTTP-Transport**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Die vollständigen Client-Optionen finden Sie unter [Browser-Client](./browser.md).

### Circuit-Breaking & Caching — das Fluent-HTTP-Interface {#circuit-breaking--caching--the-fluent-http-interface}

Circuit-Breaking und Response-Caching befinden sich im **erweiterten Fluent-HTTP-Interface** (`HttpRemotePeer` / `FluentInterface`, dieselbe Oberfläche wie `@omnitron-dev/netron-http-core`), nicht in der Middleware-Pipeline:

- **Caching** — `HttpCacheManager`, `CacheOptions` (sowie der Fluent-Builder `.cache({ ... })` pro Aufruf).
- **Circuit-Breaking** — `CircuitBreakerOptions`.
- **Fluent-Retry** — `RetryOptions` mit einem Feld `attempts` (z. B. `.retry({ attempts: 3 })`). Beachten Sie, dass dieses Feld `attempts` die *Fluent*-Retry-Option ist — sie steht in keinem Zusammenhang mit den oben genannten `HttpClient`-Optionen `retry`/`maxRetries`, und es gibt keine Retry-Middleware.

Diese werden für die erweiterte Verwendung aus dem Paket-Root exportiert (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Sie sind beim Fluent-Interface dokumentiert, nicht hier.

## Best Practices {#best-practices}

- **Verwenden Sie immer `await next()`.** Fire-and-Forget unterbricht die Ausführungsreihenfolge und führt zum Verlust der Response bzw. des Fehlers.
- **Initialisieren Sie `ctx.request.headers` vor dem Schreiben.** Beides kann `undefined` sein (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Werfen Sie Fehler in Fehler-Middleware erneut (`re-throw`)**, sofern Sie ihn nicht tatsächlich beheben — das Verschlucken des Fehlers verbirgt Ausfälle.
- **Benennen Sie Ihre Middleware.** `config.name` erscheint in den Metriken pro Middleware der Pipeline (`getMetrics()`).
- **Protokollieren Sie in der Produktion keine Payloads.** Lassen Sie `logRequestPayload` deaktiviert oder nutzen Sie `skipServices` / `skipMethods` für sensible Aufrufe.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md) — `HttpClient`-Optionen einschließlich `retry` / `maxRetries`
- [Authentifizierung](./auth.md) — `AuthenticationClient`, Token-Transports, Cookie-Modus
- [Fehlerbehandlung](./errors.md) — Fehlertypen und -codes
- [Transports](./transports.md) — was Middleware umschließt
