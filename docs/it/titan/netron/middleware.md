---
sidebar_position: 3
id: "it/titan/netron/middleware"
slug: "/it/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Incapsulamento per singola chiamata per aspetti trasversali."
locale: "it"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# Middleware RPC {#rpc-middleware}

I middleware RPC incapsulano le chiamate Netron su HTTP. Vengono eseguiti lato server, attorno al dispatch. Usali per gli aspetti trasversali che si applicano in modo uniforme — controlli di autenticazione, rate limiting, tracing, logging e metriche.

I middleware sono **una funzionalità del trasporto HTTP**. La pipeline risiede in `netron/transport/http/middleware/` e la superficie reale è la classe `MiddlewarePipeline` (`MiddlewarePipeline` in `netron/transport/http/middleware/pipeline.ts`) — non esiste alcuna interfaccia `INetronMiddleware` né alcun metodo `netron.use()`. I trasporti persistenti (WebSocket / TCP / Unix) **non** istanziano questa pipeline. Al momento del dispatch dei pacchetti chiamano la stessa funzione di autorizzazione dell'invocazione utilizzata dal middleware di autenticazione HTTP: ACL registrate, requisiti dichiarati del metodo e default-deny opzionale. Il wrapper di invocazione riceve il contesto di autorità risultante. Quindi i pattern in questa pagina si applicano quando servi tramite HTTP. (Il tipo di *contesto* indipendente dal trasporto usato qui sotto, `NetronMiddlewareContext`, è definito una sola volta in `NetronMiddlewareContext` in `netron/transport/http/middleware/types.ts` e riutilizzato dall'estensione specifica per HTTP.)

> Da non confondere con i **middleware DI**, che incapsulano la risoluzione del container. Consulta [Middleware DI](../di/middleware.md) per la distinzione.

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
- `serviceName` / `methodName` — cosa viene invocato.
- `input` — l'input della chiamata; `result` — il valore di ritorno (impostato attorno a `next()`).
- `error` — impostato se il dispatch ha sollevato un'eccezione.
- `metadata` — una `Map<string, unknown>` per i dati della singola chiamata; qui risiedono il contesto di autenticazione e l'header di autorizzazione (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — imposta `true` per cortocircuitare il resto dello stage.

Il tipo `HttpMiddlewareContext` specifico per HTTP lo estende con `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca il middleware successivo (o il dispatch). Restituisce `Promise<void>` — non c'è alcun risultato da restituire; leggi/scrivi invece `ctx.result`.

## Registrazione dei middleware {#registering-middleware}

I middleware vengono registrati sulla `MiddlewarePipeline` del server HTTP, non su `Netron`. La pipeline espone:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Ogni registrazione accetta un `MiddlewareConfig` opzionale (`{ name, priority?, condition?, onError?, services?, methods? }`) e un `MiddlewareStage`. In pratica, il server HTTP collega i propri valori predefiniti (request-id, estrazione del token, `NetronAuthMiddleware`); il codice di bootstrap dell'applicazione aggiunge i middleware personalizzati nel punto in cui costruisce il trasporto.

## Stage e ordine di esecuzione {#stages-and-order}

La pipeline viene eseguita in cinque **stage** (`MiddlewareStage`), e all'interno di uno stage i middleware sono ordinati in base a `priority` (i valori più bassi vengono eseguiti per primi, valore predefinito `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — il primo in assoluto; il server HTTP registra qui request-id ed estrazione del token.
- **`PRE_INVOKE`** — prima dell'esecuzione del metodo; qui vanno autenticazione/autorizzazione (`NetronAuthMiddleware`), rate limiting e validazione.
- **`POST_INVOKE` / `POST_PROCESS`** — dopo il dispatch; formattazione della risposta, compressione, logging.
- **`ERROR`** — viene eseguito quando uno stage solleva un'eccezione.

