---
sidebar_position: 3
id: "de/frontend/netron/browser"
slug: "/de/docs/frontend/netron/browser"
title: "netron-browser – Browser-Client"
description: "Browser-optimierter Netron-RPC-Client — HTTP / WebSocket / Multi-Backend."
locale: "de"
canonicalId: "frontend/netron/browser"
canonicalSha256: "793f21b5d952d238"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` ist der **framework-unabhängige
Browser-RPC-Client** für Titan-Services. Dualer Transport
(HTTP + WebSocket), typsichere Service-Proxys, eine Middleware-Pipeline
(Auth / Logging / Timing / Error-Transform / CSRF), ein
optionales fluentes HTTP-Interface für Caching / Retry / Circuit
Breaking, ein `AuthenticationClient` mit Tab-übergreifender Synchronisierung sowie ein
Multi-Backend-Pool, wenn Sie mit mehr als einem Netron-Server kommunizieren.

> **Funktioniert mit jedem Frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron-Renderer —
> überall dort, wo Sie ein ES-Modul per `import` laden können. Nicht an React gebunden.
> Für React-spezifische Hooks, Provider und Cache-Integration siehe
> [netron-react](./react.md) — eine **optionale** Schicht auf Basis
> dieses Pakets.
>
> Die **Serverseite** befindet sich in Titan unter
> `@omnitron-dev/titan/netron` (mit allen vier Transporten). Kombinieren Sie
> diesen Client mit diesem Server.

Verifiziert anhand von `packages/netron-browser/src/`.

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

> Caching, erweitertes Retry und Circuit Breaking befinden sich **nicht** in der
> Aufruf-Pipeline — sie sind im optionalen [fluenten HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking)
> untergebracht, das über `peer.queryFluentInterface(...)` erreicht wird.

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

`createClient` wählt standardmäßig HTTP. Wählen Sie `'websocket'` für einen binären
Netron-Listener. Geben Sie in beiden Fällen eine absolute Basis-URL an.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Der direkte HTTP-Client wiederholt einen Netzwerkfehler nur dann, wenn der Client
Retries aktiviert und der jeweilige Aufruf `idempotent: true` deklariert. Ein Abbruch sowie der Ablauf der Deadline
beenden den Aufruf. Antwortet der Server mit HTTP `429` oder `503`, akzeptiert `HttpClient`
unkorrelierte Gateway-Zurückweisungen (`{ success: false, error: { code, message, details? } }`
ohne `id`/`data`/`result`), parst numerische oder als RFC-UTC-Datum formatierte `Retry-After`-Header
und hängt `retryAfterMs?: number` an den ausgelösten `HttpRefusalError` an
(nicht gesetzt, wenn `Retry-After` fehlt oder fehlerhaft ist); gemischte RPC-Envelopes (beispielsweise
Titan-flaches `error: true` kombiniert mit `id`, `success`, `data` oder
`result`) werden mit `InvalidResponseError` zurückgewiesen. Sowohl `HttpClient` als auch `WebSocketClient`
erfassen vor `PRE_REQUEST` die aktuelle `AuthenticationClient`-Session-Revision
und brechen mit `DOMException('Session changed', 'AbortError')` ab,
wenn sich die Session vor der Übertragung ändert. Ein WebSocket-Reconnect öffnet eine neue
Verbindung; auf dem geschlossenen Socket noch ausstehende Aufrufe schlagen fehl.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Siehe [Transporte](./transports.md) für das Wire-Format, den Handshake, Reconnect-Events
und Retry-Richtlinien. Für Lese-Caching und Deduplizierung pro Aufruf siehe das
[fluente HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking).

## Service-Proxys — typisiertes RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

Der Proxy ist ein `Proxy`, der jeden Property-Zugriff in einen
RPC-Aufruf gegen den benannten Service auflöst. Keine Codegenerierung erforderlich —
Ihre gemeinsame `.d.ts`-Datei genügt.

Um das Wiederholen von Service-Namen als Strings und von Generics zwischen Server und Client zu vermeiden,
übergeben Sie einen gemeinsamen `ServiceDescriptor.of<T>(name, version?)` aus
`@omnitron-dev/netron-protocol` direkt an `client.service(desc)` oder
`client.invoke(desc, method, args)`:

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
// desc.methods, desc.subscriptions, desc.types, ...
```

