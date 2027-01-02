---
sidebar_position: 3
id: "it/titan/netron/middleware"
slug: "/it/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Wrapping per singola chiamata per aspetti trasversali."
locale: "it"
canonicalId: "titan/netron/middleware"
canonicalSha256: "26a1d039a205535d"
---

# Middleware RPC {#rpc-middleware}

I middleware RPC incapsulano le chiamate Netron su HTTP. Vengono eseguiti lato server,
attorno al dispatch. Usali per aspetti trasversali che si applicano
in modo uniforme: controlli di autenticazione, rate limiting, tracing, logging e metriche.

I middleware sono **una funzionalità del trasporto HTTP**. La pipeline si trova in
`netron/transport/http/middleware/` e la superficie effettiva è la classe
`MiddlewarePipeline` (`MiddlewarePipeline` in `netron/transport/http/middleware/pipeline.ts`) — non esiste alcuna
interfaccia `INetronMiddleware` né un metodo `netron.use()`. I trasporti
persistenti (WebSocket / TCP / Unix) **non** istanziano
questa pipeline: al momento del dispatch del pacchetto richiamano la stessa funzione di autorizzazione
dell'invocazione utilizzata dal middleware di autenticazione HTTP, basata su ACL registrate,
requisiti dichiarati dal metodo e default-deny opzionale. Il wrapper di invocazione riceve
il contesto di autorità risultante. Pertanto, i pattern descritti in questa pagina si applicano quando il servizio viene esposto
su HTTP. (Il tipo di *contesto* indipendente dal trasporto usato di seguito,
`NetronMiddlewareContext`, è definito una sola volta come
`NetronMiddlewareContext` in `netron/transport/http/middleware/types.ts` e riutilizzato dall'estensione specifica per HTTP.)

> Non confonderli con i **middleware DI**, che incapsulano la risoluzione del
> container. Consulta [Middleware DI](../di/middleware.md) per approfondire la
> differenza.

## La funzione middleware {#the-middleware-function}

Un middleware è una semplice funzione, non una classe con `handle()`:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) contiene:

- `peer` — il `LocalPeer | RemotePeer` che gestisce la chiamata.
- `serviceName` / `methodName` — il servizio e il metodo invocati.
- `input` — l'input della chiamata; `result` — il valore restituito (impostato attorno a `next()`).
- `error` — impostato se il dispatch ha sollevato un'eccezione.
- `metadata` — una `Map<string, unknown>` per i dati della singola chiamata; il contesto di
  autenticazione e l'header di autorizzazione risiedono qui
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `AbortSignal` opzionale e scadenza locale dell'invocazione basata su `performance.now()`
  condivisa con `getCurrentInvocationContext()`.
- `skipRemaining` — imposta `true` per cortocircuitare il resto della fase.

Il tipo specifico per HTTP `HttpMiddlewareContext` estende questo contesto con `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca soltanto il middleware successivo all'interno della **stessa fase** —
`HttpServer` esegue `PRE_PROCESS`, `PRE_INVOKE`, il dispatch del metodo,
`POST_INVOKE`, `POST_PROCESS` ed `ERROR` come passaggi separati della pipeline, quindi
`next()` non incapsula mai il dispatch del metodo. Restituisce `Promise<void>` (per i payload delle risposte
HTTP, `HttpServer` serializza `(ctx as { output?: unknown }).output`,
non `ctx.result`).

## Registrazione dei middleware {#registering-middleware}

I middleware vengono registrati sulla `MiddlewarePipeline` del server HTTP
(`httpServer.globalPipeline`), non su `Netron`. La pipeline espone:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Ogni registrazione accetta una `MiddlewareConfig` opzionale
(`{ name, priority?, condition?, onError?, services?, methods? }`) e
un `MiddlewareStage`. In pratica il server HTTP collega i propri
middleware predefiniti (request-id, estrazione del token, `NetronAuthMiddleware`);
il codice di bootstrap dell'applicazione aggiunge i middleware personalizzati nel punto in cui costruisce il
trasporto.

## Fasi e ordine di esecuzione {#stages-and-order}

La pipeline viene eseguita in cinque **fasi** (`MiddlewareStage`) e, all'interno di ciascuna
fase, i middleware sono ordinati per `priority` (valori più bassi vengono eseguiti per primi, valore predefinito
`100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — fase iniziale; il server HTTP registra qui l'assegnazione del request-id
  e l'estrazione del token.
- **`PRE_INVOKE`** — prima dell'esecuzione del metodo; qui trovano posto autenticazione/autorizzazione
  (`NetronAuthMiddleware`), rate limiting e validazione.
- **`POST_INVOKE` / `POST_PROCESS`** — dopo il dispatch; formattazione della
  risposta, compressione, logging.
- **`ERROR`** — eseguito quando una fase solleva un'eccezione.

