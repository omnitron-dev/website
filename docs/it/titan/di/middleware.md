---
sidebar_position: 7
id: "it/titan/di/middleware"
slug: "/it/docs/titan/di/middleware"
title: "Middleware DI"
description: "Intercetta la risoluzione stessa del container — retry, caching, rate-limit, circuit-breaker, logging, validazione, transazioni."
locale: "it"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# Middleware DI {#di-middleware}

I middleware DI intercettano la **risoluzione del container**. Vengono eseguiti in fase di costruzione, non alla chiamata. Usali per aggiungere comportamenti trasversali alle modalità di costruzione dei provider, non a come vengono invocati i loro metodi.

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

> **Middleware DI ≠ Middleware Netron.** Questa pagina tratta l'intercettazione della risoluzione dei provider. Per intercettare l'instradamento RPC per singola chiamata, consulta [Middleware Netron](../netron/middleware.md).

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
- `parent` — la risoluzione che ha attivato questa (tracciamento della profondità e dei cicli).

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

| Middleware                 | Scopo                                                     |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Ritenta la costruzione se viene sollevata un'eccezione    |
| `LoggingMiddleware`        | Registra ogni risoluzione con i relativi tempi (usa `createNullLogger()` — silenzioso se non sostituito da un middleware di logging personalizzato) |
| `CachingMiddleware`        | Memorizza in cache le istanze risolte per nome del token quando una `Map` è collegata a `(container as any).__middlewareCache` (altrimenti è una no-op) |
| `RateLimitMiddleware`      | Rifiuta le risoluzioni che superano una soglia (**asincrono** — richiede `resolveAsync()`) |
| `ValidationMiddleware`     | Valida l'istanza risolta rispetto a uno schema            |
| `TransactionMiddleware`    | Avvolge la risoluzione in una transazione (contesti compatibili con DB) |
| `CircuitBreakerMiddleware` | Apre un circuito dopo fallimenti consecutivi di risoluzione |

Sono disponibili in due varianti. `LoggingMiddleware`, `CachingMiddleware`, `RetryMiddleware`, `ValidationMiddleware` e `TransactionMiddleware` sono **oggetti middleware predefiniti** (`export const … = createMiddleware(…)`) — aggiungili direttamente. `CircuitBreakerMiddleware` e `RateLimitMiddleware` sono **classi** da istanziare con `new` (es. `new RateLimitMiddleware(100, 60000)`).

## Applicare i middleware {#applying-middleware}

I middleware vengono aggiunti uno alla volta tramite `container.addMiddleware()`, che restituisce il container per consentire il concatenamento:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **Middleware sincroni vs asincroni:** Qualsiasi middleware la cui funzione `execute` restituisca una `Promise` (incluso `RateLimitMiddleware` e qualsiasi middleware personalizzato `async`) può essere eseguito solo tramite `await container.resolveAsync(token)`. Chiamare il metodo sincrono `container.resolve(token)` mentre è registrato un middleware asincrono solleva `TitanError('Middleware async/sync mismatch: ...')`. Scrivi funzioni `execute` sincrone quando i chiamanti usano `container.resolve()`.

L'ordine di esecuzione è regolato dal campo `priority` di ciascun middleware (la priorità più alta viene eseguita per prima); il container effettua l'ordinamento all'inserimento. Non esiste un ordinamento basato sulla posizione nell'array — imposta esplicitamente `priority` quando l'ordine è importante.

## Middleware personalizzati tramite `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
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

## Comporre i middleware {#composing-middleware}

`composeMiddleware(...middlewares)` accetta i middleware come argomenti rest e produce un unico middleware che li concatena. È utile per raggruppare middleware correlati in un'unica unità, aggiungendo poi il middleware composto con una sola chiamata a `addMiddleware()`. Nota che `composeMiddleware` restituisce sempre un middleware **`async`** — una volta aggiunto a un container, i chiamanti devono risolvere i token tramite `await container.resolveAsync(token)` (il metodo sincrono `container.resolve()` solleva `Middleware async/sync mismatch`).

`MiddlewarePipeline` è la classe che guida l'esecuzione; il container ne crea una internamente, ma puoi istanziarne una tu stesso se hai bisogno di testare un middleware in isolamento.

## Esecuzione condizionale {#conditional-execution}

Un middleware può escludersi per singola risoluzione tramite `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Quando `condition(ctx)` restituisce false, il middleware viene saltato per quella risoluzione e `next()` viene eseguito direttamente.

## Middleware per singolo token {#per-token-middleware}

Nexus non dispone né di un filtro integrato `tokens` sui costruttori dei middleware né di un campo `middleware:` nelle definizioni dei provider. Limita l'ambito di un middleware a token specifici usando `condition: (ctx) => ctx.token === MY_TOKEN` (oppure `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`) come mostrato sopra.

## Quando scrivere un middleware DI {#when-to-write-di-middleware}

I middleware DI personalizzati sono *rari*. Quelli integrati coprono la maggior parte dei casi. Scrivine uno tuo quando hai bisogno di:

- **Telemetria specifica del progetto** — inviare metriche a un backend non supportato dai middleware integrati.
- **Validazione trasversale** — verificare che ogni provider risolto sia conforme a uno schema.
- **Strumentazione per il tracing** — associare uno span a ogni risoluzione.
- **Middleware solo per i test** — catturare il grafo di risoluzione per un'asserzione nei test.

La maggior parte del codice applicativo non ha affatto bisogno di middleware DI.

## Anti-pattern {#anti-patterns}

- **Inserire logica di business nei middleware DI.** Vengono eseguiti in fase di costruzione, non a ogni chiamata. Tutto ciò che riguarda le chiamate ai metodi appartiene ai middleware Netron.
- **Effetti collaterali nei middleware.** Un middleware dovrebbe osservare e decorare, non mutare l'applicazione. Un middleware che registra altri provider è un segnale di cattiva progettazione.
- **Operazioni asincrone che dovrebbero stare in `onStart`.** La configurazione pesante appartiene agli hook del ciclo di vita, dove il framework può orchestrarne la sequenza.
