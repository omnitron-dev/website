---
sidebar_position: 2
id: "it/titan/resilience/retry"
slug: "/it/docs/titan/resilience/retry"
title: "Gestione dei retry"
description: "La funzione retry(), il decoratore @Retry e gli helper di backoff."
locale: "it"
canonicalId: "titan/resilience/retry"
canonicalSha256: "54a398a445cda470"
---

# Gestione dei retry {#retry}

Tre interfacce per la ripetizione dei tentativi, dalla più semplice alla più flessibile.

## Il decoratore `@Retry` (più semplice) {#the-retry-decorator-simplest}

Ripetizione a ritardo fisso su un metodo. Tre tentativi per impostazione predefinita, con 1000 ms
di attesa tra l'uno e l'altro.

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

`@Retry` ripete l'esecuzione per **qualsiasi** errore sollevato con un ritardo fisso. Per il
backoff esponenziale basato su decoratore e il filtraggio degli errori, usa `@Retryable` dallo stesso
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
di retry, avvolgi l'operazione con la funzione `retry()` descritta di seguito.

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

La struttura effettiva di `RetryOptions` si trova in `utils/resilience.ts`. Parametri
comuni (nota i nomi esatti dei campi):

- `maxRetries` — numero massimo di nuovi tentativi (in aggiunta al primo tentativo). Predefinito `3`.
- `initialDelay` / `maxDelay` — limiti (ms). Predefiniti `100` / `30_000`.
- `backoffMultiplier` — moltiplicatore per il backoff esponenziale. Predefinito `2`.
- `jitterFactor` — varianza casuale `0..1` applicata al ritardo. Predefinito `0.1`
  (quindi `BackoffStrategy.Exponential` applica già un jitter di ±10% a meno che non imposti
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Predefinito `.Exponential`.
- `shouldRetry(error, attempt)` — predicato classificatore; per impostazione predefinita ripete tutto.
- `onRetry(error, attempt, delay)` — callback per ogni tentativo.

## L'helper `computeBackoff` {#the-computebackoff-helper}

Per cicli di retry personalizzati in cui `retry()` non è adatto:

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

`computeBackoff` fornisce inoltre un secondo overload unificato condiviso con
`@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(`attempt` con base 1, che restituisce millisecondi interi; `BackoffConfig` accetta
`type: 'fixed' | 'linear' | 'exponential'` [predefinito `'exponential'`],
`initial` [predefinito `300` ms], `max` [predefinito `30_000` ms], `factor` [predefinito `2`
per esponenziale, `1` per lineare] e `jitter` simmetrico [predefinito `0`]).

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

## Quando NON ripetere i tentativi {#when-not-to-retry}

- **Errori di validazione.** Falliranno nuovamente al tentativo successivo.
- **Errori di autenticazione/autorizzazione (401, 403).** Non cambieranno ripetendo la richiesta.
- **Operazioni non sicure rispetto all'idempotenza.** Una POST che crea una risorsa
  non dovrebbe essere ripetuta a meno che tu non disponga di una chiave di idempotenza.

Per impostazione predefinita, `retry()` imposta `shouldRetry = () => true`, quindi ripete **ogni**
errore sollevato a meno che non passi un predicato. Passa sempre
`shouldRetry: isOperationalError` (da `@omnitron-dev/titan/utils`) per interrompere
immediatamente in caso di errori di validazione e autenticazione, e proteggi le scritture
sensibili all'idempotenza con una chiave di idempotenza rispettata dal tuo backend.

## Composizione con un circuit breaker {#compose-with-a-circuit-breaker}

Un meccanismo di retry senza un circuit breaker può sovraccaricare un backend in errore:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Quando il circuito è aperto, i tentativi falliscono rapidamente (fail fast) — non chiamano mai il
backend, evitando così un accumulo esponenziale.

## Anti-pattern {#anti-patterns}

- **Tentativi illimitati.** Limita sempre con `maxRetries`.
- **Ripetere su ogni errore.** Fornisci sempre un predicato `shouldRetry`
  (`isOperationalError` è la scelta consigliata, poiché il comportamento predefinito integrato
  ripete tutti gli errori).
- **Assenza di backoff.** La ripetizione immediata genera un effetto thundering herd. Usa una
  delle strategie con nome.
- **Assenza di jitter.** Tentativi sincronizzati provenienti da molti client creano
  picchi di traffico. Imposta un `jitterFactor` diverso da zero (ad es. `0.3`), oppure usa
  `BackoffStrategy.ExponentialWithJitter`.
