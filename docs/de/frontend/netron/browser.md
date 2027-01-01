---
sidebar_position: 3
id: "de/frontend/netron/browser"
slug: "/de/docs/frontend/netron/browser"
title: "netron-browser – Browser-RPC-Client"
description: "Für Browser optimierter Netron-RPC-Client – HTTP / WebSocket / Multi-Backend."
locale: "de"
canonicalId: "frontend/netron/browser"
canonicalSha256: "532689123ac67d99"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` ist der **framework-unabhängige Browser-RPC-Client** für Titan-Services. Dual-Transport (HTTP + WebSocket), typsichere Service-Proxys, eine Middleware-Pipeline (Auth / Logging / Timing / Error-Transform / CSRF), ein optionales Fluent-HTTP-Interface für Caching / Retry / Circuit Breaking, ein `AuthenticationClient` mit Tab-übergreifender Synchronisierung sowie ein Multi-Backend-Pool, wenn Sie mit mehr als einem Netron-Server kommunizieren.

> **Funktioniert mit jedem Frontend.** Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron-Renderer – überall dort, wo Sie ein ES-Modul mit `import` einbinden können. Nicht an React gebunden. Für React-spezifische Hooks, Provider und Cache-Integration siehe [netron-react](./react.md) – eine **optionale** Schicht auf Basis dieses Pakets.
>
> Die **Serverseite** befindet sich in Titan unter `@omnitron-dev/titan/netron` (mit allen vier Transporten). Kombinieren Sie diesen Client mit jenem Server.

Verifiziert gegen `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Architektur {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> Caching, erweitertes Retry und Circuit Breaking befinden sich **nicht** in der Aufruf-Pipeline – sie sind Teil des optionalen [Fluent-HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking), das über `peer.queryFluentInterface(...)` erreicht wird.

## Schnellstart {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## Client-Optionen {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## Transporte {#transports}

`createClient` wählt standardmäßig HTTP. Wählen Sie `'websocket'` für einen binären Netron-Listener. Geben Sie in beiden Fällen eine absolute Basis-URL an.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Der direkte HTTP-Client wiederholt einen Netzwerkfehler nur dann, wenn der Client Retries aktiviert und der jeweilige Aufruf `idempotent: true` deklariert. Ein Abbruch sowie der Ablauf einer Deadline beenden den Aufruf. Antwortet der Server mit HTTP `429` oder `503`, akzeptiert `HttpClient` unkorrelierte Gateway-Abweisungen (`{ success: false, error: { code, message, details? } }` ohne `id`/`data`/`result`), parst numerische oder RFC-UTC-Datums-`Retry-After`-Header und hängt `retryAfterMs?: number` an den geworfenen `HttpRefusalError` an (nicht gesetzt, wenn `Retry-After` fehlt oder fehlerhaft formatiert ist); gemischte RPC-Envelopes (z. B. Titan-flaches `error: true` kombiniert mit `id`, `success`, `data` oder `result`) werden mit `InvalidResponseError` zurückgewiesen. Sowohl `HttpClient` als auch `WebSocketClient` erfassen die aktuelle Session-Revision des `AuthenticationClient` vor `PRE_REQUEST` und brechen mit `DOMException('Session changed', 'AbortError')` ab, wenn sich die Session vor der Übertragung ändert. Ein WebSocket-Reconnect öffnet eine neue Verbindung; Aufrufe, die auf dem geschlossenen Socket noch ausstehen, werden zurückgewiesen (Reject).

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Siehe [Transporte](./transports.md) für das Wire-Format, den Handshake, Reconnect-Events und Retry-Richtlinien. Für Caching und Deduplizierung pro Lesezugriff siehe das [Fluent-HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking).

## Service-Proxys – typsicheres RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):      Promise<User>;
  list(filter: UserFilter):  Promise<User[]>;
  create(input: CreateUser): Promise<User>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>
```

Der Proxy ist ein `Proxy`, der jeden Property-Zugriff in einen RPC-`invoke(...)`-Aufruf auflöst und ein `Promise` gegen den benannten Service zurückgibt (er gibt kein `AsyncIterable` zurück – verwenden Sie für serverseitige Push-Subscriptions über WebSocket `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`, `WebSocketPeer` oder `useSubscription` aus `@omnitron-dev/netron-react`). Es ist keine Code-Generierung erforderlich – Ihre gemeinsam genutzte `.d.ts`-Datei genügt.

Um zu vermeiden, dass String-Servicenamen und Generics zwischen Server und Client wiederholt werden, übergeben Sie einen gemeinsam genutzten `ServiceDescriptor.of<T>(name, version?)` aus `@omnitron-dev/netron-protocol` direkt an `client.service(desc)` oder `client.invoke(desc, method, args)`:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### Service-Deskriptor {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

Nützlich für den Aufbau generischer UIs, die einen Service zur Runtime inspizieren.

## Middleware-Pipeline {#middleware-pipeline}

Middleware wird rund um jeden Aufruf ausgeführt. Drei Phasen (Stages):

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Jede Middleware besitzt eine `priority` – ein niedrigerer Wert wird innerhalb ihrer Stage zuerst ausgeführt.

### Integrierte Middleware {#built-in-middleware}

Alle integrierten Middlewares sind **Factory-Funktionen** (`create*`):

| Middleware | Stage | Zweck |
| ---------- | ----- | ----- |
| `createAuthMiddleware` | pre | Hängt `Authorization: Bearer ...` von einem Token-Provider an |
| `createLoggingMiddleware` | pre + post + error | Strukturiertes Request-/Response-Logging |
| `createTimingMiddleware` | pre + post | Laufzeitmetriken pro Aufruf |
| `createErrorTransformMiddleware` | error | Normalisiert Transportfehler in eine einheitliche Struktur |
| `createCsrfMiddleware` | pre | Hängt den CSRF-Double-Submit-Header an (Cookie-Modus) |

> Es gibt **keine** Retry-, Cache- oder Circuit-Breaker-Middleware. Retry ist eine Option des `HttpClient`; Caching und Circuit Breaking befinden sich im [Fluent-HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking). Siehe [Middleware → Keine Middleware](./middleware.md#not-middleware).

> `createClient(...)` gibt `NetronClient` zurück, der **kein** `.use()` bereitstellt. Registrieren Sie Middleware direkt am `HttpClient` oder `WebSocketClient`.

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Benutzerdefinierte Middleware {#custom-middleware}

Eine Middleware ist eine einfache `(ctx, next) => Promise<void>`-Funktion; registrieren Sie sie mit `http.use(fn, config?, stage?)` (oder `ws.use(...)`):

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Siehe [Middleware](./middleware.md) für die vollständige Context-Struktur, die Stages und die Registrierungsregeln.

## Fluent-HTTP-Interface – Caching, Retry, Circuit Breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Für Aufrufe über den HTTP-Transport können Sie optional ein **Fluent-Interface** nutzen, das Caching, Retry, Deduplizierung, Timeouts und mehr pro Aufruf hinzufügt – ohne die Middleware-Pipeline zu berühren. Es ist über `queryFluentInterface<T>(...)` des HTTP-Peers erreichbar (nur HTTP-Transport; nicht über WebSocket verfügbar):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

Jede verkettbare Methode (`.cache()`, `.retry()`, `.timeout()`, `.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) gibt einen konfigurierbaren Proxy zurück; greifen Sie über `.api` auf die Methode zu (oder rufen Sie sie direkt auf dem Proxy auf), um sie auszuführen. Die Konfiguration gilt für diesen einen Aufruf.

