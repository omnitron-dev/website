---
sidebar_position: 2
id: "pl/titan/resilience/retry"
slug: "/pl/docs/titan/resilience/retry"
title: "Ponawianie prób"
description: "Funkcja retry(), dekorator @Retry oraz funkcje pomocnicze do obsługi opóźnień (backoff)."
locale: "pl"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# Ponawianie prób {#retry}

Trzy mechanizmy ponawiania prób — od najprostszego do najbardziej elastycznego.

## Dekorator `@Retry` (najprostszy) {#the-retry-decorator-simplest}

Ponawianie wywołania metody ze stałym opóźnieniem. Domyślnie trzy próby z przerwą 1000 ms między nimi.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opcja      | Domyślnie | Działanie                               |
| ---------- | --------- | --------------------------------------- |
| `attempts` | `3`       | Łączna liczba prób (wliczając pierwszą) |
| `delay`    | `1000`    | Opóźnienie między próbami w ms          |

Dekorator `@Retry` ponawia wykonanie przy **każdym** rzuconym błędzie — nie zawiera klasyfikatora błędów. Jeśli chcesz ponawiać wyłącznie przy określonych błędach (przejściowych), opakuj wywołanie ręcznie opisaną poniżej funkcją `retry()`.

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

Dokładna definicja `RetryOptions` znajduje się w pliku `utils/resilience.ts`. Najczęstsze opcje konfiguracji (zwróć uwagę na dokładne nazwy pól):

- `maxRetries` — maksymalna liczba ponowień (poza pierwszą próbą). Domyślnie `3`.
- `initialDelay` / `maxDelay` — ograniczenia czasowe (ms). Domyślnie `100` / `30_000`.
- `backoffMultiplier` — mnożnik dla opóźnienia wykładniczego (exponential backoff). Domyślnie `2`.
- `jitterFactor` — losowa wariancja z zakresu `0..1` stosowana do opóźnienia. Domyślnie `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Domyślnie `.Exponential`.
- `shouldRetry(error, attempt)` — predykat klasyfikujący; domyślnie ponawia dla każdego błędu.
- `onRetry(error, attempt, delay)` — funkcja zwrotna (callback) wywoływana przy każdej próbie.

## Funkcja pomocnicza `computeBackoff` {#the-computebackoff-helper}

Do własnych pętli ponawiania, w których funkcja `retry()` nie spełnia wymagań:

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

Interfejs `IBackoffOptions` obsługuje wykładnicze wydłużanie opóźnienia z losowym rozrzutem (jitter) — tę samą logikę obliczeniową, z której wewnętrznie korzysta `retry()`.

## Rejestr strategii ponawiania {#retry-strategies-registry}

Moduł `utils/retry.ts` udostępnia bogatszą rodzinę nazwanych strategii:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` to rejestr nazwanych funkcji opóźnienia (wykładniczej, liniowej, stałej, Fibonacciego, niestandardowej). Użyj go, gdy chcesz podpiąć strategię po nazwie z konfiguracji.

## Kiedy NIE ponawiać prób {#when-not-to-retry}

- **Błędy walidacji.** Ponowna próba również zakończy się niepowodzeniem.
- **Błędy uwierzytelniania i autoryzacji (401, 403).** Ponowienie nic w tym zakresie nie zmieni.
- **Operacje nieidempotentne.** Żądanie POST tworzące zasób nie powinno być ponawiane, chyba że używasz klucza idempotencji.

Domyślnie `retry()` ustawia `shouldRetry = () => true`, więc ponawia przy **każdym** rzuconym błędzie, o ile nie przekażesz własnego predykatu. Zawsze przekazuj `shouldRetry: isOperationalError` (z `@omnitron-dev/titan/utils`), aby natychmiast przerywać przy błędach walidacji oraz autoryzacji, a zapisy wrażliwe na idempotentność zabezpieczaj kluczem idempotencji obsługiwanym przez Twój backend.

## Łączenie z bezpiecznikiem (circuit breaker) {#compose-with-a-circuit-breaker}

Ponawianie prób bez bezpiecznika (circuit breaker) może przeciążyć awaryjny backend:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Gdy bezpiecznik jest otwarty, ponowienia zawodzą natychmiast (fail fast) — nigdy nie wywołują backendu, więc nie dochodzi do wykładniczego nawarstwiania się żądań.

## Antywzorce {#anti-patterns}

- **Nieograniczona liczba ponowień.** Zawsze nakładaj limit za pomocą `maxRetries`.
- **Ponawianie przy każdym błędzie.** Zawsze podawaj predykat `shouldRetry` (zalecanym wyborem jest `isOperationalError`, ponieważ wbudowane zachowanie domyślne ponawia przy wszystkich błędach).
- **Brak opóźnienia (backoff).** Natychmiastowe ponawianie wywołuje efekt stada (thundering herd). Użyj jednej z nazwanych strategii.
- **Brak losowego rozrzutu (jitter).** Zsynchronizowane ponowienia z wielu klientów generują skoki obciążenia. Ustaw niezerową wartość `jitterFactor` (np. `0.3`) lub użyj `BackoffStrategy.ExponentialWithJitter`.
