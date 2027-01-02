---
sidebar_position: 3
id: "it/frontend/netron/browser"
slug: "/it/docs/frontend/netron/browser"
title: "netron-browser — Client RPC per browser"
description: "Client RPC Netron ottimizzato per browser — HTTP / WebSocket / multi-backend."
locale: "it"
canonicalId: "frontend/netron/browser"
canonicalSha256: "433ff43a3a30ae14"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` è il **client RPC per browser
indipendente dal framework** per i servizi Titan. Doppio trasporto
(HTTP + WebSocket), proxy di servizio type-safe, una pipeline di
middleware (auth / logging / timing / error-transform / CSRF),
un'interfaccia HTTP fluente opzionale per caching / retry / circuit
breaking, un `AuthenticationClient` con sincronizzazione cross-tab e
un pool multi-backend quando si comunica con più server Netron.

> **Funziona con qualsiasi frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Worker, renderer Electron —
> ovunque sia possibile usare `import` su un modulo ES. Non è legato a React.
> Per hook / provider / integrazione cache specifici per React, consulta
> [netron-react](./react.md) — un livello **opzionale** sopra
> questo pacchetto.
>
> Il **lato server** si trova in Titan all'interno di
> `@omnitron-dev/titan/netron` (con tutti e quattro i trasporti). Abbina
> questo client a quel server.

Verificato rispetto a `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Architettura {#architecture}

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

> Il caching, i retry più avanzati e il circuit breaking **non** fanno parte della
> pipeline di invocazione — risiedono nell'[interfaccia HTTP
> fluente](#fluent-http-interface--caching-retry-circuit-breaking) opzionale
> accessibile tramite `peer.queryFluentInterface(...)`.

## Avvio rapido {#quick-start}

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

## Opzioni del client {#client-options}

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

## Trasporti {#transports}

`createClient` seleziona HTTP per impostazione predefinita. Scegli `'websocket'` per un
listener binario Netron. Fornisci in entrambi i casi un URL base assoluto.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Il client HTTP diretto ritenta un errore di rete solo quando il client abilita
i tentativi di ripetizione e la chiamata dichiara `idempotent: true`. L'annullamento e la scadenza
della deadline terminano l'invocazione. Quando il server risponde con HTTP `429` o `503`, `HttpClient` accetta
rifiuti non correlati dal gateway (`{ success: false, error: { code, message, details? } }`
senza `id`/`data`/`result`), analizza gli header `Retry-After` numerici o in formato data RFC-UTC
e allega `retryAfterMs?: number` all'errore `HttpRefusalError` lanciato
(non impostato quando `Retry-After` è assente o malformato); gli envelope RPC misti (ad
esempio `error: true` flat di Titan combinato con `id`, `success`, `data` o
`result`) vengono rifiutati con `InvalidResponseError`. Sia `HttpClient` sia
`WebSocketClient` acquisiscono la revisione corrente della sessione di `AuthenticationClient`
prima di `PRE_REQUEST` e interrompono con `DOMException('Session changed', 'AbortError')`
se la sessione cambia prima della trasmissione. Una riconnessione WebSocket apre una nuova
connessione; le chiamate ancora in sospeso sul socket chiuso vengono rifiutate.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consulta [Trasporti](./transports.md) per il formato wire, l'handshake, gli eventi di
riconnessione e le policy di retry. Per il caching e la deduplicazione per singola lettura consulta
l'[interfaccia HTTP fluente](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxy di servizio — RPC tipizzato {#service-proxies--typed-rpc}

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

Il proxy è un `Proxy` che risolve qualsiasi accesso a una proprietà in una
chiamata RPC `invoke(...)` restituendo una `Promise` verso il servizio indicato
(non restituisce un `AsyncIterable` — per le sottoscrizioni push dal server tramite
WebSocket, usa `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer` o `useSubscription` da `@omnitron-dev/netron-react`). Non è
richiesta alcuna generazione di codice — il tuo file `.d.ts` condiviso è sufficiente.

Per evitare di ripetere nomi di servizio in stringa e tipi generici tra server e client,
passa un `ServiceDescriptor.of<T>(name, version?)` condiviso da
`@omnitron-dev/netron-protocol` direttamente a `client.service(desc)` o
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

### Descrittore di servizio {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

Utile per realizzare UI generiche che ispezionano un servizio a
runtime.

## Pipeline di middleware {#middleware-pipeline}

I middleware vengono eseguiti attorno a ogni invocazione. Tre fasi:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Ogni middleware ha una `priority` — i valori più bassi vengono eseguiti per primi all'interno della
propria fase.

### Middleware integrati {#built-in-middleware}

Tutti i middleware integrati sono **funzioni factory** (`create*`):

| Middleware | Fase | Scopo |
| ---------- | ---- | ----- |
| `createAuthMiddleware` | pre | Allega `Authorization: Bearer ...` da un provider di token |
| `createLoggingMiddleware` | pre + post + error | Logging strutturato di richieste e risposte |
| `createTimingMiddleware` | pre + post | Metriche di durata per chiamata |
| `createErrorTransformMiddleware` | error | Normalizza gli errori di trasporto in un formato coerente |
| `createCsrfMiddleware` | pre | Allega l'header double-submit CSRF (modalità cookie) |

> Non esiste **alcun** middleware di retry, cache o circuit-breaker.
> Il retry è un'opzione di `HttpClient`; caching e circuit breaking
> risiedono nell'[interfaccia HTTP
> fluente](#fluent-http-interface--caching-retry-circuit-breaking).
> Consulta [Middleware → Non middleware](./middleware.md#not-middleware).

> `createClient(...)` restituisce `NetronClient`, che **non** espone `.use()`.
> Registra i middleware direttamente su `HttpClient` o `WebSocketClient`.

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

### Middleware personalizzati {#custom-middleware}

Un middleware è una semplice funzione `(ctx, next) => Promise<void>`;
registrala con `http.use(fn, config?, stage?)` (o `ws.use(...)`):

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

Consulta [Middleware](./middleware.md) per la struttura completa del contesto,
le fasi e le regole di registrazione.

## Interfaccia HTTP fluente — caching, retry, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Per le chiamate su trasporto HTTP puoi attivare un'**interfaccia fluente**
che aggiunge caching per chiamata, retry, deduplicazione, timeout e
altro ancora — senza toccare la pipeline di middleware. Si accede
tramite `queryFluentInterface<T>(...)` del peer HTTP (solo trasporto
HTTP; non disponibile su WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then invoke the method directly on the proxy:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .findById('u_42');
```

Ogni metodo concatenabile (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
restituisce un `ConfigurableProxy`; chiama il metodo del servizio direttamente sul
proxy restituito per eseguire la chiamata (**non** aggiungere `.api` dopo
la concatenazione — `.api` esiste solo su `FluentInterface` per
chiamate non configurate; in TypeScript strict, restringi il tipo del proxy
configurato oppure usa `QueryBuilder`). La configurazione si applica a quella singola
chiamata.

> Le primitive fluenti (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) sono riesportate dalla root del pacchetto
> e condivise con `@omnitron-dev/netron-http-core`.

### Caching {#caching}

Il caching è fornito da `HttpCacheManager` dell'interfaccia fluente,
non da un middleware. Configuralo per singola chiamata con `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

È possibile collegare un `HttpCacheManager` condiviso al peer in modo che ogni
interfaccia fluente da esso creata utilizzi la stessa cache e le stesse statistiche — e così
da poter invalidare per **tag** (la forma ad array di `invalidate()`
corrisponde ai tag, non alle chiavi):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Nota:** `NetronClientOptions.http` (`createClient`) non dispone di opzioni di caching
> integrate (solo `{ redirect?, retry?, maxRetries? }`); solo `HttpBackendOptions`
> multi-backend conserva i campi legacy inerti `caching`/`cacheTTL`/`batching`.
> Usa l'interfaccia fluente (`HttpCacheManager`) o la query cache di `netron-react`
> (vedi [Caching](./caching.md)) per il caching delle risposte.

`LRUCache` (da `@omnitron-dev/netron-browser/utils`) è un'utility di
cache limitata di uso generale — non un middleware di caching delle
richieste.

### Retry e circuit breaking {#retry--circuit-breaking}

Il metodo fluente `.retry(...)` accetta un `RetryOptions` (il `shouldRetry` predefinito
richiede `idempotent: true` per HTTP `429` così come per `408`, `5xx`, reset e
timeout; solo i fallimenti pre-connessione come `ECONNREFUSED`/`ENOTFOUND` vengono ritentati
senza `idempotent: true`, e `TitanError.responseStatus` ha la precedenza
sui codici decodificati). `RetryManager` rispetta le finestre `retryAfterMs` /
`details.retryAfter` del server (fallendo immediatamente se l'attesa richiesta supera
`maxDelay` o `2_147_483_647` ms), utilizza una finestra mobile di timestamp con una
singola sonda half-open per il circuit breaking e isola le eccezioni degli observer
in modo che eventuali errori nei listener non ripetano mai una chiamata già confermata:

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
  .findById('u_42');
```

Il circuit breaking viene configurato su un `RetryManager` tramite
`CircuitBreakerOptions` e collegato al peer:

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

Quando il breaker è aperto, le chiamate falliscono rapidamente (fail-fast) con un `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, messaggio
`"Circuit breaker is open"`) finché non trascorre il cooldown; dopo
il cooldown il breaker entra in stato `half-open` e si richiude dopo
`successThreshold` sonde consecutive riuscite (valore predefinito `3`). Non esiste
alcuna classe `CircuitOpenError` — verifica `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Autenticazione {#authentication}

La classe effettiva è **`AuthenticationClient`** (da
`@omnitron-dev/netron-browser`) — non esiste alcun `AuthManager`.
Istanziane una, collegala al client di trasporto e poi gestiscila
con `setAuth()` / `clearAuth()` / `logout()`:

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

Funzionalità di `AuthenticationClient`:

- **Archiviazione dei token** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (predefinito) / `NoopTokenStorage` (modalità
  cookie).
- **Auto-refresh e isolamento della sessione** — pianifica un rinnovo prima della scadenza tramite
  `refreshConfig`; `refreshToken()` accorpa le chiamate per ciascun refresh token e annulla
  i rinnovi superati quando la sessione cambia (`getSessionRevision()`).
- **Monitoraggio dello scope** — `watchAuthScope(auth, onChange)` notifica i proprietari della cache
  quando l'identità effettiva o i permessi cambiano, ignorando i normali
  rinnovi con lo stesso scope.
- **Sincronizzazione cross-tab** — il login e il logout in una scheda si propagano
  a tutte le schede aperte (tramite l'evento `storage`).
- **Timeout di inattività** — esegue automaticamente `clearAuth()` dopo N ms di
  inattività (`inactivityConfig`).
- **Eventi** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Leggi il token corrente con `auth.getToken()` (sincrono,
`string | undefined`) e verifica lo stato con
`auth.isAuthenticated()`. Per il riferimento completo — backend di archiviazione,
trasporti dei token, modalità cookie — consulta
[Auth](./auth.md).

## Client multi-backend {#multi-backend-client}

Quando l'applicazione comunica con più server Netron — ad es. uno per
l'identità, uno per i media, uno per l'analytics — incapsula ciascuno in un
`BackendClient` e raggruppali in un pool:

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

Un pattern stringa corrisponde per prefisso, non come glob; una `RegExp`
copre qualsiasi caso più complesso. Una chiamata che non corrisponde ad alcuna regola viene instradata verso
`defaultBackend` anziché lanciare un errore. `MultiBackendClient` e `BackendPool`
espongono inoltre `getQueryScopeRevision()` e `onQueryScopeChange(listener)` —
monitorano automaticamente le istanze `AuthenticationClient` configurate tramite
`watchAuthScope` e incrementano la revisione quando i backend vengono aggiornati o
rimossi. Per mettere in pausa le nuove chiamate verso un backend specificato per nome lasciando
terminare quelle in corso (senza mai reinstradare verso un altro backend), imposta `draining: true` nella sua configurazione
oppure chiama `client.setBackendDraining(name, true)` e ispeziona
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
le nuove chiamate (inclusi i proxy di servizio già mantenuti) vengono rifiutate immediatamente con `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) e interrompono i retry HTTP di autenticazione/rete.

### Controlli di integrità {#health-checks}

`enableHealthChecks` (disattivato per impostazione predefinita) e `healthCheckInterval`
(30s) fanno sì che il pool esegua il polling dei propri backend. Nulla reinstrada il traffico
lontano da un backend non integro — non esiste alcuna mappa di failover né alcuna
policy `onUnhealthy`; una chiamata verso un backend non disponibile fallisce come
qualsiasi altra chiamata.

→ [Multi-backend](./multi-backend.md) per il routing, l'autenticazione per singolo
backend e il provider React.

## Errori {#errors}

La struttura degli errori dipende dal livello di trasporto utilizzato:

- **`HttpClient` predefinito** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` e `MultiBackendClient` HTTP) solleva un semplice `Error` tipizzato come l'interfaccia `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, esportata solo come tipo — non è una classe a runtime) per i rifiuti del server, e un semplice `Error` con `code: 'TIMEOUT'` o `code: 'NETWORK_ERROR'` per i timeout lato client e gli errori di rete. Su HTTP RPC, `code` è una stringa dello stato HTTP (`'404'`, `'401'`) oppure un `details.errorCode` applicativo.
- **`WebSocketClient` binario** e le API fluent di livello inferiore **`HttpRemotePeer` / `HttpConnection`** ricostruiscono istanze di `TitanError` (con `ErrorCode` numerico) e sollevano `NetworkError` / `TimeoutError`.