> Die Fluent-Primitive (`FluentInterface`, `HttpCacheManager`, `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`) werden aus dem Paket-Root re-exportiert und mit `@omnitron-dev/netron-http-core` geteilt.

### Caching {#caching}

Das Caching wird durch den `HttpCacheManager` des Fluent-Interface bereitgestellt, nicht durch eine Middleware. Konfigurieren Sie es pro Aufruf mit `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Ein gemeinsam genutzter `HttpCacheManager` kann an den Peer angehängt werden, sodass jedes von ihm erstellte Fluent-Interface denselben Cache und dieselben Statistiken verwendet – und damit Sie nach **Tag** invalidieren können (die Array-Form von `invalidate()` gleicht Tags ab, keine Keys):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Hinweis:** `NetronClientOptions.http` (`createClient`) hat keine integrierten Caching-Optionen (nur `{ redirect?, retry?, maxRetries? }`); lediglich das Multi-Backend `HttpBackendOptions` behält wirkungslose Legacy-Felder `caching`/`cacheTTL`/`batching`. Verwenden Sie für Response-Caching das Fluent-Interface (`HttpCacheManager`) oder den Query-Cache von `netron-react` (siehe [Caching](./caching.md)).

`LRUCache` (aus `@omnitron-dev/netron-browser/utils`) ist ein allgemeines, begrenztes Cache-Hilfsmittel – keine Request-Cache-Middleware.

### Retry & Circuit Breaking {#retry--circuit-breaking}

Das Fluent-`.retry(...)` nimmt `RetryOptions` entgegen (das Standard-`shouldRetry` erfordert `idempotent: true` sowohl für HTTP `429` als auch für `408`, `5xx`, Resets und Timeouts; nur Fehler vor dem Verbindungsaufbau wie `ECONNREFUSED`/`ENOTFOUND` werden ohne `idempotent: true` wiederholt, und `TitanError.responseStatus` hat Vorrang vor dekodierten Codes). `RetryManager` berücksichtigt serverseitige `retryAfterMs`- / `details.retryAfter`-Zeitfenster (und schlägt sofort fehl, wenn die erforderliche Wartezeit `maxDelay` oder `2_147_483_647` ms überschreitet), verwendet ein gleitendes Zeitstempel-Fenster mit einem einzelnen Half-Open-Probe-Aufruf für das Circuit Breaking und isoliert Observer-Exceptions, sodass Listener-Fehler niemals einen bereits bestätigten Aufruf wiederholen:

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .api.findById('u_42');
```

