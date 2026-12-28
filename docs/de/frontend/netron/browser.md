---
sidebar_position: 3
id: "de/frontend/netron/browser"
slug: "/de/docs/frontend/netron/browser"
title: "netron-browser – Browser-RPC-Client"
description: "Für den Browser optimierter Netron-RPC-Client — HTTP / WebSocket / Multi-Backend."
locale: "de"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` ist der **framework-agnostische
Browser-RPC-Client** für Titan-Services. Dualer Transport
(HTTP + WebSocket), typsichere Service-Proxys, eine Middleware-Pipeline
(Auth / Logging / Timing / Error-Transform / CSRF), ein
optionales Fluent-HTTP-Interface für Caching / Retry / Circuit
Breaking, ein `AuthenticationClient` mit Tab-übergreifender Synchronisierung sowie ein
Multi-Backend-Pool, wenn Sie mit mehr als einem Netron-Server kommunizieren.

> **Funktioniert mit jedem Frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron-Renderer —
> überall dort, wo Sie ein ES-Modul mit `import` laden können. Nicht an React gebunden.
> Für React-spezifische Hooks / Provider / Cache-Integration siehe
> [netron-react](./react.md) — eine **optionale** Schicht auf Basis
> dieses Pakets.
>
> Die **Serverseite** befindet sich in Titan unter
> `@omnitron-dev/titan/netron` (mit allen vier Transporten). Kombinieren
> Sie diesen Client mit jenem Server.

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

> Caching, erweitertes Retry und Circuit Breaking befinden sich **nicht** in der
> Aufruf-Pipeline — sie leben im optionalen [Fluent-HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking),
> das über `peer.queryFluentInterface(...)` erreicht wird.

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

`createClient` wählt standardmäßig HTTP aus. Wählen Sie `'websocket'` für einen binären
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
Retries aktiviert und der jeweilige Aufruf `idempotent: true` deklariert. Abbruch und Ablauf der Deadline
beenden den Aufruf. Wenn der Server mit HTTP `429` oder `503` antwortet,
parst `HttpClient` numerische oder im RFC-UTC-Datumsformat vorliegende `Retry-After`-Header und hängt
`retryAfterMs?: number` an den geworfenen `RefusalError` an. Sowohl `HttpClient` als auch
`WebSocketClient` erfassen vor `PRE_REQUEST` die aktuelle Session-Revision des `AuthenticationClient`
und brechen mit `DOMException('Session changed', 'AbortError')` ab,
falls sich die Session vor der Übertragung ändert. Ein WebSocket-Reconnect öffnet eine neue
Verbindung; Aufrufe, die auf dem geschlossenen Socket noch ausstehen, werden abgelehnt.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Siehe [Transporte](./transports.md) für das Wire-Format, den Handshake, Reconnect-Events
und Retry-Richtlinien. Für Caching und Deduplizierung pro Leseaufruf siehe das
[Fluent-HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking).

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

Der Proxy ist ein `Proxy`, der jeden Eigenschaftszugriff in einen
RPC-Aufruf gegen den benannten Service auflöst. Keine Code-Generierung erforderlich —
Ihre gemeinsam genutzte `.d.ts`-Datei genügt.

Um zu vermeiden, dass String-Servicenamen und Generics auf Server und Client wiederholt werden,
übergeben Sie einen gemeinsam genutzten `ServiceDescriptor.of<T>(name, version?)` aus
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

Nützlich für den Aufbau generischer UIs, die einen Service zur
Runtime inspizieren.

## Middleware-Pipeline {#middleware-pipeline}

Middleware läuft rund um jeden Aufruf. Drei Phasen:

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
> Retry ist eine Option des `HttpClient`; Caching und Circuit Breaking
> befinden sich im [Fluent-HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking).
> Siehe [Middleware → Keine Middleware](./middleware.md#not-middleware).

> `createClient(...)` gibt `NetronClient` zurück, der **kein** `.use()` bereitstellt.
> Registrieren Sie Middleware direkt am `HttpClient` oder `WebSocketClient`.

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

### Eigene Middleware {#custom-middleware}

Eine Middleware ist eine einfache Funktion `(ctx, next) => Promise<void>`;
registrieren Sie sie über `http.use(fn, config?, stage?)` (oder `ws.use(...)`):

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

Siehe [Middleware](./middleware.md) für die vollständige Struktur des Kontexts,
die Phasen und die Registrierungsregeln.

## Fluent-HTTP-Interface — Caching, Retry, Circuit Breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Für HTTP-Transport-Aufrufe können Sie ein **Fluent-Interface** nutzen,
das pro Aufruf Caching, Retry, Deduplizierung, Timeout und
mehr hinzufügt — ohne die Middleware-Pipeline zu berühren. Es wird
über `queryFluentInterface<T>(...)` des HTTP-Peers erreicht (nur HTTP-Transport;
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
gibt einen konfigurierbaren Proxy zurück; greifen Sie auf die Methode über `.api` zu
(oder rufen Sie sie direkt auf dem Proxy auf), um sie auszuführen. Die Konfiguration
gilt für genau diesen einen Aufruf.

> Die Fluent-Primitive (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) werden über das Paket-Root re-exportiert
> und mit `@omnitron-dev/netron-http-core` geteilt.

### Caching {#caching}

Caching wird durch den `HttpCacheManager` des Fluent-Interfaces bereitgestellt,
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

Ein gemeinsamer `HttpCacheManager` kann an den Peer gebunden werden, sodass jedes
von ihm erzeugte Fluent-Interface denselben Cache + dieselben Statistiken nutzt — und sodass
Sie nach **Tag** invalidieren können (die Array-Form von `invalidate()`
gleicht Tags ab, keine Keys):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Hinweis:** Die Optionen `http.caching` / `http.cacheTTL` von `createClient`
> sind derzeit ohne Wirkung — der einfache `HttpClient` führt kein
> Caching durch. Nutzen Sie das Fluent-Interface (oder den Query-Cache von netron-react —
> siehe [Caching](./caching.md)) für das Caching von Antworten.

`LRUCache` (aus `@omnitron-dev/netron-browser/utils`) ist ein
allgemeines, begrenztes Cache-Hilfsmittel — keine Request-Cache-Middleware.

### Retry & Circuit Breaking {#retry--circuit-breaking}

Das Fluent `.retry(...)` erwartet ein `RetryOptions`:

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

Wenn der Breaker offen ist, schlagen Aufrufe sofort mit einem `TitanError` fehl
(`code: ErrorCode.SERVICE_UNAVAILABLE`, Nachricht
`"Circuit breaker is open"`), bis die Cooldown-Phase abgelaufen ist; nach
dem Cooldown läuft eine Testanfrage (Probe), und ein Erfolg schließt den Breaker wieder. Es gibt
keine Klasse `CircuitOpenError` — prüfen Sie auf `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Authentifizierung {#authentication}

Die tatsächliche Klasse heißt **`AuthenticationClient`** (aus
`@omnitron-dev/netron-browser`) — es gibt keinen `AuthManager`.
Instanziieren Sie ihn, hängen Sie ihn an den Transport-Client an und steuern Sie ihn anschließend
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

Funktionen des `AuthenticationClient`:

- **Token-Speicher** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (Standard) / `NoopTokenStorage` (Cookie-Modus).
- **Auto-Refresh & Session-Isolation** — plant vor Ablauf automatisch eine Aktualisierung über
  `refreshConfig`; `refreshToken()` fasst Aufrufe pro Refresh-Token zusammen und bricht
  überholte Refreshes ab, wenn sich die Session ändert (`getSessionRevision()`).
- **Scope-Überwachung** — `watchAuthScope(auth, onChange)` benachrichtigt Cache-Eigentümer,
  wenn sich effektive Identität oder Berechtigungen ändern, und ignoriert routinemäßige Refreshes
  innerhalb desselben Scopes.
- **Tab-übergreifende Synchronisierung** — An- und Abmeldung in einem Tab überträgt sich
  auf alle geöffneten Tabs (über das `storage`-Event).
- **Inaktivitäts-Timeout** — automatisches `clearAuth()` nach N ms ohne
  Aktivität (`inactivityConfig`).
- **Events** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Lesen Sie das aktuelle Token mit `auth.getToken()` (synchron,
`string | undefined`) und prüfen Sie den Status mit
`auth.isAuthenticated()`. Für die vollständige Referenz — Storage-Backends,
Token-Transporte, Cookie-Modus — siehe
[Authentifizierung](./auth.md).

## Multi-Backend-Client {#multi-backend-client}

Wenn die App mit mehreren Netron-Servern kommuniziert — z. B. einem für
Identität, einem für Medien und einem für Analytics — verpacken Sie jeden in einen
`BackendClient` und bündeln Sie sie in einem Pool:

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

Ein String-Muster gleicht per Präfix ab, nicht als Glob; ein `RegExp`
deckt alles Weitere ab. Ein Aufruf, auf den keine Regel zutrifft, geht an
`defaultBackend`, statt einen Fehler zu werfen. `MultiBackendClient` und `BackendPool`
stellen außerdem `getQueryScopeRevision()` und `onQueryScopeChange(listener)` bereit — sie
überwachen konfigurierte `AuthenticationClient`-Instanzen automatisch über
`watchAuthScope` und erhöhen die Revision, wenn Backends aktualisiert oder
entfernt werden.

### Health-Checks {#health-checks}

`enableHealthChecks` (standardmäßig deaktiviert) und `healthCheckInterval`
(30s) lassen den Pool seine Backends regelmäßig abfragen. Es wird nichts von einem
fehlerhaften Backend weggeleitet — es gibt weder eine Failover-Map noch eine
`onUnhealthy`-Richtlinie; ein Aufruf an ein nicht erreichbares Backend schlägt wie
jeder andere Aufruf fehl.

→ [Multi-Backend](./multi-backend.md) für Routing, Backend-spezifische
Authentifizierung und den React-Provider.

## Fehler {#errors}

Serverseitige `TitanError`-Unterklassen kommen auf dem Client als dieselbe Klasse an —
das Wire-Format bewahrt den Konstruktornamen und den `code`:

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
für die vollständige Referenz der Fehlercodes.

## Subpfade {#subpaths}

| Subpfad | Inhalt |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | Alles, einschließlich `AuthenticationClient` sowie der Token-Speicher- und Transport-Helfer |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Nur `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Nur `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Alle integrierten Middlewares |
| `@omnitron-dev/netron-browser/packet` | Wire-Format-Helfer (selten direkt verwendet) |
| `@omnitron-dev/netron-browser/errors` | Spiegel der `TitanError`-Hierarchie |
| `@omnitron-dev/netron-browser/utils` | URL-Parsing, Header-Normalisierung, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Alle öffentlichen Typen |

Es gibt keinen Subpfad `/core`, `/core-tasks`, `/transport` oder `/routing` — solche
Einträge beschrieben eine Struktur, die das Paket nicht besitzt, und ein entsprechender Import
schlägt bei der Auflösung fehl. Was dort benannt war, liegt im Paket-Root oder unter `/client`.
`AuthenticationClient` liegt ebenfalls im Paket-Root und nicht unter einem `/auth`-Subpfad.

## Performance-Eigenschaften {#performance-characteristics}

| Operation | Kosten |
| --------- | ------ |
| HTTP-RPC über LAN | 0,5–2 ms |
| WebSocket-RPC nach Verbindungsaufbau | 0,1–0,5 ms |
| WS-Reconnect aus kaltem Zustand | 100 ms – 1 s (abhängig vom Backoff) |
| Gecachter Aufruf (LRU-Treffer) | ~0,01 ms (kein Netzwerk) |
| Middleware-Overhead pro Aufruf | ~0,05 ms pro registrierter Middleware |
| Proxy-Zugriff | ~0,01 ms pro Eigenschaftslesezugriff |

Bundle: ~20–30 kB gzipped für den Root-Import. Subpfad-Importe
können gezielt nur den genutzten Transport ausliefern (nur HTTP: ~12 kB).

## Beispiele {#examples}

Das Paket liefert ausführbare Beispiele unter
`packages/netron-browser/examples/` aus, die Folgendes abdecken:

- Grundlegende HTTP-Nutzung
- WebSocket-Subscriptions
- Authentifizierungs-Flow
- Multi-Backend-Routing
- Eigene Middleware

## Best Practices {#best-practices}

- **Verwenden Sie Service-Proxys, nicht direkt `invoke`.** Typen bleiben durchgängig erhalten und Refactorings sicher.
- **Ein Client pro Backend.** Erstellen Sie den Client nicht bei jedem Render neu — behandeln Sie ihn als langlebiges Singleton.
- **Binden Sie `AuthenticationClient` einmalig ein.** Die tabübergreifende Synchronisierung erfordert eine einzelne Instanz, um den Zustand über das `storage`-Event zu teilen.
- **Cachen Sie idempotente Lesezugriffe, keine Schreibzugriffe.** Mutationen sollten per Tag invalidieren, nicht cachen.
- **Circuit Breaker vor Retry.** Ein mit `circuitBreaker` konfigurierter `RetryManager` prüft den Breaker vor jedem Versuch, sodass ein ausgelöster Breaker verhindert, dass die Retry-Schleife ein ausgefallenes Backend weiter überlastet.
- **Setzen Sie `timeout`** explizit. Die Standardwerte von Browser-Fetch haben praktisch kein Timeout; geben Sie es als `TimeoutError` für eine saubere Client-UX weiter.
- **Begrenzter Reconnect.** `maxReconnectAttempts` verhindert, dass Tabs nach einem dauerhaften Ausfall endlos neue Verbindungsversuche starten.

## Anti-Patterns {#anti-patterns}

- **Tokens gleichzeitig in Cookies und localStorage speichern.** Entscheiden Sie sich für eine Variante. Cross-Site-Kontexte funktionieren besser mit HttpOnly-Cookies; Same-Site-Apps funktionieren besser mit localStorage + `AuthenticationClient`.
- **Neuer Client pro Aufruf.** Macht Caching zunichte, unterbricht den WS-Reconnect und verschwendet Verbindungen.
- **Generisches Abfangen von `Error`.** Dabei geht der typisierte `code` verloren; prüfen Sie immer auf `instanceof TitanError`.
- **Kombination der `retry`-Option von `HttpClient` mit dem Fluent-Aufruf `.retry(...)`.** Doppelte Retries verstärken die Fehlerlast; wählen Sie eine Ebene.
- **`maxReconnectAttempts: Infinity`.** Ein tatsächlich ausgefallener Server behält dadurch dauerhaft offene Verbindungen aus jedem Tab.

## Siehe auch {#see-also}

- [netron-react](./react.md) — React-Hooks auf Basis dieses Clients
- [Titan / Netron](../../titan/netron.md) — Serverseite
- [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx) — Typisierte Fehler
- [Prism](../prism/index.md) — UI-Komponenten, die mit diesem Client zusammenarbeiten