Esegui i controlli meno costosi prima di quelli più onerosi (ad esempio il controllo del rate-limit prima di un
parsing pesante) assegnando loro una `priority` inferiore.

## Un middleware personalizzato — misurazione dei tempi {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan fornisce inoltre factory di middleware pronte all'uso su `NetronBuiltinMiddleware`
e `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Helper middleware pronti all'uso |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (più gli alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Policy per singolo metodo tramite decoratori {#per-method-policy-via-decorators}

I decoratori di metodo (`@Auth`, `@RateLimit`, `@Cache`) di
`@omnitron-dev/titan/decorators` **non** sono classi middleware: applicano
metadati `reflect-metadata` sul metodo (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (e `@Public({ auth })`)** VIENE applicato automaticamente dal
  middleware di autenticazione HTTP di Netron e dal percorso di dispatch inline su WebSocket / TCP / Unix.
- **`@RateLimit` e `@Cache` di `@omnitron-dev/titan/decorators`** nella versione
  `v0.4.51` allegano soltanto i metadati — il dispatcher di Netron **non**
  li applica automaticamente. Per il rate limiting per singolo metodo, usa `@RateLimit`
  da [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) oppure
  `BuiltInPolicies.rateLimit` all'interno di `@Auth({ policies })`; per i budget di richieste
  a livello di listener, configura `TransportRequestLimiter` / `options.rateLimit` sul
  server di trasporto.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

La policy di autorizzazione può anche essere espressa direttamente inline su `@Public`
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Limitazione dei middleware a metodi specifici {#scoping-middleware-to-specific-methods}

Non esiste un decoratore `@Skip`. Per limitare (o escludere) un middleware, utilizza
i filtri di registrazione su `MiddlewareConfig` — `services` /
`methods` (elenco di stringhe o `RegExp`) e `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Anche il middleware di autenticazione integrato (`createAuthMiddleware` /
`NetronAuthMiddleware`) accetta le opzioni
`skipServices` / `skipMethods` (`AuthMiddlewareOptions`), e qualsiasi
middleware può impostare `ctx.skipRemaining` per cortocircuitare il resto della propria
fase (rispettato dalla pipeline tramite `ctx.skipRemaining` in `MiddlewarePipeline`).

## Modifica della richiesta {#modifying-the-request}

Nella versione `v0.4.51`, `HttpServer.invokeMethod` valida `message.input` dopo
`PRE_PROCESS` e `PRE_INVOKE`, sovrascrive `ctx.input` e passa il payload
validato all'handler del servizio — quindi modificare `ctx.input` in un middleware **non**
raggiunge il metodo del servizio. Per passare dati derivati per la singola richiesta lungo la
pipeline, allegali a `ctx.metadata`; per normalizzare o ripulire gli argomenti RPC,
applica uno schema Zod `.transform(...)` sul contratto oppure normalizza all'interno dell'handler:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Modifica della risposta {#modifying-the-response}

Registra i middleware di trasformazione della risposta in `MiddlewareStage.POST_INVOKE` (o
`POST_PROCESS`). `HttpServer` serializza `(ctx as { output?: unknown }).output`
nella risposta HTTP (non `ctx.result`):

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Utile per response envelope, marcatura della versione e redazione dei dati.

## Intercettazione degli errori {#error-interception}

Poiché `PRE_INVOKE` termina prima del dispatch, un blocco `try { await next(); } catch`
in `PRE_INVOKE` non intercetta le eccezioni sollevate dall'handler. `HttpServer` assegna invece
il `TitanError` catturato a `ctx.error` ed esegue `MiddlewareStage.ERROR` per
logging, metriche e alerting (la risposta HTTP viene comunque formattata a partire dal
`TitanError` originale catturato, quindi nella versione `v0.4.51` `MiddlewareStage.ERROR` osserva gli errori anziché
rimappare il corpo della risposta):

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Anti-pattern {#anti-patterns}

- **Chiamare `next()` più di una volta.** Il risultato è indefinito.
  Alcuni middleware nella catena verrebbero eseguiti due volte; il client potrebbe ricevere
  due risposte o una risposta malformata.
- **Saltare `next()` in base a una condizione.** Se bypassi il
  metodo, devi produrre un valore di ritorno. Il bypass è il pattern corretto
  per i middleware di caching (restituiscono un valore dalla cache); per i
  guard, invece, solleva un errore.
- **Operazioni asincrone di lunga durata.** Ogni middleware prolunga la
  durata della chiamata. Mantieni i middleware rapidi oppure eseguili in modo asincrono dopo il
  ritorno di `next()` (ad es. logging asincrono).
- **Condividere stato tra middleware tramite variabili globali.** Usa
  `ctx.metadata` — è isolato e specifico per la singola chiamata.
