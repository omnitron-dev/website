---
sidebar_position: 5
id: "it/frontend/netron/middleware"
slug: "/it/docs/frontend/netron/middleware"
title: "I middleware"
description: "Pipeline middleware a tre fasi, componenti integrati e middleware personalizzati."
locale: "it"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "924548cf75b1793b"
---

# I middleware {#middleware}

La pipeline dei middleware viene eseguita attorno a ogni invocazione RPC: autenticazione, logging, misurazione dei tempi, trasformazione degli errori, CSRF e hook personalizzati. Tre fasi, ciascuna ordinata per priorità.

I middleware in `@omnitron-dev/netron-browser` sono **funzioni factory che restituiscono una `MiddlewareFunction`**: non esistono classi middleware. Vanno registrati su un `HttpClient` o un `WebSocketClient` (non su `NetronClient`; vedi [Registrazione dei middleware](#registering-middleware)).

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
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Dopo una chiamata di trasporto riuscita | Registrare/misurare la risposta, leggere gli header di risposta |
| `error` | `MiddlewareStage.ERROR` | Dopo un'eccezione del trasporto | Refresh del token e nuovo tentativo (auth), trasformare gli errori |

All'interno di una fase, i valori di `priority` più bassi vengono eseguiti per primi (valore predefinito `100`). La fase di errore esegue i middleware di gestione degli errori; sul trasporto HTTP, un middleware che segnala un nuovo tentativo di autenticazione attiva esattamente **un** reinvio della richiesta (vedi [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Retry, caching e circuit-breaking **non** sono middleware in questo pacchetto: vedi [Cosa non è un middleware](#not-middleware).

## Struttura di un middleware {#middleware-shape}

Un middleware è una semplice funzione: `(ctx, next) => …`. Chiama `await next()` per eseguire il resto della catena.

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

La configurazione per singolo middleware (`MiddlewareConfig`, tutta opzionale tranne `name`):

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

`client.use(middleware, config?, stage?)` registra un middleware e restituisce `this` (concatenabile). Disponibile su `HttpClient` e `WebSocketClient`. Il valore predefinito di `stage` è `MiddlewareStage.PRE_REQUEST`.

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

In alternativa, puoi costruire una pipeline in anticipo e passarla al client. L'opzione `middleware` accetta una **singola** istanza di `IMiddlewareManager` (un'istanza di `MiddlewarePipeline`), **non un array**:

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

**`createClient()` / `NetronClient` non dispone dell'opzione `middleware`.** L'API di alto livello `createClient()` / `NetronClient` **non** espone alcuna opzione per i middleware. Per registrarli, istanzia direttamente un `HttpClient` o un `WebSocketClient` e usa `.use(...)` (oppure l'opzione `middleware` con la pipeline vista sopra).

## Middleware integrati {#built-in-middleware}

La maggior parte delle funzioni factory è importabile dalla root del pacchetto (`@omnitron-dev/netron-browser`). I due helper per gli **errori** di autenticazione risiedono esclusivamente nel subpath `/middleware`, come segnalato di seguito.

### `createAuthMiddleware` {#createauthmiddleware}

Allega il token di autenticazione alle richieste in uscita nella fase **pre-request**. `tokenProvider` è obbligatorio; tutto il resto è opzionale. È possibile fornire una strategia `transport` (bearer / cookie / hybrid) per la modalità cookie T#176; se omessa, viene sintetizzato un trasporto bearer a partire dalle opzioni legacy `headerName` / `tokenPrefix`.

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
| `headerName` | `'Authorization'` | Solo per modalità bearer legacy; ignorato quando `transport` è specificato |
| `tokenPrefix` | `'Bearer '` | Solo per modalità bearer legacy; ignorato quando `transport` è specificato |
| `skipServices` | `[]` | Nomi dei servizi da escludere |
| `skipMethods` | `[]` | Coppie `service.method` da escludere |

Helper per i provider di token:

- `SimpleTokenProvider(token | () => string | null)` — incapsula una stringa statica o una funzione getter.
- `StorageTokenProvider(storage, key)` — legge da `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importa dal **subpath `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Questi due helper non vengono riesportati dalla root del pacchetto.

Un middleware per la fase **error** che gestisce gli errori di autenticazione: su 401 aggiorna il token tramite `AuthenticationClient` e segnala un nuovo tentativo (il trasporto HTTP reinvia la richiesta una volta); i codici 403 e 429 vengono esposti tramite callback. Va registrato nella fase `ERROR`.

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
| `onSessionExpired` | — | Chiamato su 401 quando il refresh fallisce |
| `onAccessDenied` | — | Chiamato su 403 con `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Chiamato su 429 con `retryAfter` in secondi |
| `maxRetries` | `1` | Numero massimo di tentativi di refresh e nuovo invio |
| `retryStatusCodes` | `[401]` | Codici che attivano refresh e nuovo tentativo |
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

Il subpath `/middleware` esporta anche gli helper di classificazione `isAuthError(error)` e `isRateLimitError(error)`, oltre alle costanti dei nomi degli eventi `AuthErrorEvents` emessi quando `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra richieste, risposte ed errori. Avvolge tutte e tre le fasi attorno a `next()`.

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
| `skipServices` / `skipMethods` | `[]` | Liste di esclusione |

Vengono esportati anche l'interfaccia `Logger`, la classe `ConsoleLogger` e il tipo `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Misura la durata della chiamata tramite l'API `performance`, la registra in un collector e può segnalare le chiamate lente.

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
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` per chiamata |
| `slowThreshold` | — | Soglia in ms per la callback delle chiamate lente |
| `onSlowRequest` | console.warn | Chiamato quando `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Liste di esclusione |

Vengono esportati anche i tipi `MetricsCollector` / `PerformanceMetrics` e la classe `InMemoryMetricsCollector` (dalla root del pacchetto). Per osservare le voci `performance.measure` emesse è disponibile anche `createPerformanceObserver(cb)`, esportato esclusivamente dal subpath `/middleware` (`@omnitron-dev/netron-browser/middleware`), non dalla root del pacchetto.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un middleware per la fase **error** che normalizza gli errori sollevati in una struttura coerente `NormalizedError` e (opzionalmente) mappa i codici su messaggi destinati all'utente.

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

| Opzione | Predefinito | Note |
| ------- | ----------- | ---- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Chiamato con l'errore normalizzato |
| `includeStack` | `true` | Include `error.stack` |
| `includeContext` | `true` | Include `service` / `method` |
| `errorMessages` | `{}` | Mappa codice di errore → messaggio |
| `skipServices` / `skipMethods` | `[]` | Liste di esclusione |

Vengono esportati anche `defaultErrorTransformer`, `CommonErrorMessages` e i type guard `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware pre-request per l'autenticazione in modalità cookie (T#176). Legge il cookie CSRF e lo replica nell'header `X-CSRF-Token` (double-submit). Non esegue alcuna operazione al di fuori del browser o prima che il cookie venga impostato.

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
| `headerName` | `'X-CSRF-Token'` | Header in cui replicarlo |
| `skipMethods` | `[]` | Coppie `service.method` esentate dal server |

Registralo insieme a `createAuthMiddleware` quando usi il trasporto token via cookie; la modalità bearer non ne ha bisogno.

## Middleware personalizzati {#custom-middleware}

Qualsiasi funzione `(ctx, next)` è valida. Leggi o modifica `ctx.request.headers` prima di `next()`; ispeziona `ctx.response` / `ctx.error` dopo.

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

**Saltare il trasporto in caso di cache hit** (imposta `skipRemaining` e popola `ctx.response`):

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

All'interno di una fase, i valori di `priority` più bassi vengono eseguiti per primi (valore predefinito `100`). I middleware limitati a servizi o metodi specifici vengono uniti a quelli globali e l'intero insieme viene riordinato per priorità. Un ordinamento tipico:

| Fase | Priorità | Middleware | Motivo |
| ---- | -------- | ---------- | ------ |
| pre-request | 10 | Auth | Allega il token prima del trasporto |
| pre-request | 20 | CSRF | Allega l'header CSRF (modalità cookie) |
| pre-request | 30 | Timing (inizio) | Delimita la chiamata |
| pre-request | 50 | Tenant / contesto | Altri attributi della richiesta |
| post-response | 30 | Logging | Log finale |
| post-response | 50 | Timing (registrazione) | Registra la latenza |
| error | 10 | Gestore errori auth | Refresh + nuovo tentativo su 401 |
| error | 100 | Trasformazione errori | Normalizza l'errore sollevato |
| error | 200 | Sentry | Segnala l'errore, poi rilancia |

## Cosa non è un middleware {#not-middleware}

Alcune funzionalità che *sembrano* middleware vengono configurate altrove in questo pacchetto: non cercare funzioni factory middleware per gestirle.

### Retry — un'opzione di `HttpClient` {#retry--an-httpclient-option}

Il retry delle richieste **non** è un middleware. È un'opzione integrata di `HttpClient`: imposta `retry: true` e `maxRetries`. Il backoff è esponenziale (`2^n × 1000ms`) e si applica **esclusivamente al trasporto HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Vedi [Client browser](./browser.md) per l'elenco completo delle opzioni del client.

### Circuit-breaking e caching — l'interfaccia HTTP fluida {#circuit-breaking--caching--the-fluent-http-interface}

Circuit-breaking e caching delle risposte risiedono nell'**interfaccia HTTP fluida avanzata** (`HttpRemotePeer` / `FluentInterface`, la stessa interfaccia di `@omnitron-dev/netron-http-core`), non nella pipeline dei middleware:

- **Caching** — `HttpCacheManager`, `CacheOptions` (e il builder fluido per singola chiamata `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Retry fluido** — `RetryOptions` con il campo `attempts` (ad es. `.retry({ attempts: 3 })`). Nota che questo campo `attempts` è l'opzione di retry *fluida*: non è correlato alle opzioni `retry`/`maxRetries` di `HttpClient` viste sopra e non esiste alcun middleware di retry.

Questi simboli sono esportati dalla root del pacchetto per usi avanzati (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Sono documentati insieme all'interfaccia fluida, non qui.

## Best practice {#best-practices}

- **Usa sempre `await next()`.** L'esecuzione fire-and-forget compromette l'ordinamento e fa perdere la risposta o l'errore.
- **Inizializza `ctx.request.headers` prima di scrivere.** Entrambi potrebbero essere `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Rilancia l'errore nei middleware di errore**, a meno che tu non riesca effettivamente a gestirlo e recuperarlo: sopprimere l'errore nasconde i guasti.
- **Dai un nome al tuo middleware.** `config.name` compare nelle metriche per singolo middleware della pipeline (`getMetrics()`).
- **Non registrare i payload nei log in produzione.** Mantieni `logRequestPayload` disattivato oppure usa `skipServices` / `skipMethods` per le chiamate sensibili.

## Vedi anche {#see-also}

- [Client browser](./browser.md) — opzioni di `HttpClient`, inclusi `retry` / `maxRetries`
- [Autenticazione](./auth.md) — `AuthenticationClient`, trasporti dei token, modalità cookie
- [Gestione degli errori](./errors.md) — tipi e codici di errore
- [Trasporti](./transports.md) — ciò che i middleware incapsulano
