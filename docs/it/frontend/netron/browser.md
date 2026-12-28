---
sidebar_position: 3
id: "it/frontend/netron/browser"
slug: "/it/docs/frontend/netron/browser"
title: "Client per browser netron-browser"
description: "Client RPC Netron ottimizzato per il browser — HTTP / WebSocket / multi-backend."
locale: "it"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` è il **client RPC per browser indipendente dal framework** per i servizi Titan. Doppio trasporto (HTTP + WebSocket), proxy dei servizi type-safe, una pipeline di middleware (auth / logging / timing / trasformazione degli errori / CSRF), un'interfaccia HTTP fluente opzionale per caching / retry / circuit breaking, un `AuthenticationClient` con sincronizzazione cross-tab e un pool multi-backend quando si comunica con più di un server Netron.

> **Funziona con qualsiasi frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Worker, renderer Electron —
> ovunque sia possibile importare un modulo ES con `import`. Non è legato a React.
> Per hook, provider e integrazione della cache specifici per React, consulta
> [netron-react](./react.md) — un livello **opzionale** sopra
> questo pacchetto.
>
> Il **lato server** risiede all'interno di Titan in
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
> pipeline di invocazione — risiedono nell'[interfaccia HTTP fluente](#fluent-http-interface--caching-retry-circuit-breaking)
> opzionale, raggiungibile tramite `peer.queryFluentInterface(...)`.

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

`createClient` seleziona HTTP per impostazione predefinita. Scegli `'websocket'` per un listener
Netron binario. In entrambi i casi fornisci un URL di base assoluto.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Il client HTTP diretto riprova un errore di rete solo quando il client abilita
i retry e la chiamata dichiara `idempotent: true`. La cancellazione e la scadenza della deadline
terminano l'invocazione. Quando il server risponde con HTTP `429` o `503`,
`HttpClient` analizza gli header `Retry-After` numerici o in formato data RFC-UTC e allega
`retryAfterMs?: number` al `RefusalError` sollevato. Sia `HttpClient` sia
`WebSocketClient` acquisiscono la revisione corrente della sessione di `AuthenticationClient`
prima di `PRE_REQUEST` e interrompono con `DOMException('Session changed', 'AbortError')`
se la sessione cambia prima della trasmissione. Una riconnessione WebSocket apre una nuova
connessione; le chiamate ancora in sospeso sul socket chiuso vengono rifiutate.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consulta [Trasporti](./transports.md) per il formato wire, l'handshake, gli eventi di riconnessione
e le policy di retry. Per il caching e la deduplicazione per singola lettura, consulta
l'[interfaccia HTTP fluente](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxy dei servizi — RPC tipizzate {#service-proxies--typed-rpc}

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

Il proxy è un `Proxy` che risolve qualsiasi accesso a proprietà in una
chiamata RPC verso il servizio indicato. Non è necessaria alcuna generazione di codice —
è sufficiente il tuo file `.d.ts` condiviso.

Per evitare di ripetere i nomi dei servizi come stringhe e i generics tra server e client,
passa direttamente un `ServiceDescriptor.of<T>(name, version?)` condiviso da
`@omnitron-dev/netron-protocol` a `client.service(desc)` o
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

### Descrittore del servizio {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Utile per realizzare UI generiche che ispezionano un servizio a
runtime.

## Pipeline dei middleware {#middleware-pipeline}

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

Ogni middleware ha una `priority` — valori più bassi vengono eseguiti per primi all'interno della
propria fase.

### Middleware integrati {#built-in-middleware}

Tutti i middleware integrati sono **funzioni factory** (`create*`):

| Middleware | Fase | Scopo |
| ---------- | ---- | ----- |
| `createAuthMiddleware` | pre | Allega `Authorization: Bearer ...` da un provider di token |
| `createLoggingMiddleware` | pre + post + error | Logging strutturato di richieste/risposte |
| `createTimingMiddleware` | pre + post | Metriche di durata per singola chiamata |
| `createErrorTransformMiddleware` | error | Normalizza gli errori di trasporto in una forma coerente |
| `createCsrfMiddleware` | pre | Allega l'header CSRF double-submit (modalità cookie) |

> Non esistono middleware per retry, cache o circuit breaker.
> Il retry è un'opzione di `HttpClient`; il caching e il circuit breaking
> risiedono nell'[interfaccia HTTP fluente](#fluent-http-interface--caching-retry-circuit-breaking).
> Consulta [Middleware → Cosa non è un middleware](./middleware.md#not-middleware).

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
registralo con `http.use(fn, config?, stage?)` (o `ws.use(...)`):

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
che aggiunge caching per singola chiamata, retry, deduplicazione, timeout e
altro ancora — senza toccare la pipeline dei middleware. Si raggiunge
tramite `queryFluentInterface<T>(...)` del peer HTTP (solo trasporto HTTP;
non disponibile su WebSocket):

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
(oppure chiamalo direttamente sul proxy) per eseguirlo. La configurazione
si applica esclusivamente a quella chiamata.

> Le primitive fluenti (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) vengono riesportate dalla radice del pacchetto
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
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

È possibile collegare al peer un `HttpCacheManager` condiviso in modo che ogni
interfaccia fluente creata utilizzi la stessa cache e le stesse statistiche — e così
da poter invalidare per **tag** (la forma ad array di `invalidate()`
confronta i tag, non le chiavi):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Nota:** Le opzioni `http.caching` / `http.cacheTTL` di `createClient`
> sono attualmente inattive — il `HttpClient` di base non effettua
> caching. Usa l'interfaccia fluente (oppure la query cache di netron-react —
> consulta [Caching](./caching.md)) per il caching delle risposte.

`LRUCache` (da `@omnitron-dev/netron-browser/utils`) è una
utility generica di cache a capacità limitata — non un middleware di cache
per le richieste.

### Retry e circuit breaking {#retry--circuit-breaking}

Il metodo fluente `.retry(...)` accetta un oggetto `RetryOptions`:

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
`CircuitBreakerOptions` e si collega al peer:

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

Quando il circuit breaker è aperto, le chiamate falliscono immediatamente con un `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, messaggio
`"Circuit breaker is open"`) finché non trascorre il periodo di cooldown; dopo
il cooldown viene eseguita una sonda di verifica e, in caso di successo, il circuit breaker si richiude. Non
esiste una classe `CircuitOpenError` — verifica `e.code ===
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
  / `MemoryTokenStorage` (predefinito) / `NoopTokenStorage` (modalità cookie).
- **Rinnovo automatico e isolamento della sessione** — pianifica un rinnovo prima della scadenza tramite
  `refreshConfig`; `refreshToken()` accorpa le chiamate per refresh token e interrompe
  i rinnovi superati quando la sessione cambia (`getSessionRevision()`).
- **Monitoraggio dello scope** — `watchAuthScope(auth, onChange)` notifica i proprietari della cache
  quando cambiano l'identità effettiva o le autorizzazioni, ignorando i normali rinnovi sullo
  stesso scope.
- **Sincronizzazione cross-tab** — l'accesso o la disconnessione in una scheda si propagano
  a tutte le schede aperte (tramite l'evento `storage`).
- **Timeout di inattività** — esegue automaticamente `clearAuth()` dopo N ms senza
  attività (`inactivityConfig`).
- **Eventi** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Leggi il token corrente con `auth.getToken()` (sincrono,
`string | undefined`) e verifica lo stato con
`auth.isAuthenticated()`. Per il riferimento completo — backend di archiviazione,
trasporti dei token, modalità cookie — consulta
[Autenticazione](./auth.md).

## Client multi-backend {#multi-backend-client}

Quando l'applicazione comunica con più server Netron — ad esempio uno per
l'identità, uno per i media e uno per le analytics — incapsula ciascuno in un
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

Un pattern di tipo stringa effettua la corrispondenza per prefisso, non come glob; per casi più complessi
usa una `RegExp`. Una chiamata che non corrisponde ad alcuna regola viene instradata verso
`defaultBackend` anziché sollevare un'eccezione. `MultiBackendClient` e `BackendPool`
espongono inoltre `getQueryScopeRevision()` e `onQueryScopeChange(listener)` — monitorano
automaticamente le istanze di `AuthenticationClient` configurate tramite
`watchAuthScope` e incrementano la revisione quando i backend vengono aggiornati o
rimossi.

### Health check {#health-checks}

`enableHealthChecks` (disabilitato per impostazione predefinita) e `healthCheckInterval`
(30s) fanno sì che il pool interroghi periodicamente i propri backend. Nulla reindirizza il traffico
lontano da un backend non integro — non esiste alcuna mappa di failover né alcuna
policy `onUnhealthy`; una chiamata a un backend non disponibile fallisce come
qualsiasi altra chiamata.

→ [Multi-backend](./multi-backend.md) per il routing, l'autenticazione per singolo backend
e il provider React.

## Errori {#errors}

Le sottoclassi di `TitanError` lato server arrivano con la stessa classe sul
client — il formato wire preserva il nome del costruttore e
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

→ Consulta [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx)
per il riferimento completo dei codici.

## Sottopercorsi {#subpaths}

| Sottopercorso | Contenuto |
| ------------- | --------- |
| `@omnitron-dev/netron-browser` | Tutto, inclusi `AuthenticationClient` e gli helper per archiviazione e trasporto dei token |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Solo `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Solo `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tutti i middleware integrati |
| `@omnitron-dev/netron-browser/packet` | Helper per il formato wire (usati raramente in modo diretto) |
| `@omnitron-dev/netron-browser/errors` | Specchio della gerarchia `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Parsing degli URL, normalizzazione degli header, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Tutti i tipi pubblici |

