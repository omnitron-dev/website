---
sidebar_position: 3
id: "it/titan/netron/middleware"
slug: "/it/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Wrapping per singola chiamata per aspetti trasversali."
locale: "it"
canonicalId: "titan/netron/middleware"
canonicalSha256: "86e93258517c74f9"
---

# Middleware RPC {#rpc-middleware}

Il middleware RPC avvolge le chiamate Netron su HTTP. Viene eseguito sul lato
server, attorno al dispatch. Usalo per gli aspetti trasversali che si applicano
in modo uniforme: controlli di autenticazione, rate limiting, tracing, logging, metriche.

Il middleware è **una funzionalità del trasporto HTTP**. La pipeline risiede in
`netron/transport/http/middleware/` e l'API effettiva è la classe
`MiddlewarePipeline` (`MiddlewarePipeline` in `netron/transport/http/middleware/pipeline.ts`) — non esiste
alcuna interfaccia `INetronMiddleware` né alcun metodo `netron.use()`. I
trasporti persistenti (WebSocket / TCP / Unix) **non** istanziano
questa pipeline. Al momento del dispatch dei pacchetti chiamano la stessa funzione di autorizzazione dell'invocazione
usata dal middleware di autenticazione HTTP: ACL registrate, requisiti
dichiarati sui metodi e default-deny opzionale. Il wrapper di invocazione riceve
il contesto di autorità risultante. I pattern descritti in questa pagina si applicano quindi quando esponi il servizio
su HTTP. (Il tipo di *contesto* indipendente dal trasporto usato di seguito,
`NetronMiddlewareContext`, è definito una sola volta in
`NetronMiddlewareContext` in `netron/transport/http/middleware/types.ts` e riutilizzato dall'estensione specifica per HTTP.)

> Non confonderlo con il **middleware DI**, che avvolge la risoluzione
> del container. Consulta [Middleware DI](../di/middleware.md) per conoscere la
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
- `serviceName` / `methodName` — ciò che viene invocato.
- `input` — l'input della chiamata; `result` — il valore restituito (impostato attorno a `next()`).
- `error` — valorizzato se il dispatch ha lanciato un'eccezione.
- `metadata` — una `Map<string, unknown>` per i dati per singola chiamata; il contesto di
  autenticazione e l'header di autorizzazione risiedono qui
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `AbortSignal` opzionale e scadenza locale `performance.now()`
  dell'invocazione condivisa con `getCurrentInvocationContext()`.
- `skipRemaining` — imposta a `true` per interrompere anticipatamente il resto della fase.

Il contesto specifico per HTTP `HttpMiddlewareContext` estende questo oggetto con `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca il middleware successivo (o il dispatch). Restituisce
`Promise<void>` — non c'è alcun risultato da restituire; leggi o modifica invece `ctx.result`.

## Registrazione dei middleware {#registering-middleware}

I middleware si registrano sulla `MiddlewarePipeline` del server HTTP
(`httpServer.globalPipeline`), non su `Netron`. La pipeline espone:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Ogni registrazione accetta un `MiddlewareConfig` opzionale
(`{ name, priority?, condition?, onError?, services?, methods? }`) e
un `MiddlewareStage`. In pratica il server HTTP collega automaticamente i propri
valori predefiniti (request-id, estrazione del token, `NetronAuthMiddleware`);
il codice di bootstrap dell'applicazione aggiunge i middleware personalizzati nel punto in cui costruisce il
trasporto.

## Fasi e ordine di esecuzione {#stages-and-order}

La pipeline viene eseguita in cinque **fasi** (`MiddlewareStage`) e, all'interno di una
fase, i middleware sono ordinati per `priority` (i valori più bassi vengono eseguiti per primi, valore predefinito
`100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — la prima in assoluto; il server HTTP registra qui request-id
  ed estrazione del token.
- **`PRE_INVOKE`** — prima dell'esecuzione del metodo; autenticazione/autorizzazione
  (`NetronAuthMiddleware`), rate limiting e validazione appartengono a questa fase.
- **`POST_INVOKE` / `POST_PROCESS`** — dopo il dispatch; formattazione della
  risposta, compressione, logging.
- **`ERROR`** — viene eseguita quando una fase lancia un'eccezione.

Inserisci i controlli più economici prima di quelli più costosi (ad esempio la verifica del rate limit prima di un
parsing pesante) assegnando loro una `priority` inferiore.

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

Titan fornisce inoltre factory di middleware pronte all'uso su `NetronBuiltinMiddleware`
e `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Helper middleware pronti all'uso |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (più gli alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Policy per singolo metodo tramite decoratori {#per-method-policy-via-decorators}

I decoratori di metodo (`@Auth`, `@RateLimit`, `@Cache`) provenienti da
`@omnitron-dev/titan/decorators` **non** sono classi middleware — applicano
`reflect-metadata` al metodo (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (e `@Public({ auth })`)** VENGONO applicati automaticamente dal
  middleware di autenticazione HTTP di Netron e dal percorso di dispatch inline su WebSocket / TCP / Unix.
- **`@RateLimit` e `@Cache` da `@omnitron-dev/titan/decorators`** si limitano ad
  allegare metadati nella `v0.4.46` — il dispatcher di Netron **non**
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

La policy di autorizzazione può essere espressa anche inline direttamente su `@Public`
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Limitare i middleware a metodi specifici {#scoping-middleware-to-specific-methods}

Non esiste un decoratore `@Skip`. Per limitare (o escludere) un middleware, usa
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
middleware può impostare `ctx.skipRemaining` per interrompere anticipatamente il resto della propria
fase (gestito dalla pipeline tramite `ctx.skipRemaining` in `MiddlewarePipeline`).

## Modifica della richiesta {#modifying-the-request}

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

Modifica l'input con parsimonia. La validazione per singolo metodo è più adatta per
le regole sul contenuto; i middleware dovrebbero gestire trasformazioni trasversali
(normalizzazione, trimming, conversione in forma canonica).

## Modifica della risposta {#modifying-the-response}

`next()` esegue il dispatch e popola `ctx.result`; trasformalo dopo la chiamata:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Utile per envelope di risposta, aggiunta della versione o oscuramento dei dati sensibili.

## Intercettazione degli errori {#error-interception}

Gli errori di dispatch emergono come eccezioni lanciate da `next()` (e vengono anche impostati su
`ctx.error`). Pattern comune:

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

Evita di sopprimere gli errori. Gli errori silenziati dal middleware diventano fallimenti
silenziosi; il client riceve una risposta positiva priva di un risultato reale.

## Anti-pattern {#anti-patterns}

- **Chiamare `next()` più di una volta.** Il risultato è indefinito.
  Alcuni middleware nella catena verranno eseguiti due volte; il client potrebbe ricevere
  due risposte o una risposta malformata.
- **Saltare `next()` in base a una condizione.** Se bypassi il
  metodo, devi produrre un valore di ritorno. Il bypass è il pattern
  corretto per i middleware di caching (restituire un valore in cache); per
  le guardie, lancia invece un errore.
- **Operazioni asincrone di lunga durata.** Ogni middleware estende la durata
  della chiamata. Mantieni i middleware rapidi oppure eseguili in modo asincrono dopo
  il ritorno di `next()` (ad esempio logging asincrono).
- **Condividere stato tra middleware tramite variabili globali.** Usa
  `ctx.metadata` — è isolato e limitato alla singola chiamata.
