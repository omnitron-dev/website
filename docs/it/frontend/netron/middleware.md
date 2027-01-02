---
sidebar_position: 5
id: "it/frontend/netron/middleware"
slug: "/it/docs/frontend/netron/middleware"
title: "Pipeline dei middleware"
description: "Pipeline middleware a tre fasi, middleware integrati e middleware personalizzati."
locale: "it"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# Middleware {#middleware}

La pipeline dei middleware viene eseguita attorno a ogni invocazione RPC —
autenticazione, logging, misurazione dei tempi, trasformazione degli errori,
CSRF, hook personalizzati. Tre fasi, con priorità all'interno di ciascuna.

I middleware in `@omnitron-dev/netron-browser` sono **funzioni factory
che restituiscono una `MiddlewareFunction`** — non esistono classi
middleware. Vanno registrati su un `HttpClient` o `WebSocketClient`
(non su `NetronClient` — vedere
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

| Fase | Costante | Quando viene eseguita | Casi d'uso tipici |
| ---- | -------- | --------------------- | ----------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Prima della chiamata di trasporto | Allegare header di autenticazione, allegare token CSRF, avviare il cronometro |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Dopo una chiamata di trasporto riuscita | Registrare/misurare la risposta, leggere gli header di risposta |
| `error` | `MiddlewareStage.ERROR` | Dopo che il trasporto ha sollevato un'eccezione | Refresh del token e nuovo tentativo (auth), trasformare gli errori |

All'interno di una fase, una `priority` più bassa viene eseguita per prima
(predefinita `100`). `HttpClient` e `WebSocketClient` eseguono `PRE_REQUEST`,
la chiamata di trasporto, `POST_RESPONSE` ed `ERROR` come passaggi **separati**
della pipeline — un middleware `PRE_REQUEST` non avvolge la richiesta di rete
in `try { await next(); } catch` e nella fase `ERROR` `ctx.error` è già popolato
mentre `next()` non solleva eccezioni (le eccezioni sollevate all'interno di
un middleware `ERROR` vengono intercettate da `HttpClient` per preservare
l'errore di trasporto originale). Sul trasporto HTTP, un middleware nella fase
`ERROR` che segnala un nuovo tentativo di autenticazione attiva al massimo
**un** reinvio della richiesta quando la sessione `auth:revision` non è
cambiata **e** il server ha restituito un envelope Titan 401 esplicito pre-RPC
(senza `id`, `success` o `data`) oppure la chiamata è stata contrassegnata con
`idempotent: true`. Un HTTP 401 vuoto o un fallimento RPC richiede
`idempotent: true`, e un errore sollevato in un middleware `POST_RESPONSE` non
riesegue mai una RPC riuscita (vedere
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Retry, caching e circuit-breaking **non** sono middleware in
> questo pacchetto — vedere [Cosa non è un middleware](#not-middleware).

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
`WebSocketClient`. Il valore predefinito di `stage` è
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

Oppure costruisci una pipeline in anticipo e passala come opzione. L'opzione
`middleware` è una **singola** istanza di `IMiddlewareManager` (un'istanza di
`MiddlewarePipeline`) — **non un array**:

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

**`createClient()` / `NetronClient` non dispone di alcuna opzione middleware.**
L'API di alto livello `createClient()` / `NetronClient` non espone **alcuna**
opzione per i middleware. Per registrare dei middleware, istanzia direttamente un
`HttpClient` o `WebSocketClient` e usa `.use(...)` (oppure
l'opzione `middleware` per la pipeline mostrata sopra).

## Middleware integrati {#built-in-middleware}

La maggior parte delle factory può essere importata dalla root del pacchetto
(`@omnitron-dev/netron-browser`). I due helper **per gli errori** di
autenticazione risiedono esclusivamente nel subpath `/middleware` — come
indicato nelle rispettive sezioni.

### `createAuthMiddleware` {#createauthmiddleware}

Allega il token di autenticazione alle richieste in uscita nella fase
**pre-request**. `tokenProvider` è obbligatorio; tutto il resto è opzionale.
È possibile fornire una strategia `transport` (`bearer` / `cookie` / `hybrid`)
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

| Opzione | Predefinito | Note |
| ------- | ----------- | ---- |
| `tokenProvider` | — | **Obbligatorio.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (sintetizzato) | Strategia `IClientTokenTransport`; cookie/hybrid impostano `credentials: 'include'` |
| `headerName` | `'Authorization'` | Legacy solo per bearer; ignorata quando viene fornito `transport` |
| `tokenPrefix` | `'Bearer '` | Legacy solo per bearer; ignorata quando viene fornito `transport` |
| `skipServices` | `[]` | Nomi dei servizi da saltare |
| `skipMethods` | `[]` | Coppie `service.method` da saltare |

Helper per i token provider:

- `SimpleTokenProvider(token | () => string | null)` — avvolge una
  stringa statica o una funzione getter.
- `StorageTokenProvider(storage, key)` — legge da
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importa dal **subpath `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Questi due helper non sono
> riesportati dalla root del pacchetto.

Un middleware nella fase **error** che gestisce i fallimenti di autenticazione:
su 401 verifica che `auth:revision` corrisponda ancora a `authClient.getSessionRevision()`
sia prima che dopo `refreshToken()` (così un 401 obsoleto di una sessione precedente
non cancella né ritenta mai in una sessione più recente) e segnala un nuovo tentativo.
Il trasporto HTTP reinvia la richiesta una sola volta soltanto quando il fallimento era un
envelope Titan 401 esplicito pre-RPC oppure l'invocazione riporta `idempotent: true`
(le risposte HTTP 401 vuote e gli errori RPC richiedono `idempotent: true`, mentre i
fallimenti in `POST_RESPONSE` non rieseguono mai una chiamata già confermata). 403
invoca `onAccessDenied` e 429 invoca `onRateLimited` (leggendo `error.details?.retryAfter`
in secondi o `ctx.response?.headers?.['retry-after']`, con valore predefinito di `60` s;
non si attiva su `503` e non legge `error.retryAfterMs`). Registralo nella fase `ERROR`.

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

| Opzione | Predefinito | Note |
| ------- | ----------- | ---- |
| `authClient` | — | **Obbligatorio.** `AuthenticationClient` usato per il refresh |
| `onSessionExpired` | — | Chiamata su 401 quando il refresh fallisce |
| `onAccessDenied` | — | Chiamata su 403 con `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Chiamata su 429 con `retryAfter` in secondi |
| `maxRetries` | `1` | Numero massimo di tentativi di refresh e nuovo invio |
| `retryStatusCodes` | `[401]` | Codici che attivano refresh+retry |
| `emitEvents` | `true` | Emette eventi sul client di autenticazione |

È disponibile anche una forma abbreviata:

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
`errorStatus(error)` (che ispeziona `TitanError.responseStatus` prima dello
stato `httpStatus` mappato), `isAuthError(error)` e `isRateLimitError(error)`
(`errorStatus` e `isAuthError` sono riesportati anche da
`@omnitron-dev/prism/netron`), oltre alle costanti dei nomi degli eventi
`AuthErrorEvents` emesse quando `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra nei log i metadati della richiesta e le risposte tramite un wrapper attorno a `next()` (`try { await
next(); } catch ...`). Poiché `PRE_REQUEST`, l'invio sul trasporto,
`POST_RESPONSE` ed `ERROR` vengono eseguiti come passaggi separati della pipeline,
registrarlo in `PRE_REQUEST` effettua il log prima della trasmissione (e non copre
la latenza del trasporto), intercettando solo gli errori sollevati dai middleware a
valle nello stesso passaggio — non legge mai `ctx.error`. Per registrare nei log i
fallimenti del trasporto o delle RPC in `MiddlewareStage.ERROR`, registra un
middleware di errore personalizzato che ispezioni direttamente `ctx.error`.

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

| Opzione | Predefinito | Note |
| ------- | ----------- | ---- |
| `logger` | `new ConsoleLogger()` | Qualsiasi `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Include `ctx.args` — da evitare in produzione |
| `logResponsePayload` | `false` | Include `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Elenchi di esclusione |

Sono inoltre esportati: l'interfaccia `Logger`, la classe `ConsoleLogger` e il tipo
`LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Misura l'esecuzione della fase middleware tramite l'API `performance`, registra i dati in un
collector e può segnalare le durate lente. Poiché l'esecuzione del trasporto avviene tra
i passaggi `PRE_REQUEST` e `POST_RESPONSE` anziché all'interno di `next()` in
`PRE_REQUEST`, usa `ctx.timing.start` in un handler `POST_RESPONSE` quando vuoi misurare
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

| Opzione | Predefinito | Note |
| ------- | ----------- | ---- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` fornito |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` per ogni chiamata |
| `slowThreshold` | — | Soglia in ms per la callback delle chiamate lente |
| `onSlowRequest` | console.warn | Chiamata quando `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Elenchi di esclusione |

Sono inoltre esportati: i tipi `MetricsCollector` / `PerformanceMetrics` e
`InMemoryMetricsCollector` (dalla root del pacchetto). Per osservare le voci
`performance.measure` emesse è disponibile anche `createPerformanceObserver(cb)`,
esportato esclusivamente dal subpath `/middleware`
(`@omnitron-dev/netron-browser/middleware`), non dalla root del pacchetto.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un helper in stile wrapper che normalizza gli errori sollevati all'interno di `try { return await next(); } catch (error)` in una struttura coerente `NormalizedError` e (opzionalmente) mappa i codici in messaggi rivolti all'utente.

:::warning{title="Solo per pipeline in stile wrapper"}
`createErrorTransformMiddleware` intercetta gli errori sollevati da `next()` e **non** legge `ctx.error`. Poiché `HttpClient` e `WebSocketClient` eseguono `MiddlewareStage.ERROR` come passaggio separato con `ctx.error` già popolato (scartando gli errori sollevati dagli handler `ERROR` e risollevando l'errore di trasporto originale), registrare `createErrorTransformMiddleware` su `HttpClient` o `WebSocketClient` non ha alcun effetto (no-op). Su tali client, scrivi un handler `MiddlewareStage.ERROR` che legga direttamente `ctx.error` (ad esempio per inviare segnalazioni a Sentry) e chiama `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`.
:::

```typescript
import {
  defaultErrorTransformer,
  CommonErrorMessages,
  MiddlewareStage,
  type MiddlewareFunction,
} from '@omnitron-dev/netron-browser';

const reportNormalizedError: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    const normalized = defaultErrorTransformer(ctx.error, {
      service: ctx.service,
      method: ctx.method,
      transport: ctx.transport,
    });
    Sentry.captureException(normalized);
  }
  await next();
};

client.use(reportNormalizedError, { name: 'error-report', priority: 100 }, MiddlewareStage.ERROR);
```

| Opzione | Predefinito | Note |
| ------- | ----------- | ---- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Chiamata con l'errore normalizzato |
| `includeStack` | `true` | Include `error.stack` |
| `includeContext` | `true` | Include `service` / `method` |
| `errorMessages` | `{}` | Mappa di codice errore → messaggio |
| `skipServices` / `skipMethods` | `[]` | Elenchi di esclusione |

Sono inoltre esportati: `defaultErrorTransformer`, `CommonErrorMessages`
e le guard `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware pre-request per l'autenticazione in modalità cookie (T#176). Legge il
cookie CSRF e lo ripete nell'header `X-CSRF-Token`
(double-submit). Non esegue alcuna operazione fuori dal browser o prima che il cookie
venga impostato.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opzione | Predefinito | Note |
| ------- | ----------- | ---- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF da leggere |
| `headerName` | `'X-CSRF-Token'` | Header in cui ripeterlo |
| `skipMethods` | `[]` | Coppie `service.method` esentate dal server |

Registralo insieme a `createAuthMiddleware` quando utilizzi il trasporto del token
tramite cookie; la modalità bearer non ne ha bisogno.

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

**Salta il trasporto su un cache hit** (imposta `skipRemaining` e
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

**Limita a servizi/metodi specifici** tramite configurazione (`methods` confronta il
nome semplice del metodo `ctx.method`, non `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Regole di ordinamento {#ordering-rules}

All'interno di una fase, i middleware con `priority` inferiore vengono eseguiti per primi (valore predefinito `100`). I middleware con ambito a livello di servizio e di metodo vengono uniti ai middleware globali e l'intero insieme viene riordinato per priorità. Un ordinamento tipico:

| Fase | Priorità | Middleware | Motivo |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Allega il token prima del trasporto |
| pre-request | 20 | CSRF | Allega l'header CSRF (modalità cookie) |
| pre-request | 30 | Timing (avvio) | Delimita la chiamata |
| pre-request | 50 | Tenant / contesto | Altri attributi della richiesta |
| post-response | 30 | Logging | Log finale |
| post-response | 50 | Timing (registrazione) | Registra la latenza |
| error | 10 | Gestore errori Auth | Aggiorna e riprova su 401 |
| error | 100 | Trasformazione errori | Normalizza l'errore sollevato |
| error | 200 | Sentry | Segnala, poi rilancia l'errore |

## Cosa non è un middleware {#not-middleware}

Alcune funzionalità che *sembrano* middleware sono configurate altrove in questo pacchetto — non cercare factory di middleware per esse.

### Retry — un'opzione di `HttpClient` {#retry--an-httpclient-option}

Il retry delle richieste **non** è un middleware. È un'opzione integrata di `HttpClient`: imposta `retry: true` e `maxRetries`, e contrassegna ogni chiamata ripetibile con `{ idempotent: true }` (`HttpClient` non ripete mai automaticamente un'invocazione non idempotente). `HttpClient` ritenta **solo gli errori di `fetch()` a livello di rete** con backoff esponenziale (`Math.min(2 ** attempt * 1000, 30_000)` ms); non ripete le risposte HTTP `429`/`503` né legge `retryAfterMs`. Per il retry basato sullo stato `429`/`503` e le soglie minime di `Retry-After` (`retryAfterMs`), utilizza l'interfaccia HTTP fluente (`RetryManager` / `.retry({ ... })`) illustrata di seguito.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Consulta [Client browser](./browser.md) per l'elenco completo delle opzioni del client.

### Circuit-breaking e caching — l'interfaccia HTTP fluente {#circuit-breaking--caching--the-fluent-http-interface}

Il circuit-breaking e il caching delle risposte risiedono nell'**interfaccia HTTP fluente avanzata** (`HttpRemotePeer` / `FluentInterface`, la stessa superficie di `@omnitron-dev/netron-http-core`), non nella pipeline dei middleware:

- **Caching** — `HttpCacheManager`, `CacheOptions` (e il builder fluente per singola chiamata `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Retry fluente** — `RetryOptions` con un campo `attempts` (ad es. `.retry({ attempts: 3 })`). Nota che questo campo `attempts` appartiene all'opzione di retry *fluente* — non è collegato alle opzioni `retry`/`maxRetries` di `HttpClient` viste sopra, e non esiste alcun middleware di retry.

Questi elementi vengono esportati dalla root del pacchetto per un utilizzo avanzato (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Sono documentati insieme all'interfaccia fluente, non qui.

## Best practice {#best-practices}

- **Esegui sempre `await next()`.** L'esecuzione fire-and-forget compromette l'ordinamento e fa perdere la risposta o l'errore.
- **Inizializza `ctx.request.headers` prima di scrivere.** Entrambi possono essere `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Osserva `ctx.error` in `MiddlewareStage.ERROR` senza aspettarti una sostituzione.** `HttpClient` e `WebSocketClient` scartano gli errori sollevati dai middleware `ERROR` e rilanciano l'errore di trasporto originale al termine della fase.
- **Assegna un nome ai tuoi middleware.** `config.name` compare nelle metriche per singolo middleware della pipeline (`getMetrics()`).
- **Non registrare i payload nei log in produzione.** Mantieni disattivato `logRequestPayload`, oppure usa `skipServices` / `skipMethods` per le chiamate sensibili.

## Vedi anche {#see-also}

- [Client browser](./browser.md) — opzioni di `HttpClient`, incluse `retry` / `maxRetries`
- [Autenticazione](./auth.md) — `AuthenticationClient`, trasporti di token, modalità cookie
- [Gestione degli errori](./errors.md) — tipi e codici di errore
- [Trasporti](./transports.md) — ciò che i middleware incapsulano
