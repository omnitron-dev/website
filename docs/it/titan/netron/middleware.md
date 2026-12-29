---
sidebar_position: 3
id: "it/titan/netron/middleware"
slug: "/it/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Wrapping per singola chiamata per aspetti trasversali."
locale: "it"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# Middleware RPC {#rpc-middleware}

Il middleware RPC avvolge le chiamate Netron su HTTP. Viene eseguito lato server,
attorno al dispatch. Usalo per gli aspetti trasversali che si applicano in modo
uniforme: controlli di autenticazione, rate limiting, tracing, logging e metriche.

Il middleware è **una funzionalità del trasporto HTTP**. La pipeline risiede in
`netron/transport/http/middleware/` e la superficie reale è la classe
`MiddlewarePipeline` (`MiddlewarePipeline` in `netron/transport/http/middleware/pipeline.ts`): non esiste
alcuna interfaccia `INetronMiddleware` né alcun metodo `netron.use()`. I trasporti
persistenti (WebSocket / TCP / Unix) **non** istanziano questa pipeline. Al
momento del dispatch del pacchetto invocano la stessa funzione di autorizzazione
dell'invocazione utilizzata dal middleware di autenticazione HTTP: ACL registrate,
requisiti dichiarati del metodo e default-deny opzionale. Il wrapper di invocazione
riceve il contesto di autorità risultante. Pertanto, i pattern descritti in questa
pagina si applicano quando il servizio è esposto su HTTP. (Il tipo di *contesto*
indipendente dal trasporto usato di seguito, `NetronMiddlewareContext`, è definito
una sola volta in `NetronMiddlewareContext` in `netron/transport/http/middleware/types.ts` e
riutilizzato dall'estensione specifica per HTTP.)

> Non confonderlo con il **middleware DI**, che avvolge la risoluzione del
> container. Consulta [Middleware DI](../di/middleware.md) per approfondire la
> distinzione.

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

`ctx` (`NetronMiddlewareContext`) trasporta:

- `peer` — il `LocalPeer | RemotePeer` che gestisce la chiamata.
- `serviceName` / `methodName` — il servizio e il metodo invocati.
- `input` — l'input della chiamata; `result` — il valore di ritorno (impostato attorno a `next()`).
- `error` — impostato se il dispatch ha sollevato un'eccezione.
- `metadata` — una `Map<string, unknown>` per i dati della singola chiamata;
  qui risiedono il contesto di autenticazione e l'header di autorizzazione
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — imposta a `true` per interrompere in anticipo il resto dello stage.

Il tipo specifico per HTTP `HttpMiddlewareContext` lo estende con `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca il middleware successivo (o il dispatch). Restituisce
`Promise<void>` — non c'è alcun risultato da restituire; leggi o scrivi
invece `ctx.result`.

## Registrazione del middleware {#registering-middleware}

Il middleware viene registrato sulla `MiddlewarePipeline` del server HTTP
(`httpServer.globalPipeline`), non su `Netron`. La pipeline espone:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Ogni registrazione accetta una `MiddlewareConfig` opzionale
(`{ name, priority?, condition?, onError?, services?, methods? }`) e
un `MiddlewareStage`. In pratica il server HTTP configura automaticamente i propri
valori predefiniti (request-id, estrazione del token, `NetronAuthMiddleware`);
il codice di bootstrap dell'applicazione aggiunge i middleware personalizzati nel
punto in cui costruisce il trasporto.

## Stage e ordine di esecuzione {#stages-and-order}

La pipeline viene eseguita in cinque **stage** (`MiddlewareStage`), e all'interno
di ciascuno stage i middleware sono ordinati per `priority` (i valori più bassi
vengono eseguiti per primi, predefinito `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — il primo in assoluto; il server HTTP registra qui
  l'ID richiesta e l'estrazione del token.
- **`PRE_INVOKE`** — prima dell'esecuzione del metodo; qui vanno
  autenticazione/autorizzazione (`NetronAuthMiddleware`), rate limiting e validazione.
- **`POST_INVOKE` / `POST_PROCESS`** — dopo il dispatch; formattazione della
  risposta, compressione, logging.
- **`ERROR`** — eseguito quando uno stage solleva un'eccezione.

Posiziona i controlli meno costosi prima di quelli più onerosi (ad esempio il
controllo del rate limit prima di un parsing pesante) assegnando loro una
`priority` inferiore.

## Un middleware personalizzato — misurazione dei tempi {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan include anche factory di middleware pronte all'uso su `NetronBuiltinMiddleware`
e `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Helper middleware pronti all'uso |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (più gli alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Policy per singolo metodo tramite decoratori {#per-method-policy-via-decorators}

I decoratori di metodo (`@Auth`, `@RateLimit`, `@Cache`) provenienti da
`@omnitron-dev/titan/decorators` **non** sono classi middleware — applicano
metadati `reflect-metadata` sul metodo (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (e `@Public({ auth })`)** È applicato automaticamente dal middleware di
  autenticazione HTTP di Netron e dal percorso di dispatch inline su WebSocket / TCP / Unix.
- **`@RateLimit` e `@Cache` da `@omnitron-dev/titan/decorators`** allegano solo
  metadati nella versione `v0.4.43` — il dispatcher di Netron **non** li applica
  automaticamente. Per il rate limiting per singolo metodo, usa `@RateLimit` da
  [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) oppure
  `BuiltInPolicies.rateLimit` all'interno di `@Auth({ policies })`; per i budget
  di richieste a livello di listener, configura `TransportRequestLimiter` /
  `options.rateLimit` sul server di trasporto.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

La policy di autorizzazione può anche essere espressa inline direttamente su `@Public`
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Limitare il middleware a metodi specifici {#scoping-middleware-to-specific-methods}

Non esiste alcun decoratore `@Skip`. Per limitare (o escludere) un middleware,
usa i filtri di registrazione su `MiddlewareConfig` — `services` /
`methods` (lista di stringhe o `RegExp`) e `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Il middleware di autenticazione integrato (`createAuthMiddleware` /
`NetronAuthMiddleware`) accetta inoltre le opzioni
`skipServices` / `skipMethods` (`AuthMiddlewareOptions`), e qualsiasi
middleware può impostare `ctx.skipRemaining` per interrompere in anticipo il
resto del proprio stage (rispettato dalla pipeline tramite `ctx.skipRemaining` in
`MiddlewarePipeline`).

## Modificare la richiesta {#modifying-the-request}

Un middleware può modificare `ctx.input` prima di chiamare `next()` — ad
esempio per normalizzare l'input o iniettare dati derivati:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Applica queste modifiche con parsimonia. La validazione per singolo metodo è più
adatta alle regole sui contenuti; il middleware dovrebbe occuparsi delle
trasformazioni trasversali (normalizzazione, trimming, conversione in forma canonica).

## Modificare la risposta {#modifying-the-response}

`next()` esegue il dispatch e popola `ctx.result`; puoi trasformarlo successivamente:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Utile per wrapper di risposta, aggiunta della versione o oscuramento di dati sensibili.

## Intercettazione degli errori {#error-interception}

Gli errori di dispatch emergono come eccezioni sollevate da `next()` (e vengono
inoltre impostati su `ctx.error`). Pattern comune:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Evita di sopprimere gli errori. Gli errori nascosti dal middleware diventano
fallimenti silenziosi; il client riceve una risposta positiva priva di un
risultato reale.

## Anti-pattern {#anti-patterns}

- **Chiamare `next()` più di una volta.** Il risultato è indefinito.
  Alcuni middleware nella catena verranno eseguiti due volte; il client potrebbe
  ricevere due risposte o una risposta malformata.
- **Saltare `next()` in base a una condizione.** Se bypassi il metodo, devi
  produrre un valore di ritorno. Il bypass è il pattern corretto per i
  middleware di caching (restituire un valore in cache); per le guardie,
  solleva invece un errore.
- **Operazioni asincrone di lunga durata.** Ogni middleware prolunga la durata
  della chiamata. Mantieni i middleware rapidi oppure esegui il lavoro in modo
  asincrono dopo il ritorno di `next()` (ad esempio il logging asincrono).
- **Condividere stato tra middleware tramite variabili globali.** Usa
  `ctx.metadata` — è specifico per la singola chiamata e isolato.
