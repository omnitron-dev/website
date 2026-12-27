---
sidebar_position: 2
id: "pl/titan/resilience/retry"
slug: "/pl/docs/titan/resilience/retry"
title: "Ponawianie"
description: "Funkcja retry(), dekorator @Retry oraz funkcje pomocnicze opóźniania (backoff)."
locale: "pl"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# Ponawianie {#retry}

Trzy sposoby ponawiania operacji — od najprostszego do najbardziej elastycznego.

## Dekorator `@Retry` (najprostszy) {#the-retry-decorator-simplest}

Ponawianie wywołania metody ze stałym opóźnieniem. Domyślnie trzy próby
z przerwą 1000 ms między nimi.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opcja      | Domyślnie | Efekt                                         |
| ---------- | --------- | --------------------------------------------- |
| `attempts` | `3`       | Łączna liczba prób (wliczając pierwszą próbę) |
| `delay`    | `1000`    | Czas w ms między próbami                      |

`@Retry` ponawia operację przy **każdym** rzuconym błędzie — dekorator nie
ma klasyfikatora. Jeśli chcesz ponawiać wyłącznie przy określonych błędach
(przejściowych), opakuj operację samodzielnie opisaną poniżej funkcją `retry()`.

## Funkcja `retry()` (elastyczna) {#the-retry-function-flexible}

Z pakietu `@omnitron-dev/titan/utils`:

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

Rzeczywista struktura `RetryOptions` znajduje się w pliku `utils/resilience.ts`.
Najczęstsze opcje (zwróć uwagę na dokładne nazwy pól):

- `maxRetries` — maksymalna liczba ponownych prób (poza pierwszą próbą). Domyślnie `3`.
- `initialDelay` / `maxDelay` — granice opóźnienia (ms). Domyślnie `100` / `30_000`.
- `backoffMultiplier` — mnożnik dla opóźnienia wykładniczego. Domyślnie `2`.
- `jitterFactor` — losowa wariancja `0..1` nakładana na opóźnienie. Domyślnie `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Domyślnie `.Exponential`.
- `shouldRetry(error, attempt)` — predykat klasyfikujący; domyślnie ponawia wszystko.
- `onRetry(error, attempt, delay)` — wywołanie zwrotne (callback) dla każdej próby.

## Funkcja pomocnicza `computeBackoff` {#the-computebackoff-helper}

Dla własnych pętli ponawiania, do których `retry()` nie pasuje:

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

`IBackoffOptions` obejmuje wykładnicze opóźnienie z losowym rozrzutem (jitter) — tę samą
matematykę, z której wewnętrznie korzysta `retry()`.

## Rejestr strategii ponawiania {#retry-strategies-registry}

`utils/retry.ts` udostępnia bogatszą rodzinę nazwanych strategii:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` to rejestr nazwanych funkcji opóźnień
(wykładnicza, liniowa, stała, Fibonacciego, własna). Użyj go, gdy chcesz
podpiąć strategię po nazwie z konfiguracji.

## Kiedy NIE ponawiać {#when-not-to-retry}

- **Błędy walidacji.** Przy ponowieniu zawiodą ponownie.
- **Błędy uwierzytelniania i autoryzacji (401, 403).** Ponowna próba nie zmieni wyniku.
- **Operacje nieidempotentne.** Żądanie POST tworzące zasób nie powinno
  być ponawiane, chyba że używasz klucza idempotencji.

Domyślne `shouldRetry: (e) => isOperationalError(e)` obsługuje pierwsze
dwa przypadki. Trzeci należy do Ciebie — zabezpieczaj wywołania wrażliwe
na idempotencję kluczem idempotencji respektowanym przez Twój backend.

## Łączenie z wyłącznikiem obwodu {#compose-with-a-circuit-breaker}

Ponawianie bez wyłącznika obwodu może zasypać zapytaniami awaryjny backend:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Gdy obwód jest otwarty, ponowienia kończą się natychmiastowym błędem — nigdy
nie wywołują backendu, więc nie dochodzi do wykładniczego spiętrzenia ruchu.

## Antywzorce {#anti-patterns}

- **Nielimitowane ponawianie.** Zawsze ograniczaj liczbę prób przez `maxRetries`.
- **Ponawianie przy każdym błędzie.** Używaj predykatu `shouldRetry`
  (bezpieczną wartością domyślną jest `isOperationalError`).
- **Brak opóźnienia (backoff).** Natychmiastowe ponawianie wywołuje efekt
  stada (thundering herd). Użyj jednej z nazwanych strategii.
- **Brak rozrzutu losowego (jitter).** Zsynchronizowane ponowienia z wielu
  klientów tworzą skoki obciążenia. Ustaw niezerowy `jitterFactor` (np. `0.3`)
  lub użyj `BackoffStrategy.ExponentialWithJitter`.
