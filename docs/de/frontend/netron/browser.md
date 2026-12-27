---
sidebar_position: 3
id: "de/frontend/netron/browser"
slug: "/de/docs/frontend/netron/browser"
title: "netron-browser – Browser-RPC-Client"
description: "Für den Browser optimierter Netron-RPC-Client – HTTP / WebSocket / Multi-Backend."
locale: "de"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` ist der **framework-unabhängige Browser-RPC-Client** für Titan-Services. Er bietet Dual-Transport (HTTP + WebSocket), typsichere Service-Proxys, eine Middleware-Pipeline (Auth / Logging / Timing / Error-Transform / CSRF), ein optionales Fluent-HTTP-Interface für Caching / Retry / Circuit Breaking, einen `AuthenticationClient` mit Tab-übergreifender Synchronisierung sowie einen Multi-Backend-Pool, wenn Sie mit mehreren Netron-Servern kommunizieren.

> **Funktioniert mit jedem Frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Worker, Electron-Renderer –
> überall dort, wo Sie ein ES-Modul mit `import` laden können. Keine Bindung an React.
> Für React-spezifische Hooks, Provider und Cache-Integration siehe
> [netron-react](./react.md) – eine **optionale** Schicht auf Basis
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
> Aufruf-Pipeline – sie sind im optionalen [Fluent-HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking)
> enthalten, das über `peer.queryFluentInterface(...)` zugänglich ist.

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

`createClient` wählt standardmäßig HTTP aus. Entscheiden Sie sich für `'websocket'`, wenn Sie einen binären Netron-Listener nutzen. Geben Sie in beiden Fällen eine absolute Basis-URL an.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Der direkte HTTP-Client wiederholt einen Netzwerkfehler nur dann, wenn der Client Retries aktiviert hat und der jeweilige Aufruf `idempotent: true` deklariert. Ein Abbruch (Cancellation) sowie das Ablaufen der Frist (Deadline) beenden den Aufruf. Ein WebSocket-Reconnect öffnet eine neue Verbindung; Aufrufe, die auf dem geschlossenen Socket noch ausstehen, werden mit einem Fehler abgelehnt.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Siehe [Transporte](./transports.md) für Details zu Wire-Format, Handshake, Reconnect-Events und Retry-Richtlinien. Informationen zu Lese-Caching und Deduplizierung pro Aufruf finden Sie unter [Fluent-HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking).

## Service-Proxys – typisiertes RPC {#service-proxies--typed-rpc}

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

Der Proxy ist ein `Proxy`, der jeden Property-Zugriff in einen RPC-Aufruf an den benannten Service auflöst. Es ist keine Codegenerierung erforderlich – Ihre gemeinsame `.d.ts`-Datei genügt.

### Service-Deskriptor {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Nützlich für die Erstellung generischer Benutzeroberflächen, die einen Service zur Laufzeit inspizieren.

## Middleware-Pipeline {#middleware-pipeline}

Middleware wird um jeden Aufruf herum ausgeführt. Es gibt drei Phasen:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Jede Middleware besitzt eine `priority` – niedrigere Werte werden innerhalb der jeweiligen Phase zuerst ausgeführt.

### Integrierte Middleware {#built-in-middleware}

Alle integrierten Middlewares sind **Factory-Funktionen** (`create*`):

| Middleware | Phase | Zweck |
| ---------- | ----- | ----- |
| `createAuthMiddleware` | pre | `Authorization: Bearer ...` über einen Token-Provider anhängen |
| `createLoggingMiddleware` | pre + post + error | Strukturiertes Request-/Response-Logging |
| `createTimingMiddleware` | pre + post | Laufzeit-Metriken pro Aufruf |
| `createErrorTransformMiddleware` | error | Transportfehler in ein einheitliches Format normalisieren |
| `createCsrfMiddleware` | pre | Den CSRF-Double-Submit-Header anhängen (Cookie-Modus) |

> Es gibt **keine** Retry-, Cache- oder Circuit-Breaker-Middleware.
> Retry ist eine Option des `HttpClient`; Caching und Circuit Breaking
> befinden sich im [Fluent-HTTP-Interface](#fluent-http-interface--caching-retry-circuit-breaking).
> Siehe [Middleware → Keine Middleware](./middleware.md#not-middleware).

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Benutzerdefinierte Middleware {#custom-middleware}

Eine Middleware ist eine einfache Funktion vom Typ `(ctx, next) => Promise<void>`; registrieren Sie sie mit `client.use(fn, config?, stage?)`:

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

client.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Siehe [Middleware](./middleware.md) für die vollständige Struktur des Kontexts, die Phasen und die Registrierungsregeln.

## Fluent-HTTP-Interface – Caching, Retry und Circuit Breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Für Aufrufe über den HTTP-Transport können Sie ein **Fluent-Interface** nutzen, das pro Aufruf Caching, Retry, Deduplizierung, Timeout und mehr hinzufügt – ohne die Middleware-Pipeline zu berühren. Es wird über `queryFluentInterface<T>(...)` des HTTP-Peers aufgerufen (nur für den HTTP-Transport; über WebSocket nicht verfügbar):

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

Jede verkettbare Methode (`.cache()`, `.retry()`, `.timeout()`, `.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) gibt einen konfigurierbaren Proxy zurück; greifen Sie für die Ausführung über `.api` auf die Methode zu (oder rufen Sie sie direkt auf dem Proxy auf). Die Konfiguration gilt jeweils nur für diesen einen Aufruf.