Circuit Breaking wird auf einem `RetryManager` über `CircuitBreakerOptions` konfiguriert und an den Peer angehängt:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

Wenn der Breaker offen ist, schlagen Aufrufe sofort mit einem `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, Meldung `"Circuit breaker is open"`) fehl, bis die Cooldown-Zeit verstrichen ist; nach dem Cooldown wird ein einzelner Probe-Aufruf ausgeführt, und bei Erfolg schließt der Breaker wieder. Es gibt keine `CircuitOpenError`-Klasse – prüfen Sie `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Authentifizierung {#authentication}

Die eigentliche Klasse heißt **`AuthenticationClient`** (aus `@omnitron-dev/netron-browser`) – es gibt keinen `AuthManager`. Instanziieren Sie ihn, hängen Sie ihn an den Transport-Client an und steuern Sie ihn anschließend mit `setAuth()` / `clearAuth()` / `logout()`:

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

`AuthenticationClient`-Funktionen:

- **Token-Speicher** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage` (Standard) / `NoopTokenStorage` (Cookie-Modus).
- **Auto-Refresh & Session-Isolation** — plant einen Refresh vor Ablauf über `refreshConfig`; `refreshToken()` bündelt Aufrufe pro Refresh-Token und bricht überholte Refreshes ab, wenn sich die Session ändert (`getSessionRevision()`).
- **Scope-Überwachung** — `watchAuthScope(auth, onChange)` benachrichtigt Cache-Eigentümer, wenn sich die effektive Identität oder Berechtigungen (Grants) ändern, und ignoriert dabei routinemäßige Refreshes mit gleichem Scope.
- **Tab-übergreifende Synchronisierung** — Anmeldung / Abmeldung in einem Tab überträgt sich auf alle offenen Tabs (über das `storage`-Event).
- **Inaktivitäts-Timeout** — automatisches `clearAuth()` nach N ms ohne Aktivität (`inactivityConfig`).
- **Events** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Lesen Sie das aktuelle Token mit `auth.getToken()` (synchron, `string | undefined`) und prüfen Sie den Status mit `auth.isAuthenticated()`. Die vollständige Referenz – Storage-Backends, Token-Transporte, Cookie-Modus – finden Sie unter [Auth](./auth.md).

## Multi-Backend-Client {#multi-backend-client}

Wenn die App mit mehreren Netron-Servern kommuniziert – z. B. einem für Identität, einem für Medien und einem für Analytik –, kapseln Sie jeden in einem `BackendClient` und fassen Sie sie in einem Pool zusammen:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

Ein String-Muster gleicht per Präfix ab, nicht als Glob; ein `RegExp` deckt alles Darüberhinausgehende ab. Ein Aufruf, auf den keine Regel zutrifft, geht an `defaultBackend`, statt eine Exception auszulösen. `MultiBackendClient` und `BackendPool` stellen außerdem `getQueryScopeRevision()` und `onQueryScopeChange(listener)` bereit – sie überwachen automatisch konfigurierte `AuthenticationClient`-Instanzen über `watchAuthScope` und erhöhen die Revision, wenn Backends aktualisiert oder entfernt werden. Um neue Aufrufe an ein einzelnes benanntes Backend zu pausieren, während laufende Aufrufe noch abgeschlossen werden dürfen (ohne jemals auf ein anderes Backend umzuleiten), setzen Sie `draining: true` in dessen Konfiguration oder rufen Sie `client.setBackendDraining(name, true)` auf und prüfen Sie `client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`): neue Aufrufe (einschließlich gehaltener Service-Proxys) werden sofort mit `503` `SERVICE_UNAVAILABLE` (`details: { draining: true }`) abgewiesen und stoppen HTTP-Auth-/Netzwerk-Retries.

### Health-Checks {#health-checks}

`enableHealthChecks` (standardmäßig aus) und `healthCheckInterval` (30 s) sorgen dafür, dass der Pool seine Backends per Polling prüft. Nichts leitet von einem fehlerhaften Backend weg um – es gibt keine Failover-Map und keine `onUnhealthy`-Richtlinie; ein Aufruf an ein nicht erreichbares Backend schlägt fehl wie jeder andere Aufruf auch.

→ [Multi-Backend](./multi-backend.md) für Routing, Backend-spezifische Authentifizierung und den React-Provider.

## Fehler {#errors}

Die Fehlerstrukturen hängen von der verwendeten Transportschicht ab:

- **Standard-`HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` und HTTP `MultiBackendClient`) wirft bei Server-Ablehnungen einen einfachen `Error`, typisiert als Interface `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, nur als Typ exportiert – keine Runtime-Klasse), sowie einen einfachen `Error` mit `code: 'TIMEOUT'` oder `code: 'NETWORK_ERROR'` bei Client-Timeouts und Netzwerkfehlern. Über HTTP-RPC ist `code` entweder ein HTTP-Status als String (`'404'`, `'401'`) oder ein fachlicher `details.errorCode`.
- **Binärer `WebSocketClient`** und die Low-Level-Fluent-APIs **`HttpRemotePeer` / `HttpConnection`** rekonstruieren `TitanError`-Instanzen (mit numerischem `ErrorCode`) und werfen `NetworkError` / `TimeoutError`.

