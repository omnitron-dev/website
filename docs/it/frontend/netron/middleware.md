---
sidebar_position: 5
id: "it/frontend/netron/middleware"
slug: "/it/docs/frontend/netron/middleware"
title: "I middleware"
description: "Pipeline di middleware a tre fasi, middleware integrati e middleware personalizzati."
locale: "it"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# I middleware {#middleware}

La pipeline di middleware viene eseguita attorno a ogni invocazione RPC —
autenticazione, logging, misurazione dei tempi, trasformazione degli errori, CSRF, hook personalizzati.
Tre fasi, ordinate per priorità all'interno di ciascuna.

I middleware in `@omnitron-dev/netron-browser` sono **funzioni
factory che restituiscono una `MiddlewareFunction`** — non esistono
classi middleware. Vanno registrati su un `HttpClient` o su un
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

| Fase | Costante | Quando viene eseguita | Casi d'uso tipici |
| ---- | -------- | --------------------- | ----------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Prima della chiamata di trasporto | Allegare l'header di autenticazione, allegare il token CSRF, avviare il cronometro |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Dopo una chiamata di trasporto riuscita | Registrare/misurare la risposta, leggere gli header di risposta |
| `error` | `MiddlewareStage.ERROR` | Dopo che il trasporto ha lanciato un errore | Refresh del token e nuovo tentativo (auth), trasformazione degli errori |

