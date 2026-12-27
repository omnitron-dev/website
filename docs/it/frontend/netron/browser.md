---
sidebar_position: 3
id: "it/frontend/netron/browser"
slug: "/it/docs/frontend/netron/browser"
title: "Client browser netron-browser"
description: "Client RPC Netron ottimizzato per browser — HTTP / WebSocket / multi-backend."
locale: "it"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` è il **client RPC per browser
indipendente dal framework** per i servizi Titan. Offre doppio
trasporto (HTTP + WebSocket), proxy di servizio type-safe, una
pipeline di middleware (autenticazione / logging / timing /
trasformazione degli errori / CSRF), un'interfaccia HTTP fluent
opzionale per caching / retry / circuit breaking, un
`AuthenticationClient` con sincronizzazione cross-tab e un pool
multi-backend per comunicare con più server Netron.

> **Funziona con qualsiasi frontend.** Vanilla JS, Vue, Svelte,
> Solid, Angular, Lit, React, Web Worker, renderer Electron —
> ovunque sia possibile importare un modulo ES tramite `import`.
> Non è legato a React. Per hook, provider e integrazione della
> cache specifici per React, consulta [netron-react](./react.md) —
> uno strato **opzionale** costruito sopra questo pacchetto.
>
> Il **lato server** risiede in Titan sotto
> `@omnitron-dev/titan/netron` (con tutti e quattro i trasporti).
> Abbina questo client a quel server.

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

> Caching, politiche di retry più ricche e circuit breaking **non**
> fanno parte della pipeline di invocazione — risiedono
> nell'[interfaccia HTTP fluent](#fluent-http-interface--caching-retry-circuit-breaking)
> opzionale accessibile tramite `peer.queryFluentInterface(...)`.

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

`createClient` seleziona HTTP per impostazione predefinita. Scegli
`'websocket'` per un listener Netron binario. In entrambi i casi
fornisci un URL di base assoluto.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Il client HTTP diretto ritenta un errore di rete solo quando il
client abilita i retry e la chiamata dichiara `idempotent: true`.
La cancellazione e la scadenza della deadline terminano
l'invocazione. Una riconnessione WebSocket apre una nuova
connessione; le chiamate ancora in sospeso sul socket chiuso
vengono rifiutate.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consulta [Trasporti](./transports.md) per il formato wire,
l'handshake, gli eventi di riconnessione e le politiche di retry.
Per il caching e la deduplicazione per singola lettura consulta
l'[interfaccia HTTP fluent](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxy di servizio — RPC tipizzate {#service-proxies--typed-rpc}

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

Il proxy è un `Proxy` che risolve qualsiasi accesso a proprietà
in una chiamata RPC verso il servizio indicato. Non richiede
generazione di codice — è sufficiente il file `.d.ts` condiviso.

### Descrittore di servizio {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Utile per creare interfacce utente generiche che ispezionano un
servizio a runtime.

## Pipeline di middleware {#middleware-pipeline}

I middleware vengono eseguiti attorno a ogni invocazione, in tre
fasi:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Ogni middleware ha una `priority` — un valore più basso viene
eseguito per primo all'interno della propria fase.

### Middleware integrati {#built-in-middleware}

Tutti i middleware integrati sono **funzioni factory** (`create*`):

| Middleware | Fase | Scopo |
| ---------- | ---- | ----- |
| `createAuthMiddleware` | pre | Aggiunge `Authorization: Bearer ...` da un token provider |
| `createLoggingMiddleware` | pre + post + error | Logging strutturato di richieste e risposte |
| `createTimingMiddleware` | pre + post | Metriche di durata per singola chiamata |
| `createErrorTransformMiddleware` | error | Normalizza gli errori di trasporto in un formato coerente |
| `createCsrfMiddleware` | pre | Aggiunge l'header CSRF double-submit (modalità cookie) |

> Non esiste **alcun** middleware di retry, cache o circuit breaker.
> Il retry è un'opzione di `HttpClient`; caching e circuit breaking
> risiedono nell'[interfaccia HTTP
> fluent](#fluent-http-interface--caching-retry-circuit-breaking).
> Consulta [Middleware → Cosa non è un middleware](./middleware.md#not-middleware).

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Middleware personalizzati {#custom-middleware}

Un middleware è una semplice funzione `(ctx, next) => Promise<void>`;
registralo con `client.use(fn, config?, stage?)`:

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

Consulta [Middleware](./middleware.md) per la struttura completa del
contesto, le fasi e le regole di registrazione.

## Interfaccia HTTP fluent — caching, retry, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Per le chiamate su trasporto HTTP puoi attivare un'**interfaccia
fluent** che aggiunge caching, retry, deduplicazione, timeout e altro
ancora per singola chiamata — senza toccare la pipeline di
middleware. È accessibile tramite `queryFluentInterface<T>(...)`
del peer HTTP (solo trasporto HTTP; non disponibile su WebSocket):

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

Ogni metodo concatenabile (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
restituisce un proxy configurabile; accedi al metodo tramite `.api`
(oppure chiamalo direttamente sul proxy) per eseguirlo. La
configurazione si applica a quella singola chiamata.

> Le primitive fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) sono riesportate dalla root del
> pacchetto e condivise con `@omnitron-dev/netron-http-core`.

### Caching {#caching}

Il caching è fornito da `HttpCacheManager` dell'interfaccia fluent,
non da un middleware. Configuralo per singola chiamata con
`.cache(...)`:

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

È possibile associare un `HttpCacheManager` condiviso al peer in
modo che ogni interfaccia fluent creata utilizzi la stessa cache e
le stesse statistiche — e per poter invalidare per **tag** (la
forma ad array di `invalidate()` confronta i tag, non le chiavi):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Nota:** le opzioni `http.caching` / `http.cacheTTL` di
> `createClient` sono attualmente inerti — il `HttpClient` di base
> non effettua caching. Usa l'interfaccia fluent (oppure la query
> cache di netron-react — consulta [Caching](./caching.md)) per il
> caching delle risposte.

`LRUCache` (da `@omnitron-dev/netron-browser/utils`) è una utility
di cache limitata di uso generale — non un middleware di cache
delle richieste.

### Retry e circuit breaking {#retry--circuit-breaking}

Il metodo fluent `.retry(...)` accetta un `RetryOptions`:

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

Il circuit breaking si configura su un `RetryManager` tramite
`CircuitBreakerOptions` e si associa al peer:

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

Quando il breaker è aperto, le chiamate falliscono immediatamente con
un `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, messaggio
`"Circuit breaker is open"`) finché non trascorre il cooldown; dopo
il cooldown viene eseguita una sonda e un esito positivo richiude il
breaker. Non esiste una classe `CircuitOpenError` — verifica
`e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Autenticazione {#authentication}

La classe reale è **`AuthenticationClient`** (da
`@omnitron-dev/netron-browser`) — non esiste alcun `AuthManager`.
Istanziane una, associala al client di trasporto e poi gestiscila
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

- **Token storage** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (predefinito) / `NoopTokenStorage` (modalità
  cookie).
- **Auto-refresh** — pianifica un rinnovo prima della scadenza tramite
  `refreshConfig`; `refreshToken()` accorpa le chiamate concorrenti.
- **Sincronizzazione cross-tab** — login e logout in una scheda si
  propagano a tutte le schede aperte (tramite l'evento `storage`).
- **Timeout di inattività** — esegue automaticamente `clearAuth()`
  dopo N ms senza attività (`inactivityConfig`).
- **Eventi** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Leggi il token corrente con `auth.getToken()` (sincrono,
`string | undefined`) e verifica lo stato con
`auth.isAuthenticated()`. Per il riferimento completo — backend di
archiviazione, trasporti dei token, modalità cookie — consulta
[Autenticazione](./auth.md).

## Client multi-backend {#multi-backend-client}

Quando l'applicazione comunica con più server Netron — ad esempio
uno per l'identità, uno per i media e uno per le analitiche —
incapsula ciascuno in un `BackendClient` e raggruppali in un pool:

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

Un pattern stringa corrisponde per prefisso, non come glob; una
`RegExp` copre qualsiasi caso più complesso. Una chiamata che non
corrisponde ad alcuna regola viene instradata verso
`defaultBackend` invece di lanciare un'eccezione.

### Health check {#health-checks}

`enableHealthChecks` (disattivato per impostazione predefinita) e
`healthCheckInterval` (30s) fanno sì che il pool esegua il polling
dei propri backend. Nulla reindirizza automaticamente lontano da un
backend non sano — non esiste una mappa di failover né una policy
`onUnhealthy`; una chiamata a un backend non raggiungibile fallisce
come qualsiasi altra chiamata.

→ [Multi-backend](./multi-backend.md) per routing, autenticazione
per singolo backend e provider React.

## Errori {#errors}

Le sottoclassi di `TitanError` lato server arrivano con la stessa
classe sul client — il formato wire preserva il nome del
costruttore e `code`:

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

→ Consulta [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx)
per il riferimento completo dei codici.

## Sottopercorsi {#subpaths}

| Sottopercorso | Contenuto |
| ------------- | --------- |
| `@omnitron-dev/netron-browser` | Tutto, inclusi `AuthenticationClient` e gli helper di token storage e trasporto |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Solo `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Solo `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tutti i middleware integrati |
| `@omnitron-dev/netron-browser/packet` | Helper per il formato wire (usati raramente in modo diretto) |
| `@omnitron-dev/netron-browser/errors` | Specchio della gerarchia `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsing URL, normalizzazione header, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Tutti i tipi pubblici |