Nützlich für den Bau generischer UIs, die einen Service zur
Runtime inspizieren.

## Middleware-Pipeline {#middleware-pipeline}

Middleware wird um jeden Aufruf herum ausgeführt. Drei Phasen:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Jede Middleware besitzt eine `priority` — niedrigere Werte werden innerhalb ihrer
Phase zuerst ausgeführt.

### Integrierte Middleware {#built-in-middleware}

Alle integrierten Middlewares sind **Factory-Funktionen** (`create*`):

| Middleware | Phase | Zweck |
| ---------- | ----- | ----- |
| `createAuthMiddleware` | pre | Hängt `Authorization: Bearer ...` über einen Token-Provider an |
| `createLoggingMiddleware` | pre + post + error | Strukturiertes Request-/Response-Logging |
| `createTimingMiddleware` | pre + post | Laufzeitmetriken pro Aufruf |
| `createErrorTransformMiddleware` | error | Normalisiert Transportfehler in eine einheitliche Struktur |
| `createCsrfMiddleware` | pre | Hängt den CSRF-Double-Submit-Header an (Cookie-Modus) |

> Es gibt **keine** Retry-, Cache- oder Circuit-Breaker-Middleware.
> Retry ist eine Option von `HttpClient`; Caching und Circuit Breaking
> befinden sich im [fluenten HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking).
> Siehe [Middleware → Keine Middleware](./middleware.md#not-middleware).

> `createClient(...)` gibt `NetronClient` zurück, das `.use()` **nicht** bereitstellt.
> Registrieren Sie Middleware direkt auf `HttpClient` oder `WebSocketClient`.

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

Eine Middleware ist eine einfache `(ctx, next) => Promise<void>`-Funktion;
registrieren Sie sie mit `http.use(fn, config?, stage?)` (oder `ws.use(...)`):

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

Siehe [Middleware](./middleware.md) für die vollständige Kontextstruktur,
Phasen und Registrierungsregeln.

## Fluentes HTTP-Interface — Caching, Retry, Circuit Breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Für Aufrufe über den HTTP-Transport können Sie ein **fluentes Interface** nutzen,
das Caching, Retry, Deduplizierung, Timeouts und
mehr pro Aufruf hinzufügt — ohne die Middleware-Pipeline zu berühren. Es wird über
`queryFluentInterface<T>(...)` des HTTP-Peers aufgerufen (nur HTTP-Transport;
über WebSocket nicht verfügbar):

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

Jede verkettbare Methode (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
gibt einen konfigurierbaren Proxy zurück; greifen Sie zur Ausführung über `.api`
auf die Methode zu (oder rufen Sie sie direkt auf dem Proxy auf). Die Konfiguration
gilt für diesen einen Aufruf.

> Die fluent-Primitive (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) werden vom Paket-Root
> re-exportiert und mit `@omnitron-dev/netron-http-core` geteilt.

### Caching {#caching}

Caching wird vom `HttpCacheManager` des fluenten Interfaces bereitgestellt,
nicht durch eine Middleware. Konfigurieren Sie es pro Aufruf mit `.cache(...)`:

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

Ein gemeinsamer `HttpCacheManager` kann an den Peer angehängt werden, sodass jedes
von ihm erzeugte fluente Interface denselben Cache und dieselben Statistiken nutzt — und sodass
Sie nach **Tag** invalidieren können (die Array-Form von `invalidate()`
gleicht Tags ab, keine Keys):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Hinweis:** Die Optionen `http.caching` / `http.cacheTTL`
> von `createClient` sind derzeit wirkungslos — der einfache `HttpClient`
> cacht nicht. Verwenden Sie das fluente Interface (oder den Query-Cache von netron-react —
> siehe [Caching](./caching.md)) für das Caching von Antworten.

`LRUCache` (aus `@omnitron-dev/netron-browser/utils`) ist ein
allgemeines, begrenztes Cache-Hilfsprogramm — keine Request-Cache-Middleware.

### Retry & Circuit Breaking {#retry--circuit-breaking}

Das fluente `.retry(...)` erwartet `RetryOptions` (das Standard-`shouldRetry`
erfordert `idempotent: true` sowohl für HTTP `429` als auch für `408`, `5xx`, Verbindungsabbrüche und
Timeouts; nur Fehler vor dem Verbindungsaufbau wie `ECONNREFUSED`/`ENOTFOUND` werden
ohne `idempotent: true` wiederholt, und `TitanError.responseStatus` hat Vorrang
vor dekodierten Codes). `RetryManager` berücksichtigt serverseitige `retryAfterMs`- /
`details.retryAfter`-Fenster (und schlägt sofort fehl, wenn die erforderliche Wartezeit
`maxDelay` oder `2_147_483_647` ms überschreitet), verwendet ein rollierendes Zeitstempelfenster mit einer
einzelnen Half-Open-Probe für das Circuit Breaking und isoliert Observer-Exceptions,
sodass Listener-Fehler niemals einen bereits abgeschlossenen Aufruf erneut ausführen:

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

Circuit Breaking wird auf einem `RetryManager` über
`CircuitBreakerOptions` konfiguriert und an den Peer angehängt:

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

Wenn der Breaker offen ist, schlagen Aufrufe sofort mit einem `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, Meldung
`"Circuit breaker is open"`) fehl, bis die Abkühlzeit abgelaufen ist; nach
der Abkühlzeit läuft ein Probe-Aufruf und ein Erfolg schließt den Breaker wieder. Es gibt
keine `CircuitOpenError`-Klasse — prüfen Sie `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Authentifizierung {#authentication}

Die tatsächliche Klasse ist **`AuthenticationClient`** (aus
`@omnitron-dev/netron-browser`) — es gibt keinen `AuthManager`.
Instanziieren Sie sie, hängen Sie sie an den Transport-Client an und steuern Sie sie anschließend
mit `setAuth()` / `clearAuth()` / `logout()`:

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

Funktionen von `AuthenticationClient`:

- **Token-Speicher** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (Standard) / `NoopTokenStorage` (Cookie-Modus).
- **Auto-Refresh & Session-Isolation** — plant über `refreshConfig` eine Aktualisierung vor Ablauf;
  `refreshToken()` bündelt Aufrufe pro Refresh-Token und bricht
  überholte Aktualisierungen ab, wenn sich die Session ändert (`getSessionRevision()`).
- **Scope-Überwachung** — `watchAuthScope(auth, onChange)` benachrichtigt Cache-Eigentümer,
  wenn sich die effektive Identität oder Berechtigungen ändern, und ignoriert routinemäßige
  Aktualisierungen mit demselben Scope.
- **Tab-übergreifende Synchronisierung** — Anmeldung / Abmeldung in einem Tab überträgt sich
  auf alle geöffneten Tabs (über das `storage`-Event).
- **Inaktivitäts-Timeout** — automatisches `clearAuth()` nach N ms ohne
  Aktivität (`inactivityConfig`).
- **Events** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Lesen Sie das aktuelle Token mit `auth.getToken()` aus (synchron,
`string | undefined`) und prüfen Sie den Status mit
`auth.isAuthenticated()`. Die vollständige Referenz — Speicher-Backends,
Token-Transporte, Cookie-Modus — finden Sie unter
[Auth](./auth.md).

## Multi-Backend-Client {#multi-backend-client}

Wenn die App mit mehreren Netron-Servern kommuniziert — z. B. einem für
Identität, einem für Medien und einem für Analysen — kapseln Sie jeden in einen
`BackendClient` und fassen Sie sie in einem Pool zusammen:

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

Ein String-Muster gleicht per Präfix ab, nicht als Glob; für alles Weitere dient ein `RegExp`.
Ein Aufruf, auf den keine Regel zutrifft, geht an
`defaultBackend`, statt eine Exception auszulösen. `MultiBackendClient` und `BackendPool`
stellen außerdem `getQueryScopeRevision()` und `onQueryScopeChange(listener)` bereit — sie
überwachen konfigurierte `AuthenticationClient`-Instanzen automatisch über
`watchAuthScope` und erhöhen die Revision, wenn Backends aktualisiert oder
entfernt werden. Um neue Aufrufe an ein benanntes Backend zu pausieren, während laufende Aufrufe noch
abgeschlossen werden (ohne jemals auf ein anderes Backend umzuleiten), setzen Sie `draining: true` in dessen Konfiguration
oder rufen Sie `client.setBackendDraining(name, true)` auf und prüfen Sie
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
Neue Aufrufe (einschließlich gehaltener Service-Proxys) werden sofort mit `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) zurückgewiesen und stoppen HTTP-Auth-/Netzwerk-Retries.

### Health Checks {#health-checks}

`enableHealthChecks` (standardmäßig deaktiviert) und `healthCheckInterval`
(30s) lassen den Pool regelmäßig den Zustand seiner Backends abfragen. Es wird nichts
von einem nicht intakten Backend weggeleitet — es gibt weder eine Failover-Map noch eine
`onUnhealthy`-Richtlinie; ein Aufruf an ein ausgefallenes Backend schlägt wie
jeder andere Aufruf fehl.

→ [Multi-Backend](./multi-backend.md) für Routing, Authentifizierung pro Backend
und den React-Provider.

## Fehler {#errors}

Serverseitige `TitanError`-Unterklassen kommen auf dem Client als dieselbe Klasse an —
das Wire-Format bewahrt den Konstruktornamen und
`code`:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Siehe [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx)
für die vollständige Code-Referenz.

## Unterpfade {#subpaths}

| Unterpfad | Inhalt |
| --------- | ------ |
| `@omnitron-dev/netron-browser` | Alles, einschließlich `AuthenticationClient`, Token-Speicher- und Transport-Hilfsfunktionen, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` für gepooltes WebSocket-Lifecycle- und Reconnect-Management) sowie `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Ausschließlich `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Ausschließlich `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Ausschließlich `BackendClient` (lädt beim ersten `connect()`/`invoke()` dynamisch nur den konfigurierten Transport) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (lädt bei Bedarf nur die benötigten Transporte) |
| `@omnitron-dev/netron-browser/middleware` | Alle integrierten Middlewares |
| `@omnitron-dev/netron-browser/packet` | Wire-Format-Hilfsfunktionen (selten direkt verwendet) |
| `@omnitron-dev/netron-browser/errors` | Spiegel der `TitanError`-Hierarchie |
| `@omnitron-dev/netron-browser/utils` | URL-Parsing, Header-Normalisierung, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Alle öffentlichen Typen (einschließlich `BackendAdmission`, `LeaderStatus`) |

Es gibt keinen `/core`-, `/core-tasks`-, `/transport`- oder `/routing`-Unterpfad — diese Zeilen beschrieben eine Struktur, die das Paket nicht besitzt, und ein Import über einen dieser Pfade schlägt bei der Auflösung fehl. Was dort genannt wurde, liegt im Root-Import oder unter `/client`. `AuthenticationClient` befindet sich ebenfalls im Root-Import und nicht unter einem `/auth`-Unterpfad.

## Leistungsmerkmale {#performance-characteristics}

| Vorgang | Kosten |
| ------- | ------ |
| HTTP-RPC über LAN | 0,5–2 ms |
| WebSocket-RPC nach Verbindungsaufbau | 0,1–0,5 ms |
| WS-Reconnect aus dem Kaltstart | 100 ms – 1 s (abhängig vom Backoff) |
| Gecachter Aufruf (LRU-Treffer) | ~0,01 ms (kein Netzwerk) |
| Middleware-Overhead pro Aufruf | ~0,05 ms pro registrierter Middleware |
| Proxy-Zugriff | ~0,01 ms pro Property-Lesezugriff |

Bundle-Größe: ~20–30 kB gzipped für den Root-Import. Mit Subpath-Importen lässt sich gezielt nur der von Ihnen verwendete Transport ausliefern (nur HTTP: ~12 kB).

## Beispiele {#examples}

Das Paket enthält ausführbare Beispiele unter `packages/netron-browser/examples/` zu folgenden Themen:

- Grundlegende HTTP-Nutzung
- WebSocket-Subscriptions
- Authentifizierungs-Flow
- Multi-Backend-Routing
- Benutzerdefinierte Middleware

## Best Practices {#best-practices}

- **Service-Proxys statt rohem `invoke` verwenden.** Die Typen bleiben durchgängig erhalten; Refactorings bleiben sicher.
- **Ein Client pro Backend.** Erstellen Sie den Client nicht bei jedem Render neu — behandeln Sie ihn als langlebigen Singleton.
- **`AuthenticationClient` einmalig verdrahten.** Die Tab-übergreifende Synchronisierung erfordert eine einzelne Instanz, um den Zustand über das `storage`-Event zu teilen.
- **Idempotente Lesezugriffe cachen, keine Schreibzugriffe.** Mutationen sollten per Tag invalidieren, nicht cachen.
- **Circuit Breaker vor Retry schalten.** Ein mit `circuitBreaker` konfigurierter `RetryManager` prüft den Breaker vor jedem Versuch, sodass ein ausgelöster Breaker verhindert, dass die Retry-Schleife ein ausgefallenes Backend weiter belastet.
- **`timeout` explizit setzen.** Die Standardeinstellungen von Browser-Fetch kennen faktisch kein Timeout; geben Sie Überschreitungen als `TimeoutError` für eine saubere Client-UX weiter.
- **Reconnect begrenzen.** `maxReconnectAttempts` verhindert, dass Tabs nach einem dauerhaften Ausfall endlos Verbindungsversuche unternehmen.

## Anti-Patterns {#anti-patterns}

- **Tokens in Cookies + localStorage speichern.** Entscheiden Sie sich für eine Variante. Cross-Site-Kontexte funktionieren besser mit HttpOnly-Cookies; Same-Site-Anwendungen funktionieren besser mit localStorage + `AuthenticationClient`.
- **Neuer Client pro Aufruf.** Macht Caching zunichte, unterbricht WS-Reconnects und verschwendet Verbindungen.
- **`Error` generisch abfangen.** Dadurch geht der typisierte `code` verloren; prüfen Sie stets mit `instanceof TitanError`.
- **Die `retry`-Option von `HttpClient` mit fluent `.retry(...)` stapeln.** Doppelte Retries verstärken die Fehlerlast; wählen Sie eine Ebene.
- **`maxReconnectAttempts: Infinity`.** Bei einem tatsächlich ausgefallenen Server halten alle Tabs dauerhaft offene Verbindungen aufrecht.

## Siehe auch {#see-also}

- [netron-react](./react.md) — React-Hooks auf Basis dieses Clients
- [Titan / Netron](../../titan/netron.md) — Serverseite
- [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx) — Typisierte Fehler
- [Prism](../prism/index.md) — UI-Komponenten, die mit diesem Client zusammenarbeiten