Non esistono sottopercorsi `/core`, `/core-tasks`, `/transport` o `/routing` — tali
righe descrivevano una struttura che il pacchetto non possiede, e un'importazione che segua uno
qualsiasi di essi non si risolve. Ciò che indicavano si trova nella radice oppure sotto `/client`.
Analogamente, `AuthenticationClient` si trova alla radice, non sotto un sottopercorso `/auth`.

## Caratteristiche prestazionali {#performance-characteristics}

| Operazione | Costo |
| ---------- | ----- |
| RPC HTTP su LAN | 0,5–2 ms |
| RPC WebSocket dopo la connessione | 0,1–0,5 ms |
| Riconnessione WS a freddo | 100 ms – 1 s (dipende dal backoff) |
| Chiamata in cache (hit LRU) | ~0,01 ms (nessuna rete) |
| Overhead dei middleware per chiamata | ~0,05 ms per middleware registrato |
| Accesso al proxy | ~0,01 ms per lettura di proprietà |

Bundle: ~20–30 kB compressi con gzip per l'importazione dalla radice. Le importazioni da sottopercorso
permettono di includere solo il trasporto effettivamente utilizzato (solo HTTP: ~12 kB).

## Esempi {#examples}

Il pacchetto include esempi eseguibili in
`packages/netron-browser/examples/` che coprono:

- Utilizzo HTTP di base
- Sottoscrizioni WebSocket
- Flusso di autenticazione
- Routing multi-backend
- Middleware personalizzati

## Buone pratiche {#best-practices}

- **Usa i proxy di servizio, non `invoke` diretto.** I tipi si propagano in modo trasparente;
  i refactoring restano sicuri.
- **Un client per backend.** Non ricrearlo a ogni render:
  tratta il client come un singleton a lunga durata.
- **Collega `AuthenticationClient` una sola volta.** La sincronizzazione tra schede richiede una
  singola istanza per condividere lo stato tramite l'evento `storage`.
- **Metti in cache le letture idempotenti, non le scritture.** Le mutazioni dovrebbero
  invalidare per tag, non salvare in cache.
- **Circuit breaker prima dei retry.** Un `RetryManager` configurato
  con `circuitBreaker` controlla il breaker prima di ogni tentativo,
  così un breaker scattato impedisce al ciclo di retry di martellare un
  backend non più attivo.
- **Imposta `timeout`** in modo esplicito. Le impostazioni predefinite di `fetch` nei browser
  equivalgono di fatto all'assenza di timeout; esponilo come `TimeoutError` per una
  UX pulita lato client.
- **Riconnessione limitata.** `maxReconnectAttempts` impedisce alle schede
  di continuare a tentare la connessione all'infinito dopo un'interruzione permanente.

## Anti-pattern {#anti-patterns}

- **Salvare i token sia nei cookie che in localStorage.** Scegli una sola opzione. I contesti
  cross-site funzionano meglio con i cookie HttpOnly; le app same-site
  funzionano meglio con localStorage + `AuthenticationClient`.
- **Creare un nuovo client per ogni chiamata.** Vanifica il caching, interrompe la riconnessione WS
  e spreca connessioni.
- **Catturare `Error` in modo generico.** Si perde il `code` tipizzato;
  verifica sempre `instanceof TitanError`.
- **Sovrapporre l'opzione `retry` di `HttpClient` al metodo fluente
  `.retry(...)`.** I retry doppi amplificano il carico in caso di errore; scegli un solo
  livello.
- **`maxReconnectAttempts: Infinity`.** Un server effettivamente irraggiungibile
  manterrà connessioni aperte da ogni scheda all'infinito.

## Vedi anche {#see-also}

- [netron-react](./react.md) — hook React basati su questo client
- [Titan / Netron](../../titan/netron.md) — lato server
- [Titan / Catalogo degli errori](../../titan/modules/errors-catalog.mdx) — errori tipizzati
- [Prism](../prism/index.md) — componenti UI abbinati a questo client