Non esistono i sottopercorsi `/core`, `/core-tasks`, `/transport` o
`/routing` — quelle righe descrivevano una struttura che il
pacchetto non possiede, e qualsiasi importazione che li utilizzi
non viene risolta. Ciò che indicavano si trova nella root oppure
sotto `/client`. Allo stesso modo, `AuthenticationClient` si trova
nella root, non sotto un sottopercorso `/auth`.

## Caratteristiche prestazionali {#performance-characteristics}

| Operazione | Costo |
| ---------- | ----- |
| RPC HTTP su LAN | 0,5–2 ms |
| RPC WebSocket dopo la connessione | 0,1–0,5 ms |
| Riconnessione WS a freddo | 100 ms – 1 s (dipende dal backoff) |
| Chiamata in cache (LRU hit) | ~0,01 ms (nessuna rete) |
| Overhead dei middleware per chiamata | ~0,05 ms per middleware registrato |
| Accesso al proxy | ~0,01 ms per lettura di proprietà |

Bundle: ~20–30 kB gzipped per l'importazione dalla root. Le
importazioni da sottopercorso consentono di includere solo il
trasporto effettivamente utilizzato (solo HTTP: ~12 kB).

## Esempi {#examples}

Il pacchetto distribuisce esempi eseguibili in
`packages/netron-browser/examples/` che coprono:

- Utilizzo base su HTTP
- Sottoscrizioni WebSocket
- Flusso di autenticazione
- Routing multi-backend
- Middleware personalizzati

## Best practice {#best-practices}

- **Usa i proxy di servizio, non `invoke` grezzo.** I tipi
  fluiscono automaticamente e i refactoring restano sicuri.
- **Un client per backend.** Non ricrearlo a ogni render — tratta il
  client come un singleton di lunga durata.
- **Collega `AuthenticationClient` una sola volta.** La
  sincronizzazione cross-tab richiede un'unica istanza per
  condividere lo stato tramite l'evento `storage`.
- **Metti in cache le letture idempotenti, non le scritture.** Le
  mutazioni devono invalidare per tag, non salvare in cache.
- **Circuit breaker prima del retry.** Un `RetryManager` configurato
  con `circuitBreaker` controlla il breaker prima di ogni tentativo,
  così un breaker scattato impedisce al ciclo di retry di
  martellare un backend non funzionante.
- **Imposta `timeout` esplicitamente.** I valori predefiniti di
  fetch nel browser equivalgono di fatto all'assenza di timeout;
  esporre l'errore come `TimeoutError` offre una UX client pulita.
- **Riconnessione limitata.** `maxReconnectAttempts` evita che le
  schede continuino a tentare la connessione all'infinito dopo
  un'interruzione permanente.

## Anti-pattern {#anti-patterns}

- **Salvare i token sia nei cookie che in localStorage.** Scegli una
  soluzione. I contesti cross-site funzionano meglio con cookie
  HttpOnly; le app same-site funzionano meglio con localStorage +
  `AuthenticationClient`.
- **Creare un nuovo client per ogni chiamata.** Annulla il caching,
  interrompe la riconnessione WS e spreca connessioni.
- **Catturare `Error` genericamente.** Fa perdere il `code`
  tipizzato; verifica sempre `instanceof TitanError`.
- **Sovrapporre l'opzione `retry` di `HttpClient` al `.retry(...)`
  fluent.** I doppi tentativi amplificano il carico in caso di
  errore; scegli un solo livello.
- **`maxReconnectAttempts: Infinity`.** Un server realmente fuori
  servizio manterrà connessioni aperte da ogni scheda per sempre.

## Vedi anche {#see-also}

- [netron-react](./react.md) — hook React costruiti su questo client
- [Titan / Netron](../../titan/netron.md) — lato server
- [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx) — errori tipizzati
- [Prism](../prism/index.md) — componenti UI abbinati a questo client