Verwenden Sie `errorStatus(e)` aus `@omnitron-dev/netron-browser/middleware` (oder prüfen Sie `(e as HttpRefusalError).status` zusammen mit `e instanceof TitanError`), damit Ihr Code sowohl über HTTP- als auch über WebSocket-Transporte funktioniert:

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById('missing');
} catch (e) {
  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Die vollständige Code-Referenz finden Sie unter [Fehlerbehandlung](./errors.md) und [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx).

## Subpfade {#subpaths}

| Subpfad | Inhalt |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | Alles, einschließlich `AuthenticationClient`, Token-Speicher- + Transport-Hilfsfunktionen, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` für gepooltes WebSocket-Lifecycle-/Reconnect-Management) und `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Nur `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Nur `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Nur `BackendClient` (lädt beim ersten `connect()`/`invoke()` dynamisch nur den konfigurierten Transport) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (lädt benötigte Transporte nur bei Bedarf) |
| `@omnitron-dev/netron-browser/middleware` | Alle integrierten Middlewares |
| `@omnitron-dev/netron-browser/packet` | Wire-Format-Hilfsfunktionen (selten direkt verwendet) |
| `@omnitron-dev/netron-browser/errors` | Spiegel der `TitanError`-Hierarchie |
| `@omnitron-dev/netron-browser/utils` | URL-Parsing, Header-Normalisierung, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Alle öffentlichen Typen (einschließlich `BackendAdmission`, `LeaderStatus`) |

Es gibt keinen `/core`-, `/core-tasks`-, `/transport`- oder `/routing`-Subpfad — diese Zeilen beschrieben eine Struktur, über die das Paket nicht verfügt, und ein Import nach einem dieser Pfade schlägt bei der Auflösung fehl. Was dort benannt war, befindet sich im Root-Einstiegspunkt oder unter `/client`. `AuthenticationClient` liegt ebenfalls im Root und nicht unter einem `/auth`-Subpfad.

## Performance-Merkmale {#performance-characteristics}

| Vorgang | Aufwand |
| ------- | ------- |
| HTTP-RPC im LAN | 0,5–2 ms |
| WebSocket-RPC nach Verbindungsaufbau | 0,1–0,5 ms |
| WS-Reconnect aus dem Kaltstart | 100 ms – 1 s (abhängig vom Backoff) |
| Zwischengespeicherter Aufruf (LRU-Treffer) | ~0,01 ms (kein Netzwerk) |
| Middleware-Overhead pro Aufruf | ~0,05 ms pro registrierter Middleware |
| Proxy-Zugriff | ~0,01 ms pro Eigenschaftszugriff |

Bundle: ~20–30 kB (gzip) für den Root-Import. Mit Subpfad-Imports lässt sich gezielt nur der tatsächlich genutzte Transport ausliefern (nur HTTP: ~12 kB).

## Beispiele {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` demonstriert die Verarbeitung binärer WebSocket-`ReadableStream`-Daten; Rezepte für HTTP, Authentifizierung und Routing finden Sie unter [Transporte](./transports.md), [Authentifizierung](./auth.md), [Multi-Backend](./multi-backend.md) und [Middleware](./middleware.md).

## Bewährte Praktiken {#best-practices}

- **Service-Proxys statt rohem `invoke` verwenden.** Die Typen werden durchgereicht; Refactorings bleiben sicher.
- **Ein Client pro Backend.** Erstellen Sie den Client nicht bei jedem Render neu — behandeln Sie ihn als langlebiges Singleton.
- **`AuthenticationClient` nur einmal verdrahten.** Die Tab-übergreifende Synchronisierung erfordert eine einzelne Instanz, um den Zustand über das `storage`-Event zu teilen.
- **Idempotente Lesevorgänge cachen, keine Schreibvorgänge.** Mutationen sollten über Tags invalidieren, nicht cachen.
- **Circuit Breaker vor Retry.** Ein mit `circuitBreaker` konfigurierter `RetryManager` prüft den Circuit Breaker vor jedem Versuch, sodass ein ausgelöster Breaker verhindert, dass die Retry-Schleife ein ausgefallenes Backend überlastet.
- **`timeout` explizit setzen.** Die Standardeinstellungen von Browser-Fetch kennen faktisch kein Timeout; bilden Sie Timeouts als `TimeoutError` ab, um eine saubere Client-UX zu gewährleisten.
- **Begrenztes Reconnect.** `maxReconnectAttempts` verhindert, dass Tabs nach einem dauerhaften Ausfall endlos Verbindungsversuche unternehmen.

## Anti-Patterns {#anti-patterns}

- **Tokens in Cookies + localStorage speichern.** Entscheiden Sie sich für eine Variante. Cross-Site-Kontexte funktionieren besser mit HttpOnly-Cookies; Same-Site-Apps arbeiten besser mit localStorage + `AuthenticationClient`.
- **Neuer Client pro Aufruf.** Macht Caching wirkungslos, unterbricht WS-Reconnects und verschwendet Verbindungen.
- **`Error` generisch abfangen.** Dabei geht der typisierte `code` verloren; prüfen Sie immer auf `instanceof TitanError`.
- **Die `retry`-Option von `HttpClient` mit fluentem `.retry(...)` stapeln.** Doppelte Retries verstärken die Fehlerlast; wählen Sie eine Ebene.
- **`maxReconnectAttempts: Infinity`.** Ein dauerhaft ausgefallener Server behält dadurch von jedem Tab aus für immer offene Verbindungsversuche.

## Siehe auch {#see-also}

- [netron-react](./react.md) — React-Hooks auf Basis dieses Clients
- [Titan / Netron](../../titan/netron.md) — Serverseite
- [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx) — Typisierte Fehler
- [Prism](../prism/index.md) — UI-Komponenten, die mit diesem Client zusammenarbeiten