> Die Fluent-Primitive (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) werden über den Paket-Root re-exportiert
> und mit `@omnitron-dev/netron-http-core` geteilt.

### Caching {#caching}

Das Caching wird durch den `HttpCacheManager` des Fluent-Interfaces bereitgestellt, nicht durch eine Middleware. Konfigurieren Sie es pro Aufruf mit `.cache(...)`:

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

Ein gemeinsamer `HttpCacheManager` kann an den Peer angehängt werden, sodass jedes von ihm erstellte Fluent-Interface denselben Cache und dieselben Statistiken nutzt – und damit Sie nach **Tag** invalidieren können (die Array-Form von `invalidate()` gleicht Tags ab, keine Keys):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Hinweis:** Die Optionen `http.caching` / `http.cacheTTL` von `createClient`
> sind derzeit wirkungslos – der Basis-`HttpClient` führt kein
> Caching durch. Verwenden Sie das Fluent-Interface (oder den Query-Cache von netron-react –
> siehe [Caching](./caching.md)) für das Caching von Responses.

`LRUCache` (aus `@omnitron-dev/netron-browser/utils`) ist ein allgemeines, begrenztes Cache-Hilfswerkzeug – keine Request-Cache-Middleware.

### Retry & Circuit Breaking {#retry--circuit-breaking}

Die Fluent-Methode `.retry(...)` erwartet ein `RetryOptions`-Objekt:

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