Metti i controlli meno costosi prima di quelli onerosi (ad esempio, il controllo del rate-limit prima di un parsing pesante) assegnando loro una `priority` più bassa.

## Un middleware personalizzato — misurazione dei tempi {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan fornisce inoltre factory pronte all'uso su `NetronBuiltinMiddleware` (metriche, logging, circuit-breaker, retry, caching, …) e `HttpBuiltinMiddleware` (CORS, compressione, parsing del body, header di sicurezza).

## Policy per singolo metodo tramite decoratori {#per-method-policy-via-decorators}

I decoratori di metodo (`@Auth`, `@RateLimit`, `@Cache`) **non** sono classi middleware — applicano `reflect-metadata` sul metodo (il decoratore `Auth` in `decorators/core.ts`, `:805`, `:822`, che memorizza `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Il middleware di autenticazione (e, su WS/TCP, il percorso di dispatch inline) legge quei metadati e li applica:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

La stessa policy può essere espressa inline direttamente su `@Public` (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); i decoratori dedicati servono semplicemente a mantenere i concetti visivamente separati.

In entrambi i casi, l'applicazione viene eseguita *all'interno* del passaggio di autenticazione/rate-limit della pipeline (o inline su WS/TCP) — non esiste un'istanza di middleware separata per singolo metodo. Il passaggio globale svolge il lavoro pesante (validazione del token, risoluzione dell'utente); i metadati del decoratore forniscono la policy specifica.

## Limitare i middleware a metodi specifici {#scoping-middleware-to-specific-methods}

Non esiste un decoratore `@Skip`. Per limitare (o escludere) un middleware, usa i filtri di registrazione su `MiddlewareConfig` — `services` / `methods` (elenco di stringhe o `RegExp`) e `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Anche il middleware di autenticazione integrato (`createAuthMiddleware` / `NetronAuthMiddleware`) accetta le opzioni `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), e qualsiasi middleware può impostare `ctx.skipRemaining` per cortocircuitare il resto del proprio stage (rispettato dalla pipeline tramite `ctx.skipRemaining` in `MiddlewarePipeline`).

## Modificare la richiesta {#modifying-the-request}

Un middleware può modificare `ctx.input` prima di chiamare `next()` — ad esempio, normalizzando l'input o iniettando dati derivati:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Applica modifiche con parsimonia. La validazione per singolo metodo è più adatta alle regole sui contenuti; i middleware dovrebbero gestire trasformazioni trasversali (normalizzazione, trimming, conversione in forma canonica).

## Modificare la risposta {#modifying-the-response}

`next()` esegue il dispatch e popola `ctx.result`; trasformalo dopo:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Utile per wrapper di risposta, aggiunta di versioni, oscuramento dei dati sensibili.

## Intercettazione degli errori {#error-interception}

Gli errori di dispatch emergono come eccezione sollevata da `next()` (e vengono inoltre impostati su `ctx.error`). Pattern comune:

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Evita di silenziare gli errori. Gli errori soppressi dal middleware diventano fallimenti silenziosi; il client vede una risposta di successo priva di un risultato reale.

## Anti-pattern {#anti-patterns}

- **Chiamare `next()` più di una volta.** Il risultato è indefinito. Alcuni middleware nella catena verranno eseguiti due volte; il client potrebbe ricevere due risposte o una risposta malformata.
- **Saltare `next()` in base a una condizione.** Se aggiri l'esecuzione del metodo, devi produrre un valore di ritorno. Il bypass è il pattern corretto per i middleware di caching (restituire un valore in cache); per i guard, solleva invece un errore.
- **Operazioni asincrone di lunga durata.** Ogni middleware estende la durata della chiamata. Mantieni i middleware veloci oppure eseguili in modo asincrono dopo il ritorno di `next()` (ad es. logging asincrono).
- **Condividere stato tra middleware tramite variabili globali.** Usa `ctx.metadata` — è isolato e specifico per la singola chiamata.
