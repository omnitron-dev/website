---
sidebar_position: 5
id: "it/frontend/netron/middleware"
slug: "/it/docs/frontend/netron/middleware"
title: "I middleware"
description: "Pipeline middleware a tre fasi, middleware integrati e middleware personalizzati."
locale: "it"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "d075576522ac8521"
---

# I middleware {#middleware}

La pipeline di middleware viene eseguita attorno a ogni invocazione RPC —
autenticazione, logging, misurazione dei tempi, trasformazione degli errori, CSRF, hook personalizzati.
Tre fasi, con priorità all'interno di ciascuna.

I middleware in `@omnitron-dev/netron-browser` sono **funzioni factory
che restituiscono una `MiddlewareFunction`** — non esistono classi
middleware. Vanno registrati su un `HttpClient` o un
`WebSocketClient` (non su `NetronClient` — vedi
[Registrazione dei middleware](#registering-middleware)).

## Pipeline a tre fasi {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Fase | Costante | Esecuzione | Casi d'uso tipici |
| ---- | -------- | ---------- | ----------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Prima della chiamata di trasporto | Aggiungere l'header di autenticazione, aggiungere il token CSRF, avviare il timing |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Dopo una chiamata di trasporto riuscita | Registrare/misurare la risposta, leggere gli header della risposta |
| `error` | `MiddlewareStage.ERROR` | Dopo che il trasporto solleva un'eccezione | Refresh del token e nuovo tentativo (auth), trasformazione degli errori |

All'interno di una fase, una `priority` più bassa viene eseguita per prima (valore predefinito `100`). `HttpClient` e
`WebSocketClient` eseguono `PRE_REQUEST`, la chiamata di trasporto, `POST_RESPONSE`
ed `ERROR` come passaggi **separati** della pipeline — un middleware `PRE_REQUEST` non
avvolge la richiesta di rete in `try { await next(); } catch`, e nella
fase `ERROR` `ctx.error` è già popolato mentre `next()` non solleva eccezioni
(le eccezioni sollevate all'interno di un middleware `ERROR` vengono intercettate da `HttpClient` per
preservare l'errore di trasporto originale). Sul trasporto HTTP, un middleware nella fase `ERROR`
che segnala un nuovo tentativo di autenticazione attiva esattamente **un** reinvio della
richiesta quando la sessione `auth:revision` non è cambiata (vedi
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Retry, caching e circuit-breaking **non** sono middleware in
> questo pacchetto — vedi [Cosa non è un middleware](#not-middleware).

## Struttura di un middleware {#middleware-shape}

Un middleware è una semplice funzione: `(ctx, next) => …`. Chiama
`await next()` per eseguire il resto della catena.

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

Il contesto (`ClientMiddlewareContext`):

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

La configurazione per singolo middleware passata a `client.use(mw, config?, stage?)` è
`Partial<MiddlewareConfig>` (ogni campo, incluso `name`, è opzionale):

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

## Registrazione dei middleware {#registering-middleware}

`client.use(middleware, config?, stage?)` registra un middleware
e restituisce `this` (concatenabile). Disponibile su `HttpClient` e
`WebSocketClient`. `stage` ha come valore predefinito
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

Oppure costruisci una pipeline in anticipo e passala al client. L'opzione `middleware`
è un **singolo** `IMiddlewareManager` (un'istanza di `MiddlewarePipeline`) —
**non un array**:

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

**`createClient()` / `NetronClient` non ha alcuna opzione `middleware`.** L'API
di alto livello `createClient()` / `NetronClient` **non** espone alcuna opzione
per i middleware. Per registrare dei middleware, istanzia direttamente un
`HttpClient` o un `WebSocketClient` e usa `.use(...)` (oppure
l'opzione della pipeline `middleware` descritta sopra).

## Middleware integrati {#built-in-middleware}

La maggior parte delle factory può essere importata dalla root del pacchetto
(`@omnitron-dev/netron-browser`). I due helper per gli **errori** di autenticazione
risiedono esclusivamente nel subpath `/middleware` — sono indicati nel testo.

### `createAuthMiddleware` {#createauthmiddleware}

Allega il token di autenticazione alle richieste in uscita nella fase **pre-request**.
`tokenProvider` è obbligatorio; tutto il resto è opzionale.
È possibile fornire una strategia `transport` (bearer / cookie / hybrid)
per la modalità cookie T#176; se omessa, viene sintetizzato un trasporto bearer
a partire dalle opzioni legacy `headerName` / `tokenPrefix`.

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

| Opzione | Valore predefinito | Note |
| ------- | ------------------ | ---- |
| `tokenProvider` | — | **Obbligatorio.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (sintetizzato) | Strategia `IClientTokenTransport`; cookie/hybrid impostano `credentials: 'include'` |
| `headerName` | `'Authorization'` | Solo bearer legacy; ignorato quando viene fornito `transport` |
| `tokenPrefix` | `'Bearer '` | Solo bearer legacy; ignorato quando viene fornito `transport` |
| `skipServices` | `[]` | Nomi dei servizi da saltare |
| `skipMethods` | `[]` | Coppie `service.method` da saltare |

Helper per i token provider:

- `SimpleTokenProvider(token | () => string | null)` — avvolge una
  stringa statica o un getter.
- `StorageTokenProvider(storage, key)` — legge da
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importa dal **subpath `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Questi due helper non sono
> riesportati dalla root del pacchetto.

Un middleware della fase **error** che gestisce i fallimenti di autenticazione: su 401
verifica che `auth:revision` corrisponda ancora a `authClient.getSessionRevision()`
sia prima sia dopo `refreshToken()` (così un 401 obsoleto proveniente da una sessione precedente
non cancella né riprova mai su una sessione più recente) e segnala un nuovo tentativo (il trasporto
HTTP reinvia la richiesta una volta); 403 e 429 vengono esposti tramite callback (utilizzando la
finestra analizzata `retryAfterMs` / `Retry-After` su 429/503). Registralo nella
fase `ERROR`.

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

| Opzione | Valore predefinito | Note |
| ------- | ------------------ | ---- |
| `authClient` | — | **Obbligatorio.** `AuthenticationClient` usato per il refresh |
| `onSessionExpired` | — | Chiamato su 401 quando il refresh fallisce |
| `onAccessDenied` | — | Chiamato su 403 con `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Chiamato su 429 con `retryAfter` in secondi |
| `maxRetries` | `1` | Numero massimo di tentativi refresh-e-retry |
| `retryStatusCodes` | `[401]` | Codici che attivano refresh+retry |
| `emitEvents` | `true` | Emette eventi sul client di autenticazione |

Esiste anche una forma abbreviata:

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

Il subpath `/middleware` esporta inoltre gli helper di classificazione
`errorStatus(error)`, `isAuthError(error)` e `isRateLimitError(error)`
(`errorStatus` e `isAuthError` sono riesportati anche da
`@omnitron-dev/prism/netron`), oltre alle costanti dei nomi degli eventi `AuthErrorEvents`
emessi quando `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra metadati delle richieste, risposte o errori in base alla fase su cui è
registrato. Poiché `PRE_REQUEST`, l'invio sul trasporto, `POST_RESPONSE` ed
`ERROR` vengono eseguiti come passaggi separati della pipeline, la registrazione in `PRE_REQUEST` esegue il log
prima della trasmissione (e non copre la latenza del trasporto); registra handler
separati o passalo a `POST_RESPONSE` / `ERROR` secondo necessità.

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

| Opzione | Valore predefinito | Note |
| ------- | ------------------ | ---- |
| `logger` | `new ConsoleLogger()` | Qualsiasi `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Include `ctx.args` — evitare in produzione |
| `logResponsePayload` | `false` | Include `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Liste di esclusione |

Esportati anche: l'interfaccia `Logger`, la classe `ConsoleLogger` e
il tipo `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Misura l'esecuzione della fase middleware tramite l'API `performance`, registra i dati in un
collector e può segnalare durate lente. Poiché l'esecuzione del trasporto avviene tra
i passaggi `PRE_REQUEST` e `POST_RESPONSE` anziché all'interno del `next()` di `PRE_REQUEST`,
usa `ctx.timing.start` in un handler `POST_RESPONSE` per misurare
la latenza end-to-end del trasporto.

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

| Opzione | Valore predefinito | Note |
| ------- | ------------------ | ---- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` fornito |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` per ogni chiamata |
| `slowThreshold` | — | Soglia in ms per la callback di chiamata lenta |
| `onSlowRequest` | console.warn | Chiamato quando `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Liste di esclusione |

Esportati anche: i tipi `MetricsCollector` / `PerformanceMetrics` e
`InMemoryMetricsCollector` (root del pacchetto). Per osservare le voci
`performance.measure` emesse è disponibile anche `createPerformanceObserver(cb)`,
esportato esclusivamente dal subpath `/middleware`
(`@omnitron-dev/netron-browser/middleware`), non dalla root del pacchetto.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un helper per la fase **error** che normalizza gli errori in una struttura
coerente `NormalizedError` e (opzionalmente) mappa i codici in messaggi leggibili dall'utente.
Registralo su `MiddlewareStage.ERROR` (nota che `HttpClient` e
`WebSocketClient` eseguono `ERROR` come passaggio separato con `ctx.error` già impostato
anziché sollevare un'eccezione da `next()`, quindi ispeziona direttamente `ctx.error` quando
scrivi middleware personalizzati per la fase di errore):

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

| Opzione | Valore predefinito | Note |
| ------- | ------------------ | ---- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Chiamato con l'errore normalizzato |
| `includeStack` | `true` | Include `error.stack` |
| `includeContext` | `true` | Include `service` / `method` |
| `errorMessages` | `{}` | Mappa da codice errore → messaggio |
| `skipServices` / `skipMethods` | `[]` | Liste di esclusione |

Esportati anche: `defaultErrorTransformer`, `CommonErrorMessages`,
e le guard `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware pre-request per l'autenticazione in modalità cookie (T#176). Legge il
cookie CSRF e lo reinvia nell'header `X-CSRF-Token`
(double-submit). Non esegue alcuna operazione al di fuori del browser o prima che il cookie
sia stato impostato.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opzione | Valore predefinito | Note |
| ------- | ------------------ | ---- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF da leggere |
| `headerName` | `'X-CSRF-Token'` | Header in cui reinviarlo |
| `skipMethods` | `[]` | Coppie `service.method` esentate dal server |

Registralo insieme a `createAuthMiddleware` quando utilizzi il
trasporto token basato su cookie; la modalità bearer non ne ha bisogno.

## Middleware personalizzati {#custom-middleware}

Qualsiasi funzione `(ctx, next)` è valida. Leggi/scrivi `ctx.request.headers`
prima di `next()`; ispeziona `ctx.response` / `ctx.error` dopo.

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

### Pattern utili {#useful-patterns}

**Salta il trasporto in caso di cache hit** (imposta `skipRemaining` e
popola `ctx.response`):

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

**Tagging degli errori per Sentry** (registra nella fase `ERROR` e ispeziona
direttamente `ctx.error` — gli errori di trasporto vengono consegnati tramite `ctx.error`, non
sollevati da `next()`):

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

**Limita a servizi/metodi specifici** tramite configurazione (`methods` corrisponde al
solo nome del metodo `ctx.method`, non a `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Regole di ordinamento {#ordering-rules}

All'interno di una fase, una `priority` più bassa viene eseguita per prima (valore predefinito `100`).
I middleware con ambito di servizio o di metodo vengono uniti ai middleware
globali e l'intero insieme viene riordinato per priorità. Un ordinamento
tipico:

| Fase | Priorità | Middleware | Motivo |
| ---- | -------- | ---------- | ------ |
| pre-request | 10 | Auth | Allega il token prima del trasporto |
| pre-request | 20 | CSRF | Allega l'header CSRF (modalità cookie) |
| pre-request | 30 | Timing (start) | Delimita la chiamata |
| pre-request | 50 | Tenant / context | Altri attributi della richiesta |
| post-response | 30 | Logging | Log finale |
| post-response | 50 | Timing (record) | Registra la latenza |
| error | 10 | Auth error handler | Refresh + nuovo tentativo su 401 |
| error | 100 | Error transform | Normalizza l'errore sollevato |
| error | 200 | Sentry | Segnala, quindi risolleva l'errore |

## Cosa non è un middleware {#not-middleware}

Alcune funzionalità che *sembrano* middleware vengono configurate
altrove in questo pacchetto — non cercate factory di middleware
per esse.

### Retry — un'opzione di `HttpClient` {#retry--an-httpclient-option}

Il retry delle richieste **non** è un middleware. È un'opzione
integrata di `HttpClient`: impostate `retry: true` e `maxRetries`, e contrassegnate ogni
chiamata ripetibile con `{ idempotent: true }` (`HttpClient` non ripete mai automaticamente
un'invocazione non idempotente). Il backoff è esponenziale
(`2^n × 1000ms`), rispetta l'header `Retry-After` delle risposte HTTP `429` / `503` (`retryAfterMs`),
e si applica **solo al trasporto HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Consultate [Client browser](./browser.md) per tutte le opzioni del client.

### Circuit-breaking e caching — l'interfaccia HTTP fluente {#circuit-breaking--caching--the-fluent-http-interface}

Il circuit-breaking e il caching delle risposte risiedono nell'**interfaccia
HTTP fluente avanzata** (`HttpRemotePeer` / `FluentInterface`,
la stessa superficie di `@omnitron-dev/netron-http-core`), non nella
pipeline dei middleware:

- **Caching** — `HttpCacheManager`, `CacheOptions` (e il
  builder fluente per singola chiamata `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Retry fluente** — `RetryOptions` con un campo `attempts`
  (es. `.retry({ attempts: 3 })`). Tenete presente che questo campo `attempts` è
  l'opzione di retry *fluente* — non ha alcuna relazione con le
  opzioni `retry`/`maxRetries` di `HttpClient` viste sopra, e non esiste
  alcun middleware di retry.

Questi simboli vengono esportati dalla root del pacchetto per l'uso avanzato
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Sono
documentati insieme all'interfaccia fluente, non qui.

## Best practice {#best-practices}

- **Usate sempre `await next()`.** Le chiamate fire-and-forget compromettono l'ordine di esecuzione e
  fanno perdere la risposta o l'errore.
- **Inizializzate `ctx.request.headers` prima di scrivere.** Entrambi possono essere
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Rilanciate gli errori nei middleware di errore** a meno che non li recuperiate effettivamente —
  sopprimere l'errore nasconde i guasti.
- **Date un nome ai vostri middleware.** `config.name` compare nelle
  metriche per singolo middleware della pipeline (`getMetrics()`).
- **Non loggate i payload in produzione.** Mantenete disattivato `logRequestPayload`,
  oppure usate `skipServices` / `skipMethods` per le chiamate sensibili.

## Vedi anche {#see-also}

- [Client browser](./browser.md) — opzioni di `HttpClient`, incluse `retry` / `maxRetries`
- [Autenticazione](./auth.md) — `AuthenticationClient`, trasporti dei token, modalità cookie
- [Gestione degli errori](./errors.md) — tipi e codici di errore
- [Trasporti](./transports.md) — ciò che i middleware incapsulano
