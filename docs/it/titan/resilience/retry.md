---
sidebar_position: 2
id: "it/titan/resilience/retry"
slug: "/it/docs/titan/resilience/retry"
title: "Nuovi tentativi"
description: "La funzione retry(), il decoratore @Retry e gli helper di backoff."
locale: "it"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# Nuovi tentativi {#retry}

Tre interfacce per i nuovi tentativi, dalla più semplice alla più flessibile.

## Il decoratore `@Retry` (più semplice) {#the-retry-decorator-simplest}

Nuovi tentativi a ritardo fisso su un metodo. Tre tentativi per impostazione
predefinita, 1000 ms tra uno e l'altro.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opzione    | Predefinito | Effetto                                |
| ---------- | ----------- | -------------------------------------- |
| `attempts` | `3`         | Tentativi totali (incluso il primo)    |
| `delay`    | `1000`      | ms tra un tentativo e l'altro          |

`@Retry` riprova su **qualsiasi** errore sollevato — nel decoratore non c'è
alcun classificatore. Se hai bisogno di riprovare solo su errori specifici
(transitori), avvolgi tu stesso il lavoro con la funzione `retry()` descritta
di seguito.

## La funzione `retry()` (flessibile) {#the-retry-function-flexible}

Da `@omnitron-dev/titan/utils`:

```typescript
import { retry, BackoffStrategy } from '@omnitron-dev/titan/utils';
import { isOperationalError } from '@omnitron-dev/titan/utils';

await retry(
  () => fetch(url),
  {
    maxRetries:       3,
    initialDelay:     100,
    maxDelay:         5_000,
    backoffMultiplier: 2,
    jitterFactor:     0.1,
    backoffStrategy:  BackoffStrategy.Exponential,
    shouldRetry:      (error) => isOperationalError(error),
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

La struttura reale di `RetryOptions` si trova in `utils/resilience.ts`.
Opzioni comuni (nota i nomi esatti dei campi):

- `maxRetries` — numero massimo di nuovi tentativi (oltre al primo). Predefinito `3`.
- `initialDelay` / `maxDelay` — limiti (ms). Predefiniti `100` / `30_000`.
- `backoffMultiplier` — moltiplicatore per il backoff esponenziale. Predefinito `2`.
- `jitterFactor` — varianza casuale `0..1` applicata al ritardo. Predefinito `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Predefinito `.Exponential`.
- `shouldRetry(error, attempt)` — predicato classificatore; per impostazione predefinita riprova su tutto.
- `onRetry(error, attempt, delay)` — callback per ogni tentativo.

## L'helper `computeBackoff` {#the-computebackoff-helper}

Per cicli di ripetizione personalizzati in cui `retry()` non è adatta:

```typescript
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    if (++attempt >= 3) throw e;
    const delayMs = computeBackoff({
      attempt,            // 0-indexed
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction, additive by default
    });
    await sleep(delayMs);
  }
}
```

`IBackoffOptions` copre il backoff esponenziale con jitter — la stessa
matematica usata internamente da `retry()`.

## Registro delle strategie di retry {#retry-strategies-registry}

`utils/retry.ts` espone una famiglia più ricca di strategie con nome:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` è un registro di funzioni di ritardo con nome
(esponenziale, lineare, fisso, Fibonacci, personalizzato). Usalo quando vuoi
collegare una strategia tramite nome da configurazione.

## Quando NON riprovare {#when-not-to-retry}

- **Errori di validazione.** Falliranno nuovamente al tentativo successivo.
- **Errori di autenticazione (401, 403).** Non cambieranno riprovando.
- **Operazioni non sicure per l'idempotenza.** Una POST che crea una risorsa
  non dovrebbe essere ripetuta a meno che tu non disponga di una chiave di
  idempotenza.

L'opzione predefinita `shouldRetry: (e) => isOperationalError(e)` gestisce i
primi due casi. Il terzo è una tua responsabilità — proteggi le chiamate
sensibili all'idempotenza con una chiave di idempotenza rispettata dal tuo
backend.

## Composizione con un circuit breaker {#compose-with-a-circuit-breaker}

Un retry senza circuit breaker può sovraccaricare un backend in errore:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Quando il circuito è aperto, i nuovi tentativi falliscono rapidamente — non
chiamano mai il backend, evitando così un accumulo esponenziale.

## Anti-pattern {#anti-patterns}

- **Tentativi illimitati.** Limita sempre con `maxRetries`.
- **Riprovare su ogni errore.** Usa un predicato `shouldRetry`
  (`isOperationalError` è l'impostazione predefinita sicura).
- **Nessun backoff.** Il tentativo immediato genera un effetto thundering herd.
  Usa una delle strategie con nome.
- **Nessun jitter.** Tentativi sincronizzati da parte di molti client creano
  picchi di carico. Imposta un `jitterFactor` diverso da zero (es. `0.3`),
  oppure usa `BackoffStrategy.ExponentialWithJitter`.
