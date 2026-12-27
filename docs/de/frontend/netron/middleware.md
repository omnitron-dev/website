---
sidebar_position: 5
id: "de/frontend/netron/middleware"
slug: "/de/docs/frontend/netron/middleware"
title: "Middleware-Pipeline"
description: "Dreistufige Middleware-Pipeline, integrierte Bausteine und benutzerdefinierte Middleware."
locale: "de"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# Middleware {#middleware}

Die Middleware-Pipeline umschließt jeden RPC-Aufruf – für
Authentifizierung, Logging, Zeitmessung, Fehlertransformation, CSRF
und benutzerdefinierte Hooks. Sie besteht aus drei Phasen, innerhalb
derer die Ausführung nach Priorität geordnet wird.

Middleware in `@omnitron-dev/netron-browser` besteht aus
**Factory-Funktionen, die eine `MiddlewareFunction` zurückgeben** –
es gibt keine Middleware-Klassen. Sie registrieren sie auf einem
`HttpClient` oder `WebSocketClient` (nicht auf `NetronClient` –
siehe [Middleware registrieren](#registering-middleware)).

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

| Phase | Konstante | Ausführungszeitpunkt | Typische Einsatzbereiche |
| ----- | --------- | -------------------- | ------------------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Vor dem Transport-Aufruf | Auth-Header anhängen, CSRF-Token anhängen, Zeitmessung starten |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Nach erfolgreichem Transport-Aufruf | Antwort protokollieren/messen, Response-Header auslesen |
| `error` | `MiddlewareStage.ERROR` | Nachdem der Transport einen Fehler wirft | Token aktualisieren und wiederholen (Auth), Fehler transformieren |

Innerhalb einer Phase wird eine niedrigere `priority` zuerst
ausgeführt (Standard: `100`). Die Fehlerphase führt Ihre
Error-Middleware aus; beim HTTP-Transport löst eine Middleware,
die einen Auth-Retry signalisiert, genau **eine** erneute
Übermittlung der Anfrage aus (siehe
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Retry, Caching und Circuit Breaking sind in diesem Paket **keine**
> Middleware – siehe [Was keine Middleware ist](#not-middleware).

## Aufbau einer Middleware {#middleware-shape}

Eine Middleware ist eine einfache Funktion: `(ctx, next) => …`.
Rufen Sie `await next()` auf, um den Rest der Kette auszuführen.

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

Die Konfiguration pro Middleware (`MiddlewareConfig`, alle Felder
außer `name` optional):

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

`client.use(middleware, config?, stage?)` registriert eine
Middleware und gibt `this` zurück (verkettbar). Verfügbar auf
`HttpClient` und `WebSocketClient`. `stage` verwendet standardmäßig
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

Alternativ können Sie eine Pipeline vorab zusammenstellen und
übergeben. Die Option `middleware` erwartet einen **einzelnen**
`IMiddlewareManager` (eine `MiddlewarePipeline`-Instanz) –
**kein Array**:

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

**`createClient()` / `NetronClient` besitzt keine Middleware-Option.**
Die High-Level-API `createClient()` / `NetronClient` stellt **keine**
Middleware-Option bereit. Um Middleware zu registrieren,
instanziieren Sie direkt einen `HttpClient` oder `WebSocketClient`
und verwenden `.use(...)` (oder die oben gezeigte `middleware`-Pipeline-Option).

## Integrierte Middleware {#built-in-middleware}

Die meisten Factory-Funktionen lassen sich direkt aus dem
Paket-Root (`@omnitron-dev/netron-browser`) importieren. Die beiden
Auth-**Error**-Helfer befinden sich ausschließlich im Subpfad
`/middleware` – dies ist jeweils inline vermerkt.

### `createAuthMiddleware` {#createauthmiddleware}

Hängt das Auth-Token in der **`pre-request`**-Phase an ausgehende
Anfragen an. `tokenProvider` ist erforderlich; alle anderen Optionen
sind optional. Für den Cookie-Modus (T#176) kann eine
`transport`-Strategie (`bearer` / `cookie` / `hybrid`) übergeben
werden; fehlt sie, wird aus den Legacy-Optionen `headerName` /
`tokenPrefix` ein Bearer-Transport synthetisiert.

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
| `transport` | bearer (synthetisiert) | `IClientTokenTransport`-Strategie; `cookie`/`hybrid` setzen `credentials: 'include'` |
| `headerName` | `'Authorization'` | Legacy nur für Bearer; wird ignoriert, wenn `transport` angegeben ist |
| `tokenPrefix` | `'Bearer '` | Legacy nur für Bearer; wird ignoriert, wenn `transport` angegeben ist |
| `skipServices` | `[]` | Zu überspringende Service-Namen |
| `skipMethods` | `[]` | Zu überspringende `service.method`-Paare |

Token-Provider-Helfer:

- `SimpleTokenProvider(token | () => string | null)` — umschließt
  einen statischen String oder eine Getter-Funktion.
- `StorageTokenProvider(storage, key)` — liest aus `localStorage` /
  `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Import aus dem **`/middleware`-Subpfad** —
> `@omnitron-dev/netron-browser/middleware`. Diese beiden Helfer
> werden nicht aus dem Paket-Root re-exportiert.

Eine Middleware der **`error`**-Phase zur Behandlung von
Auth-Fehlern: Bei Status 401 aktualisiert sie das Token über den
`AuthenticationClient` und signalisiert einen erneuten Versuch (der
HTTP-Transport sendet einmalig erneut); 403 und 429 werden über
Callbacks weitergereicht. Registrieren Sie sie in der `ERROR`-Phase.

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
| `maxRetries` | `1` | Maximale Anzahl an Refresh-and-Retry-Versuchen |
| `retryStatusCodes` | `[401]` | Statuscodes, die ein Refresh+Retry auslösen |
| `emitEvents` | `true` | Events auf dem Auth-Client emittieren |

Außerdem gibt es eine Kurzform:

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

Der `/middleware`-Subpfad exportiert zudem die Klassifizierungs-Helfer
`errorStatus(error)`, `isAuthError(error)` und `isRateLimitError(error)`
(`errorStatus` und `isAuthError` werden auch aus
`@omnitron-dev/prism/netron` re-exportiert) sowie die
Event-Namen-Konstanten `AuthErrorEvents`, die bei `emitEvents: true`
ausgelöst werden.

### `createLoggingMiddleware` {#createloggingmiddleware}

Protokolliert Anfragen, Antworten und Fehler. Umschließt alle drei
Phasen rund um `next()`.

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
| `logRequestPayload` | `false` | `ctx.args` einschließen — in der Produktion vermeiden |
| `logResponsePayload` | `false` | `ctx.response.data` einschließen |
| `skipServices` / `skipMethods` | `[]` | Ausschlusslisten |

Ebenfalls exportiert: das `Logger`-Interface, die Klasse
`ConsoleLogger` und der Typ `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Misst die Aufrufdauer über die `performance`-API, erfasst Werte in
einem Collector und kann langsame Aufrufe markieren.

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

Ebenfalls exportiert: die Typen `MetricsCollector` /
`PerformanceMetrics` und `InMemoryMetricsCollector` (Paket-Root).
Zum Beobachten der erzeugten `performance.measure`-Einträge gibt es
außerdem `createPerformanceObserver(cb)`, das ausschließlich über den
Subpfad `/middleware` (`@omnitron-dev/netron-browser/middleware`) und
nicht über den Paket-Root exportiert wird.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Eine Middleware der **`error`**-Phase, die geworfene Fehler in ein
einheitliches `NormalizedError`-Format überführt und (optional)
Fehlercodes auf benutzerfreundliche Meldungen abbildet.

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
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

Pre-Request-Middleware für die Cookie-basierte Authentifizierung
(T#176). Liest das CSRF-Cookie aus und sendet es im Header
`X-CSRF-Token` zurück (Double-Submit-Verfahren). Außerhalb des
Browsers oder bevor das Cookie gesetzt ist, führt sie keine Aktion aus.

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
| `headerName` | `'X-CSRF-Token'` | Header, in dem der Wert mitgesendet wird |
| `skipMethods` | `[]` | `service.method`-Paare, die der Server ausgenommen hat |

Registrieren Sie diese Middleware zusammen mit `createAuthMiddleware`,
wenn Sie den Cookie-Token-Transport verwenden; im Bearer-Modus wird
sie nicht benötigt.

## Benutzerdefinierte Middleware {#custom-middleware}

Jede Funktion mit der Signatur `(ctx, next)` funktioniert. Lesen
oder beschreiben Sie `ctx.request.headers` vor `next()`; prüfen Sie
`ctx.response` / `ctx.error` danach.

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

**Transport bei einem Cache-Treffer überspringen** (`skipRemaining`
setzen und `ctx.response` befüllen):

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

**Fehler-Tagging für Sentry** (in der `ERROR`-Phase registrieren):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Über die Konfiguration auf bestimmte Services/Methoden einschränken**:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Regeln für die Ausführungsreihenfolge {#ordering-rules}

Innerhalb einer Phase wird eine niedrigere `priority` zuerst
ausgeführt (Standard: `100`). Service- und methodenspezifische
Middleware wird mit globaler Middleware zusammengeführt und die
gesamte Menge anschließend nach Priorität neu sortiert. Eine typische
Reihenfolge:

| Phase | Priorität | Middleware | Grund |
| ----- | --------- | ---------- | ----- |
| pre-request | 10 | Auth | Token vor dem Transport anhängen |
| pre-request | 20 | CSRF | CSRF-Header anhängen (Cookie-Modus) |
| pre-request | 30 | Timing (Start) | Aufruf zeitlich einrahmen |
| pre-request | 50 | Mandant / Kontext | Weitere Anfrageattribute |
| post-response | 30 | Logging | Abschließendes Protokoll |
| post-response | 50 | Timing (Erfassung) | Latenz aufzeichnen |
| error | 10 | Auth-Error-Handler | Refresh + Retry bei 401 |
| error | 100 | Error-Transform | Geworfenen Fehler normalisieren |
| error | 200 | Sentry | Melden, dann erneut werfen |

## Was keine Middleware ist {#not-middleware}

Einige Funktionen, die wie Middleware *aussehen*, werden an anderer
Stelle in diesem Paket konfiguriert – suchen Sie dafür nicht nach
Middleware-Factories.

### Retry – eine `HttpClient`-Option {#retry--an-httpclient-option}

Das Wiederholen von Anfragen (Retry) ist **keine** Middleware. Es ist
eine integrierte Option von `HttpClient`: Setzen Sie `retry: true`
und `maxRetries`. Das Backoff erfolgt exponentiell (`2^n × 1000ms`)
und gilt **ausschließlich für den HTTP-Transport**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Alle Client-Optionen finden Sie unter [Browser-Client](./browser.md).

### Circuit Breaking & Caching – das Fluent-HTTP-Interface {#circuit-breaking--caching--the-fluent-http-interface}

Circuit Breaking und Response-Caching befinden sich im **erweiterten
Fluent-HTTP-Interface** (`HttpRemotePeer` / `FluentInterface`,
dieselbe Oberfläche wie `@omnitron-dev/netron-http-core`), nicht in
der Middleware-Pipeline:

- **Caching** — `HttpCacheManager`, `CacheOptions` (sowie der
  Fluent-Builder `.cache({ ... })` pro Aufruf).
- **Circuit Breaking** — `CircuitBreakerOptions`.
- **Fluent-Retry** — `RetryOptions` mit dem Feld `attempts` (z. B.
  `.retry({ attempts: 3 })`). Beachten Sie, dass dieses Feld
  `attempts` zur *Fluent*-Retry-Option gehört – es hat keinen Bezug
  zu den obigen `HttpClient`-Optionen `retry`/`maxRetries`, und es
  existiert keine Retry-Middleware.

Diese Bausteine werden für fortgeschrittene Anwendungsfälle direkt
aus dem Paket-Root exportiert (`HttpCacheManager`, `RetryManager`,
`FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`,
`RetryOptions`). Sie sind beim Fluent-Interface dokumentiert, nicht
hier.

## Bewährte Praktiken {#best-practices}

- **Führen Sie immer `await next()` aus.** Fire-and-Forget zerstört
  die Reihenfolge und verliert die Antwort oder den Fehler.
- **Initialisieren Sie `ctx.request.headers` vor dem Schreiben.**
  Beide können `undefined` sein
  (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Werfen Sie Fehler in Error-Middleware erneut**, sofern Sie den
  Fehler nicht tatsächlich beheben – das Verschlucken von Fehlern
  verdeckt Ausfälle.
- **Benennen Sie Ihre Middleware.** `config.name` erscheint in den
  Metriken pro Middleware der Pipeline (`getMetrics()`).
- **Protokollieren Sie in der Produktion keine Payloads.** Lassen Sie
  `logRequestPayload` deaktiviert oder nutzen Sie `skipServices` /
  `skipMethods` für sensible Aufrufe.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md) — `HttpClient`-Optionen einschließlich `retry` / `maxRetries`
- [Authentifizierung](./auth.md) — `AuthenticationClient`, Token-Transporte, Cookie-Modus
- [Fehlerbehandlung](./errors.md) — Fehlertypen und Fehlercodes
- [Transporte](./transports.md) — Was Middleware umschließt