All'interno di una fase, una `priority` più bassa viene eseguita per prima (valore predefinito `100`). La
fase di errore esegue i middleware di errore; sul trasporto HTTP, un
middleware che segnala un nuovo tentativo di autenticazione attiva esattamente **un**
nuovo invio della richiesta (vedi
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Retry, caching e circuit breaking **non** sono middleware in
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

La configurazione per singolo middleware (`MiddlewareConfig`, tutta opzionale tranne
`name`):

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

In alternativa, puoi costruire una pipeline in anticipo e passarla come opzione. L'opzione `middleware`
è una **singola** istanza di `IMiddlewareManager` (un'istanza di `MiddlewarePipeline`)
— **non un array**:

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

**`createClient()` / `NetronClient` non ha un'opzione `middleware`.** L'API
di alto livello `createClient()` / `NetronClient` **non** espone alcuna
opzione `middleware`. Per registrare dei middleware, istanzia direttamente un
`HttpClient` o un `WebSocketClient` e usa `.use(...)` (oppure
l'opzione `middleware` della pipeline vista sopra).

## Middleware integrati {#built-in-middleware}

La maggior parte delle factory può essere importata dalla root del pacchetto
(`@omnitron-dev/netron-browser`). I due helper per gli **errori** di autenticazione
risiedono solo nel sottopercorso `/middleware` — sono indicati direttamente nelle rispettive sezioni.

### `createAuthMiddleware` {#createauthmiddleware}

Allega il token di autenticazione alle richieste in uscita nella fase
**pre-request**. `tokenProvider` è obbligatorio; tutto il resto è opzionale.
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
| `headerName` | `'Authorization'` | Legacy solo per bearer; ignorato quando viene fornito `transport` |
| `tokenPrefix` | `'Bearer '` | Legacy solo per bearer; ignorato quando viene fornito `transport` |
| `skipServices` | `[]` | Nomi dei servizi da escludere |
| `skipMethods` | `[]` | Coppie `service.method` da escludere |

Helper per il provider di token:

- `SimpleTokenProvider(token | () => string | null)` — incapsula una
  stringa statica o una funzione getter.
- `StorageTokenProvider(storage, key)` — legge da
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importa dal **sottopercorso `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Questi due helper non
> sono riesportati dalla root del pacchetto.

Un middleware della fase **error** che gestisce i fallimenti di autenticazione: su 401
esegue il refresh del token tramite `AuthenticationClient` e segnala
un nuovo tentativo (il trasporto HTTP reinvia la richiesta una volta); 403 e 429 vengono esposti
tramite callback. Registralo nella fase `ERROR`.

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
| `authClient` | — | **Obbligatorio.** `AuthenticationClient` utilizzato per il refresh |
| `onSessionExpired` | — | Invocato su 401 quando il refresh fallisce |
| `onAccessDenied` | — | Invocato su 403 con `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Invocato su 429 con `retryAfter` in secondi |
| `maxRetries` | `1` | Numero massimo di tentativi di refresh e nuovo invio |
| `retryStatusCodes` | `[401]` | Codici di stato che attivano refresh + nuovo tentativo |
| `emitEvents` | `true` | Emette eventi sul client di autenticazione |

Esiste anche una scorciatoia:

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

Il sottopercorso `/middleware` esporta inoltre gli helper di classificazione
`errorStatus(error)`, `isAuthError(error)` e `isRateLimitError(error)`
(`errorStatus` e `isAuthError` sono riesportati anche da
`@omnitron-dev/prism/netron`), oltre alle costanti dei nomi degli eventi `AuthErrorEvents`
emessi quando `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra richieste, risposte ed errori. Avvolge tutte e tre le fasi
attorno a `next()`.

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

Esportati anche: l'interfaccia `Logger`, la classe `ConsoleLogger` e il
tipo `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Misura la durata della chiamata tramite l'API `performance`, la registra in un
collector e può segnalare le chiamate lente.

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
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` è fornito |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` per ogni chiamata |
| `slowThreshold` | — | Soglia in ms per il callback delle chiamate lente |
| `onSlowRequest` | console.warn | Invocato quando `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Liste di esclusione |

Esportati anche: i tipi `MetricsCollector` / `PerformanceMetrics` e
`InMemoryMetricsCollector` (dalla root del pacchetto). Per osservare le voci
`performance.measure` emesse esiste anche `createPerformanceObserver(cb)`,
che è esportato solo dal sottopercorso `/middleware`
(`@omnitron-dev/netron-browser/middleware`), non dalla root del pacchetto.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un middleware della fase **error** che normalizza gli errori lanciati in una
struttura `NormalizedError` coerente e (opzionalmente) mappa i codici su
messaggi leggibili dall'utente.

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

| Opzione | Valore predefinito | Note |
| ------- | ------------------ | ---- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Invocato con l'errore normalizzato |
| `includeStack` | `true` | Include `error.stack` |
| `includeContext` | `true` | Include `service` / `method` |
| `errorMessages` | `{}` | Mappa da codice errore → messaggio |
| `skipServices` / `skipMethods` | `[]` | Liste di esclusione |

Esportati anche: `defaultErrorTransformer`, `CommonErrorMessages`
e i type guard `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware pre-request per l'autenticazione in modalità cookie (T#176). Legge il
cookie CSRF e lo replica nell'header `X-CSRF-Token`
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

| Opzione | Valore predefinito | Note |
| ------- | ------------------ | ---- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF da leggere |
| `headerName` | `'X-CSRF-Token'` | Header in cui replicarlo |
| `skipMethods` | `[]` | Coppie `service.method` esentate dal server |

Registralo insieme a `createAuthMiddleware` quando usi il
trasporto dei token basato su cookie; in modalità bearer non è necessario.

## Middleware personalizzati {#custom-middleware}

Qualsiasi funzione `(ctx, next)` è valida. Leggi o scrivi `ctx.request.headers`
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

**Saltare il trasporto in caso di cache hit** (imposta `skipRemaining` e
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

**Tagging degli errori per Sentry** (registra nella fase `ERROR`):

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

**Limitare a servizi o metodi specifici** tramite configurazione:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Regole di ordinamento {#ordering-rules}

All'interno di una fase, una `priority` più bassa viene eseguita per prima (valore predefinito `100`).
I middleware con ambito di servizio e di metodo vengono uniti ai middleware
globali e l'intero insieme viene riordinato per priorità. Un ordinamento
tipico:

| Fase | Priorità | Middleware | Motivo |
| ---- | -------- | ---------- | ------ |
| pre-request | 10 | Auth | Allega il token prima del trasporto |
| pre-request | 20 | CSRF | Allega l'header CSRF (modalità cookie) |
| pre-request | 30 | Timing (avvio) | Misura la chiamata dall'inizio |
| pre-request | 50 | Tenant / context | Altri attributi della richiesta |
| post-response | 30 | Logging | Log finale |
| post-response | 50 | Timing (registrazione) | Registra la latenza |
| error | 10 | Gestore errori Auth | Refresh + nuovo tentativo su 401 |
| error | 100 | Trasformazione errori | Normalizza l'errore lanciato |
| error | 200 | Sentry | Segnala, poi rilancia l'errore |

## Cosa non è un middleware {#not-middleware}

Alcune funzionalità che *sembrano* middleware si configurano
altrove in questo pacchetto — non cercare factory di middleware
per gestirle.

### Retry — un'opzione di `HttpClient` {#retry--an-httpclient-option}

Il retry delle richieste **non** è un middleware. È un'opzione integrata di
`HttpClient`: imposta `retry: true` e `maxRetries`. Il backoff
è esponenziale (`2^n × 1000ms`) e si applica **solo al trasporto
HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Vedi [Client browser](./browser.md) per l'elenco completo delle opzioni del client.

### Circuit breaking e caching — l'interfaccia HTTP fluida {#circuit-breaking--caching--the-fluent-http-interface}

Il circuit breaking e il caching delle risposte risiedono nell'**interfaccia
HTTP fluida avanzata** (`HttpRemotePeer` / `FluentInterface`,
la stessa superficie di `@omnitron-dev/netron-http-core`), non nella
pipeline dei middleware:

- **Caching** — `HttpCacheManager`, `CacheOptions` (e il
  builder fluido per singola chiamata `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Retry fluido** — `RetryOptions` con un campo `attempts`
  (es. `.retry({ attempts: 3 })`). Nota che questo campo `attempts` è
  l'opzione di retry *fluida* — non è collegato alle opzioni
  `retry`/`maxRetries` di `HttpClient` viste sopra, e non esiste
  alcun middleware di retry.

Questi elementi sono esportati dalla root del pacchetto per un uso avanzato
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Sono
documentati insieme all'interfaccia fluida, non qui.

## Buone pratiche {#best-practices}

- **Usa sempre `await next()`.** Chiamare `next()` senza `await` altera l'ordine di esecuzione e
  fa perdere la risposta o l'errore.
- **Inizializza `ctx.request.headers` prima di scriverci.** Entrambi possono essere
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Rilancia l'errore nei middleware di errore**, a meno che tu non riesca effettivamente a recuperarlo —
  sopprimere l'errore nasconde i guasti.
- **Assegna un nome ai tuoi middleware.** `config.name` compare nelle
  metriche per singolo middleware della pipeline (`getMetrics()`).
- **Non registrare i payload nei log in produzione.** Mantieni `logRequestPayload`
  disattivato oppure usa `skipServices` / `skipMethods` per le chiamate sensibili.

## Vedi anche {#see-also}

- [Client browser](./browser.md) — opzioni di `HttpClient`, incluse `retry` / `maxRetries`
- [Autenticazione](./auth.md) — `AuthenticationClient`, trasporti dei token, modalità cookie
- [Gestione degli errori](./errors.md) — tipi e codici di errore
- [Trasporti](./transports.md) — ciò che i middleware avvolgono
