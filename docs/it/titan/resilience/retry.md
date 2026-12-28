---
sidebar_position: 2
id: "it/titan/resilience/retry"
slug: "/it/docs/titan/resilience/retry"
title: "Ripetizione dei tentativi"
description: "La funzione retry(), il decoratore @Retry e gli helper per il backoff."
locale: "it"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# Ripetizione dei tentativi {#retry}

Tre interfacce per i tentativi ripetuti, dalla più semplice alla più flessibile.

## Il decoratore `@Retry` (il più semplice) {#the-retry-decorator-simplest}

Ripetizione a ritardo fisso su un metodo. Tre tentativi per impostazione predefinita, con 1000 ms
tra un tentativo e l'altro.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opzione    | Predefinito | Effetto                                       |
| ---------- | ----------- | --------------------------------------------- |
| `attempts` | `3`         | Tentativi totali (incluso il primo tentativo) |
| `delay`    | `1000`      | ms tra i tentativi                            |

`@Retry` riprova su **qualsiasi** errore sollevato — il decoratore non include
un classificatore. Se hai bisogno di riprovare solo per errori specifici
(transitori), incapsula l'operazione manualmente con la funzione `retry()`
descritta di seguito.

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

La struttura effettiva di `RetryOptions` si trova in `utils/resilience.ts`. I parametri
principali (nota i nomi esatti dei campi):

- `maxRetries` — numero massimo di tentativi ripetuti (in aggiunta al primo tentativo). Predefinito `3`.
- `initialDelay` / `maxDelay` — limiti (ms). Valori predefiniti `100` / `30_000`.
- `backoffMultiplier` — moltiplicatore per il backoff esponenziale. Predefinito `2`.
- `jitterFactor` — varianza casuale `0..1` applicata al ritardo. Predefinito `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Predefinito `.Exponential`.
- `shouldRetry(error, attempt)` — predicato classificatore; per impostazione predefinita riprova sempre.
- `onRetry(error, attempt, delay)` — callback eseguita a ogni tentativo.

## L'helper `computeBackoff` {#the-computebackoff-helper}

Per cicli di ripetizione personalizzati in cui `retry()` non è adatto:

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

`IBackoffOptions` gestisce il backoff esponenziale con jitter — la stessa
formula usata internamente da `retry()`.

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
collegare una strategia tramite nome dalla configurazione.

## Quando NON riprovare {#when-not-to-retry}

- **Errori di validazione.** Falliranno di nuovo al tentativo successivo.
- **Errori di autenticazione/autorizzazione (401, 403).** Non cambieranno riprovando.
- **Operazioni non idempotenti.** Una POST che crea una risorsa
  non dovrebbe essere ripetuta a meno che non si disponga di una chiave di idempotenza.

Per impostazione predefinita, `retry()` imposta `shouldRetry = () => true`, quindi riprova su **ogni**
errore sollevato a meno che non si passi un predicato. Passa sempre
`shouldRetry: isOperationalError` (da `@omnitron-dev/titan/utils`) per interrompere
immediatamente in caso di errori di validazione e autenticazione, e proteggi le scritture
sensibili all'idempotenza con una chiave di idempotenza supportata dal backend.

## Composizione con un circuit breaker {#compose-with-a-circuit-breaker}

Un meccanismo di retry senza circuit breaker può sovraccaricare un backend in errore:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Quando il circuito è aperto, i tentativi ripetuti falliscono rapidamente (fail fast) — non chiamano mai
il backend, evitando così un accumulo esponenziale.

## Anti-pattern {#anti-patterns}

- **Tentativi illimitati.** Imposta sempre un limite con `maxRetries`.
- **Ripetizione su ogni errore.** Fornisci sempre un predicato `shouldRetry`
  (`isOperationalError` è la scelta consigliata, poiché il comportamento predefinito
  riprova su tutti gli errori).
- **Nessun backoff.** Un nuovo tentativo immediato provoca un effetto *thundering herd*. Usa una
  delle strategie con nome.
- **Nessun jitter.** Tentativi sincronizzati da parte di molti client creano
  picchi di traffico. Imposta un `jitterFactor` diverso da zero (es. `0.3`), oppure usa
  `BackoffStrategy.ExponentialWithJitter`.
