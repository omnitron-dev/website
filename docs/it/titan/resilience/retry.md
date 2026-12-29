---
sidebar_position: 2
id: "it/titan/resilience/retry"
slug: "/it/docs/titan/resilience/retry"
title: "Nuovi tentativi"
description: "La funzione retry(), il decoratore @Retry e gli helper per il backoff."
locale: "it"
canonicalId: "titan/resilience/retry"
canonicalSha256: "38da7ddb533280e0"
---

# Nuovi tentativi {#retry}

Tre interfacce per gestire i nuovi tentativi, dalla più semplice alla più flessibile.

## Il decoratore `@Retry` (il più semplice) {#the-retry-decorator-simplest}

Ripetizione a ritardo fisso su un metodo. Tre tentativi per impostazione predefinita, con 1000 ms
di intervallo tra uno e l'altro.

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
| `delay`    | `1000`      | ms tra un tentativo e l'altro                 |

`@Retry` riprova su **qualsiasi** errore sollevato con un ritardo fisso. Per il backoff
esponenziale basato su decoratore e il filtraggio degli errori, utilizza `@Retryable` dallo stesso
subpath `@omnitron-dev/titan/decorators`:

```typescript
import { Retryable } from '@omnitron-dev/titan/decorators';
import { isOperationalError } from '@omnitron-dev/titan/utils';

@Retryable({
  attempts: 4,
  delay:    100,
  maxDelay: 5_000,
  backoff:  2,
  retryOn:  (err) => isOperationalError(err),
})
async fetchUpstream() {
  return await fetch(this.url);
}
```

Quando hai bisogno di un controllo per singola chiamata, della composizione con un circuit breaker o di callback
per i nuovi tentativi, racchiudi l'operazione con la funzione `retry()` descritta di seguito.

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

La forma effettiva di `RetryOptions` si trova in `utils/resilience.ts`. I parametri
comuni (nota i nomi esatti dei campi):

- `maxRetries` — numero massimo di nuovi tentativi (in aggiunta al primo tentativo). Predefinito `3`.
- `initialDelay` / `maxDelay` — limiti (ms). Predefiniti `100` / `30_000`.
- `backoffMultiplier` — moltiplicatore per il backoff esponenziale. Predefinito `2`.
- `jitterFactor` — varianza casuale `0..1` applicata al ritardo. Predefinito `0.1`
  (quindi `BackoffStrategy.Exponential` applica già un jitter del ±10% a meno che non imposti
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Predefinito `.Exponential`.
- `shouldRetry(error, attempt)` — predicato classificatore; per impostazione predefinita riprova qualsiasi errore.
- `onRetry(error, attempt, delay)` — callback per ciascun tentativo.

## L'helper `computeBackoff` {#the-computebackoff-helper}

Per cicli di ripetizione personalizzati in cui `retry()` non è adatto:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    const delayMs = computeBackoff({
      attempt,            // 0-indexed (0 on first retry, 1 on second, …)
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction (optional `jitterMode`: 'additive' | 'centered')
    });
    if (++attempt >= 3) throw e;
    await delay(delayMs);
  }
}
```

`IBackoffOptions` accetta anche `jitterMode` (`'additive' | 'centered'`),
`minMs` e `random` (per test deterministici).

## Registro delle strategie di retry {#retry-strategies-registry}

`utils/retry.ts` espone una famiglia di factory di strategie con nome:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';

const nextDelay = createRetryDelayFn(RetryStrategies.aggressive());
```

`RetryStrategies` fornisce metodi factory con nome (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`) che restituiscono oggetti
`RetryStrategyConfig` — passa la configurazione restituita a
`createRetryDelayFn()` o `calculateStrategyDelay()`.

## Quando NON riprovare {#when-not-to-retry}

- **Errori di validazione.** Falliranno nuovamente al tentativo successivo.
- **Errori di autenticazione e autorizzazione (401, 403).** Non cambieranno riprovando.
- **Operazioni non sicure per l'idempotenza.** Una POST che crea una risorsa
  non dovrebbe essere ripetuta a meno che non disponi di una chiave di idempotenza.

Per impostazione predefinita, `retry()` imposta `shouldRetry = () => true`, quindi riprova **ogni**
errore sollevato a meno che tu non passi un predicato. Passa sempre
`shouldRetry: isOperationalError` (da `@omnitron-dev/titan/utils`) per interrompere
immediatamente in caso di errori di validazione e autenticazione, e proteggi le scritture
sensibili all'idempotenza con una chiave di idempotenza supportata dal tuo backend.

## Composizione con un circuit breaker {#compose-with-a-circuit-breaker}

Un tentativo di ripetizione senza un circuit breaker può sovraccaricare un backend in errore:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Quando il circuito è aperto, i nuovi tentativi falliscono rapidamente (*fail fast*) — non chiamano mai il
backend, evitando accumuli esponenziali.

## Anti-pattern {#anti-patterns}

- **Tentativi illimitati.** Imposta sempre un limite con `maxRetries`.
- **Ripetizione su ogni errore.** Fornisci sempre un predicato `shouldRetry`
  (`isOperationalError` è la scelta consigliata, poiché il comportamento predefinito integrato
  riprova tutti gli errori).
- **Nessun backoff.** La ripetizione immediata genera un effetto *thundering herd*. Usa una
  delle strategie con nome.
- **Nessun jitter.** I nuovi tentativi sincronizzati da molti client creano
  picchi di traffico. Imposta un `jitterFactor` diverso da zero (ad es. `0.3`), oppure usa
  `BackoffStrategy.ExponentialWithJitter`.
