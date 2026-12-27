---
sidebar_position: 7
id: "it/titan/di/middleware"
slug: "/it/docs/titan/di/middleware"
title: "Middleware DI"
description: "Avvolgi la risoluzione stessa del container — retry, caching, rate-limit, circuit-breaker, logging, validazione, transazioni."
locale: "it"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# Middleware DI {#di-middleware}

Un middleware DI avvolge la **risoluzione del container**. Viene eseguito al momento della costruzione, non al momento della chiamata. Usalo per aggiungere comportamenti trasversali al modo in cui vengono costruiti i provider, non al modo in cui vengono chiamati i loro metodi.

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **Middleware DI ≠ Middleware Netron.** Questa pagina tratta il wrapping
> della risoluzione dei provider. Per il wrapping del dispatch RPC per
> singola chiamata, consulta [Middleware Netron](../netron/middleware.md).

## L'interfaccia `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` contiene:

- `token` — il token in fase di risoluzione.
- `scope` — lo scope di risoluzione corrente.
- `parent` — la risoluzione che ha attivato questa (tracciamento di profondità e cicli).

`next()` risolve il provider; chiamalo esattamente una volta e restituisci il valore.

## Middleware integrati {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Scopo                                                              |
| -------------------------- | ------------------------------------------------------------------ |
| `RetryMiddleware`          | Ritenta la costruzione in caso di eccezione                        |
| `LoggingMiddleware`        | Registra ogni risoluzione con i relativi tempi                     |
| `CachingMiddleware`        | Mette in cache le istanze risolte per token + contesto             |
| `RateLimitMiddleware`      | Rifiuta le risoluzioni che superano una soglia                     |
| `ValidationMiddleware`     | Valida l'istanza risolta rispetto a uno schema                     |
| `TransactionMiddleware`    | Avvolge la risoluzione in una transazione (contesti DB-aware)      |
| `CircuitBreakerMiddleware` | Apre un circuito dopo fallimenti consecutivi di risoluzione        |

Sono disponibili in due varianti. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` e `TransactionMiddleware`
sono **oggetti middleware pre-costruiti** (`export const … = createMiddleware(…)`)
— aggiungili direttamente. `CircuitBreakerMiddleware` e
`RateLimitMiddleware` sono **classi** che istanzi con `new`
(ad es. `new RateLimitMiddleware(100, 60000)`).

## Applicazione dei middleware {#applying-middleware}

I middleware vengono aggiunti uno alla volta tramite `container.addMiddleware()`,
che restituisce il container per consentire il chaining:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

L'ordine di esecuzione è governato dal campo `priority` di ciascun middleware
(la priorità più alta viene eseguita per prima); il container effettua l'ordinamento
al momento dell'inserimento. Non esiste un ordinamento basato sulla posizione nell'array —
imposta `priority` esplicitamente quando l'ordine è importante.

## Middleware personalizzati tramite `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## Composizione dei middleware {#composing-middleware}

`composeMiddleware(...middlewares)` accetta i middleware come argomenti rest
e produce un singolo middleware che li concatena. È utile per raggruppare
middleware correlati in un'unica unità, aggiungendo poi il composto con una sola
chiamata a `addMiddleware()`.

`MiddlewarePipeline` è la classe che guida l'esecuzione; il container ne
crea una internamente, ma puoi istanziarne una tu stesso se hai bisogno di
testare un middleware in isolamento.

## Esecuzione condizionale {#conditional-execution}

Un middleware può escludersi per una singola risoluzione tramite `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Quando `condition(ctx)` restituisce false, il middleware viene saltato per quella
risoluzione e `next()` viene eseguito direttamente.

## Middleware per singolo token {#per-token-middleware}

Alcune suite di middleware supportano l'applicazione per singolo token. Controlla
il middleware integrato specifico per verificare se accetta un filtro `tokens`,
e la definizione del provider per un eventuale campo `middleware:`. L'interfaccia
esatta varia ed è documentata nel codice sorgente di ciascun middleware.

## Quando scrivere un middleware DI {#when-to-write-di-middleware}

Scrivere un middleware DI personalizzato è *raro*. Quelli integrati coprono la maggior parte dei casi.
Scrivine uno tuo quando ti serve:

- **Telemetria specifica del progetto** — inviare dati a un backend di metriche
  che i middleware integrati non conoscono.
- **Validazione trasversale** — verificare che ogni provider risolto
  corrisponda a uno schema.
- **Strumentazione per il tracing** — associare uno span a ogni risoluzione.
- **Middleware solo per i test** — acquisire il grafo di risoluzione per
  un'asserzione di test.

La maggior parte del codice applicativo non ha alcun bisogno di middleware DI.

## Anti-pattern {#anti-patterns}

- **Inserire logica di business nei middleware DI.** Vengono eseguiti al
  momento della costruzione, non a ogni chiamata. Le problematiche legate
  alle chiamate ai metodi appartengono ai middleware Netron.
- **Effetti collaterali nei middleware.** Un middleware dovrebbe osservare e
  decorare, non mutare l'applicazione. Un middleware che registra altri
  provider è un campanello d'allarme.
- **Operazioni asincrone che dovrebbero stare in `onStart`.** Le configurazioni
  pesanti appartengono agli hook del ciclo di vita, dove il framework può sequenziarle.