Wenn der Circuit Breaker geöffnet ist, schlagen Aufrufe sofort (Fail-Fast) mit einem `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, Nachricht `"Circuit breaker is open"`) fehl, bis die Abklingzeit (Cooldown) abgelaufen ist; nach der Abklingzeit wird ein Testaufruf ausgeführt und bei Erfolg wird der Breaker wieder geschlossen. Es gibt keine `CircuitOpenError`-Klasse – prüfen Sie auf `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Authentifizierung {#authentication}

Die tatsächliche Klasse heißt **`AuthenticationClient`** (aus `@omnitron-dev/netron-browser`) – einen `AuthManager` gibt es nicht. Instanziieren Sie ihn, hängen Sie ihn an den Transport-Client an und steuern Sie ihn anschließend über `setAuth()` / `clearAuth()` / `logout()`:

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

- **Token-Speicherung** – `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage` (Standard) / `NoopTokenStorage` (Cookie-Modus).
- **Auto-Refresh** – plant über `refreshConfig` eine Aktualisierung vor Ablauf ein; `refreshToken()` führt gleichzeitige Aufrufe zusammen.
- **Tab-übergreifende Synchronisierung** – Anmelden / Abmelden in einem Tab wird an alle geöffneten Tabs propagiert (über das `storage`-Event).
- **Inaktivitäts-Timeout** – automatisches `clearAuth()` nach N ms ohne Aktivität (`inactivityConfig`).
- **Events** – `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Lesen Sie das aktuelle Token mit `auth.getToken()` (synchron, `string | undefined`) und prüfen Sie den Status mit `auth.isAuthenticated()`. Die vollständige Referenz – Storage-Backends, Token-Transporte, Cookie-Modus – finden Sie unter [Auth](./auth.md).

## Multi-Backend-Client {#multi-backend-client}

Wenn die Anwendung mit mehreren Netron-Servern kommuniziert – z. B. einem für Identität, einem für Medien und einem für Analysen –, kapseln Sie jeden Server in einem `BackendClient` und fassen sie in einem Pool zusammen:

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

Ein String-Muster gleicht per Präfix ab, nicht als Glob; ein `RegExp` deckt komplexere Fälle ab. Ein Aufruf, auf den keine Regel zutrifft, wird an `defaultBackend` geleitet, statt einen Fehler auszulösen.

### Health Checks {#health-checks}

`enableHealthChecks` (standardmäßig deaktiviert) und `healthCheckInterval` (30 s) veranlassen den Pool, den Zustand seiner Backends regelmäßig abzufragen. Es erfolgt keine automatische Umleitung weg von einem fehlerhaften Backend – es gibt keine Failover-Map und keine `onUnhealthy`-Richtlinie; ein Aufruf an ein nicht erreichbares Backend schlägt wie jeder andere Aufruf fehl.

→ [Multi-Backend](./multi-backend.md) für Routing, Authentifizierung pro Backend und den React-Provider.

## Fehler {#errors}

Serverseitige `TitanError`-Unterklassen kommen auf dem Client als dieselbe Klasse an – das Wire-Format behält den Konstruktornamen und `code` bei:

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

→ Siehe [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx) für die vollständige Referenz aller Fehlercodes.

## Subpfade {#subpaths}

| Subpfad | Inhalt |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | Alles, einschließlich `AuthenticationClient` sowie der Token-Storage- und Transport-Helfer |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Nur `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Nur `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Alle integrierten Middlewares |
| `@omnitron-dev/netron-browser/packet` | Wire-Format-Helfer (selten direkt verwendet) |
| `@omnitron-dev/netron-browser/errors` | Spiegelung der `TitanError`-Hierarchie |
| `@omnitron-dev/netron-browser/utils` | URL-Parsing, Header-Normalisierung, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Alle öffentlichen Typen |

Es gibt keinen `/core`-, `/core-tasks`-, `/transport`- oder `/routing`-Subpfad – solche Einträge beschrieben eine Struktur, über die das Paket nicht verfügt, und entsprechende Importe lassen sich nicht auflösen. Die dort genannten Komponenten befinden sich im Paket-Root oder unter `/client`. Auch `AuthenticationClient` liegt im Root und nicht unter einem `/auth`-Subpfad.

## Leistungsmerkmale {#performance-characteristics}

| Operation | Kosten |
| --------- | ------ |
| HTTP-RPC über LAN | 0,5–2 ms |
| WebSocket-RPC nach Verbindungsaufbau | 0,1–0,5 ms |
| WS-Reconnect aus Kaltstart | 100 ms – 1 s (abhängig vom Backoff) |
| Gecachter Aufruf (LRU-Treffer) | ~0,01 ms (kein Netzwerk) |
| Middleware-Overhead pro Aufruf | ~0,05 ms pro registrierter Middleware |
| Proxy-Zugriff | ~0,01 ms pro Property-Lesezugriff |

Bundle: ~20–30 kB gzip-komprimiert für den Root-Import. Mit Subpfad-Importen lässt sich gezielt nur der genutzte Transport ausliefern (nur HTTP: ~12 kB).

## Beispiele {#examples}

Das Paket enthält ausführbare Beispiele unter `packages/netron-browser/examples/` zu folgenden Themen:

- Grundlegende HTTP-Nutzung
- WebSocket-Subscriptions
- Authentifizierungs-Flow
- Multi-Backend-Routing
- Benutzerdefinierte Middleware

## Best Practices {#best-practices}

- **Service-Proxys statt direktem `invoke` verwenden.** Typen werden durchgereicht; Refactorings bleiben sicher.
- **Ein Client pro Backend.** Erstellen Sie den Client nicht bei jedem Render neu – behandeln Sie ihn als langlebigen Singleton.
- **`AuthenticationClient` nur einmal verdrahten.** Die Tab-übergreifende Synchronisierung setzt eine einzelne Instanz voraus, um den Zustand über das `storage`-Event zu teilen.
- **Idempotente Lesezugriffe cachen, keine Schreibzugriffe.** Mutationen sollten per Tag invalidieren, nicht cachen.
- **Circuit Breaker vor Retry.** Ein mit `circuitBreaker` konfigurierter `RetryManager` prüft den Breaker vor jedem Versuch, sodass ein ausgelöster Breaker verhindert, dass die Retry-Schleife ein ausgefallenes Backend überlastet.
- **`timeout` explizit setzen.** Browser-`fetch`-Standardwerte kennen faktisch kein Timeout; stellen Sie dies für eine saubere Client-UX als `TimeoutError` dar.
- **Reconnect begrenzen.** `maxReconnectAttempts` verhindert, dass Tabs nach einem dauerhaften Ausfall endlos Verbindungsversuche unternehmen.

## Anti-Patterns {#anti-patterns}

- **Tokens in Cookies + localStorage speichern.** Entscheiden Sie sich für eine Variante. Cross-Site-Kontexte funktionieren besser mit HttpOnly-Cookies; Same-Site-Apps arbeiten besser mit localStorage + `AuthenticationClient`.
- **Neuer Client pro Aufruf.** Macht Caching zunichte, unterbricht WS-Reconnect und verschwendet Verbindungen.
- **`Error` generisch abfangen.** Dabei geht der typisierte `code` verloren; prüfen Sie immer mit `instanceof TitanError`.
- **Die `retry`-Option von `HttpClient` mit dem Fluent-`.retry(...)` kombinieren.** Doppelte Retries verstärken die Fehlerlast; wählen Sie nur eine Ebene.
- **`maxReconnectAttempts: Infinity`.** Ein tatsächlich ausgefallener Server erhält sonst dauerhaft offene Verbindungsversuche aus jedem Tab.

## Siehe auch {#see-also}

- [netron-react](./react.md) – React-Hooks auf Basis dieses Clients
- [Titan / Netron](../../titan/netron.md) – Serverseite
- [Titan / Fehlerkatalog](../../titan/modules/errors-catalog.mdx) – typisierte Fehler
- [Prism](../prism/index.md) – UI-Komponenten, die mit diesem Client zusammenarbeiten