Usa `errorStatus(e)` da `@omnitron-dev/netron-browser/middleware` (oppure verifica `(e as HttpRefusalError).status` insieme a `e instanceof TitanError`) in modo che il codice funzioni sia su trasporto HTTP sia su WebSocket:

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

→ Vedi [Gestione degli errori](./errors.md) e [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx)
per il riferimento completo dei codici.

## Sottopercorsi {#subpaths}

| Sottopercorso | Contenuti |
| ------------- | --------- |
| `@omnitron-dev/netron-browser` | Tutto, inclusi `AuthenticationClient`, archiviazione dei token + helper di trasporto, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` per la gestione del ciclo di vita e della riconnessione dei WebSocket in pool), `LeaderStatus` e `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Solo `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Solo `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Solo `BackendClient` (carica dinamicamente solo il trasporto configurato alla prima chiamata a `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (carica su richiesta solo i trasporti necessari) |
| `@omnitron-dev/netron-browser/middleware` | Tutti i middleware integrati |
| `@omnitron-dev/netron-browser/packet` | Helper per il formato wire (usati raramente in modo diretto) |
| `@omnitron-dev/netron-browser/errors` | Mirror della gerarchia `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsing degli URL, normalizzazione degli header, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Tutti i tipi pubblici (incluso `BackendAdmission`) |

Non esistono sottopercorsi `/core`, `/core-tasks`, `/transport` o `/routing`: quelle
righe descrivevano una struttura che il pacchetto non possiede, e qualsiasi importazione
che segua uno di quei percorsi non verrà risolta. Ciò che indicavano si trova nella root o sotto `/client`.
Allo stesso modo, `AuthenticationClient` si trova nella root, non sotto un sottopercorso `/auth`.

## Caratteristiche prestazionali {#performance-characteristics}

| Operazione | Costo |
| ---------- | ----- |
| HTTP RPC su LAN | 0,5–2 ms |
| WebSocket RPC dopo la connessione | 0,1–0,5 ms |
| Riconnessione WS a freddo | 100 ms – 1 s (dipende dal backoff) |
| Chiamata in cache (hit LRU) | ~0,01 ms (nessuna rete) |
| Overhead dei middleware per chiamata | ~0,05 ms per middleware registrato |
| Accesso tramite proxy | ~0,01 ms per lettura di proprietà |

Bundle: ~20–30 kB con compressione gzip per l'importazione dalla root. Le importazioni tramite sottopercorso
permettono di includere solo il trasporto utilizzato (solo HTTP: ~12 kB).

## Esempi {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` mostra
il consumo di `ReadableStream` binari su WebSocket; vedi [Trasporti](./transports.md),
[Autenticazione](./auth.md), [Multi-backend](./multi-backend.md) e
[Middleware](./middleware.md) per esempi pratici su HTTP, autenticazione e routing.

## Best practice {#best-practices}

- **Usa i proxy dei servizi, non `invoke` grezzo.** I tipi si propagano lungo tutto il codice;
  i refactoring restano sicuri.
- **Un client per backend.** Non ricrearlo a ogni render:
  tratta il client come un singleton a lunga durata.
- **Collega `AuthenticationClient` una sola volta.** La sincronizzazione tra schede richiede
  un'unica istanza per condividere lo stato tramite l'evento `storage`.
- **Metti in cache le letture idempotenti, non le scritture.** Le mutazioni devono
  invalidare per tag, non salvare in cache.
- **Circuit breaker prima dei retry.** Un `RetryManager` configurato
  con `circuitBreaker` controlla il breaker prima di ogni tentativo,
  così un breaker aperto impedisce al ciclo di retry di sovraccaricare un
  backend non raggiungibile.
- **Imposta `timeout` esplicitamente.** `HttpClient` imposta `timeout` in modo predefinito
  a `30_000` ms e rifiuta con un semplice `Error`
  (`code: 'TIMEOUT'`) oppure con `HttpRefusalError` in caso di rifiuti del trasporto
  (`WebSocketClient` e `HttpRemotePeer` ricostruiscono
  `TitanError` / `TimeoutError`); regola i timeout per singolo endpoint per una
  UX lato client prevedibile.
- **Riconnessione limitata.** `maxReconnectAttempts` evita che le schede
  continuino a tentare di connettersi all'infinito dopo un'interruzione permanente.

## Anti-pattern {#anti-patterns}

- **Salvare i token sia nei cookie sia in localStorage.** Scegline uno. I contesti
  cross-site funzionano meglio con cookie HttpOnly; le app same-site
  funzionano meglio con localStorage + `AuthenticationClient`.
- **Nuovo client per ogni chiamata.** Vanifica il caching, compromette la riconnessione WS,
  spreca connessioni.
- **Catturare `Error` in modo generico.** Perdere i codici tipizzati o gli stati HTTP
  nasconde errori su cui è possibile agire; controlla `instanceof TitanError`
  (e `errorStatus(e)` / `HttpRefusalError` quando chiami
  direttamente `HttpClient`).
- **Impilare l'opzione `retry` di `HttpClient` con `.retry(...)` fluent.**
  I doppi retry amplificano il carico dovuto ai guasti; scegli un solo
  livello.
- **`maxReconnectAttempts: Infinity`.** Un server realmente irraggiungibile
  mantiene connessioni aperte da ogni scheda per sempre.

## Vedi anche {#see-also}

- [netron-react](./react.md) — hook React costruiti su questo client
- [Titan / Netron](../../titan/netron.md) — lato server
- [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx) — errori tipizzati
- [Prism](../prism/index.md) — componenti UI abbinati a questo client
