---
sidebar_position: 2
id: "pl/titan/resilience/retry"
slug: "/pl/docs/titan/resilience/retry"
title: "Ponawianie prób"
description: "Funkcja retry(), dekorator @Retry oraz funkcje pomocnicze do opóźnień (backoff)."
locale: "pl"
canonicalId: "titan/resilience/retry"
canonicalSha256: "38da7ddb533280e0"
---

# Ponawianie prób {#retry}

Trzy mechanizmy ponawiania prób, od najprostszego do najbardziej elastycznego.

## Dekorator `@Retry` (najprostszy) {#the-retry-decorator-simplest}

Ponawianie wywołania metody ze stałym opóźnieniem. Domyślnie trzy próby z przerwą 1000 ms pomiędzy nimi.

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
| `delay`    | `1000`    | Opóźnienie w ms pomiędzy próbami        |

`@Retry` ponawia wykonanie przy **każdym** rzuconym błędzie ze stałym opóźnieniem. Jeśli potrzebujesz dekoratora z wykładniczym narastaniem opóźnienia (exponential backoff) i filtrowaniem błędów, użyj `@Retryable` z tej samej podścieżki `@omnitron-dev/titan/decorators`:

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

Gdy potrzebujesz kontroli na poziomie pojedynczego wywołania, kompozycji z wyłącznikiem obwodu (circuit breaker) lub wywołań zwrotnych przy ponowieniu, owiń logikę funkcją `retry()` opisaną poniżej.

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

Rzeczywista definicja `RetryOptions` znajduje się w `utils/resilience.ts`. Najczęstsze opcje konfiguracji (zwróć uwagę na dokładne nazwy pól):

- `maxRetries` — maksymalna liczba ponownych prób (dodatkowo poza pierwszą próbą). Domyślnie `3`.
- `initialDelay` / `maxDelay` — granice opóźnienia (w ms). Domyślnie `100` / `30_000`.
- `backoffMultiplier` — mnożnik dla wykładniczego narastania opóźnienia. Domyślnie `2`.
- `jitterFactor` — losowa wariancja z zakresu `0..1` stosowana do opóźnienia. Domyślnie `0.1` (więc `BackoffStrategy.Exponential` już domyślnie dodaje ±10% losowego rozrzutu, o ile nie ustawisz `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`. Domyślnie `.Exponential`.
- `shouldRetry(error, attempt)` — predykat klasyfikujący; domyślnie ponawia każdy błąd.
- `onRetry(error, attempt, delay)` — funkcja zwrotna wywoływana przy każdej próbie.

## Funkcja pomocnicza `computeBackoff` {#the-computebackoff-helper}

Do własnych pętli ponawiania, w których `retry()` się nie sprawdza:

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

`IBackoffOptions` przyjmuje także `jitterMode` (`'additive' | 'centered'`), `minMs` oraz `random` (do deterministycznych testów).

## Rejestr strategii ponawiania {#retry-strategies-registry}

`utils/retry.ts` udostępnia rodzinę nazwanych fabryk strategii:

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

`RetryStrategies` udostępnia nazwane metody fabrykujące (`aggressive`, `conservative`, `immediate`, `linear`, `fibonacci`, `none`, `exponential`), które zwracają obiekty `RetryStrategyConfig` — przekaż zwróconą konfigurację do `createRetryDelayFn()` lub `calculateStrategyDelay()`.

## Kiedy NIE ponawiać prób {#when-not-to-retry}

- **Błędy walidacji.** Przy kolejnej próbie również zakończą się niepowodzeniem.
- **Błędy autoryzacji (401, 403).** Ponowienie nie zmieni ich wyniku.
- **Operacje nieidempotentne.** Żądanie POST tworzące zasób nie powinno być ponawiane, chyba że używasz klucza idempotencji (idempotency key).

Domyślnie `retry()` ustawia `shouldRetry = () => true`, więc ponawia **każdy** rzucony błąd, chyba że przekażesz własny predykat. Zawsze przekazuj `shouldRetry: isOperationalError` (z `@omnitron-dev/titan/utils`), aby natychmiast przerywać przy błędach walidacji i autoryzacji, a zapisy wrażliwe na idempotentność zabezpieczaj kluczem idempotencji obsługiwanym przez Twój backend.

## Kompozycja z wyłącznikiem obwodu (circuit breaker) {#compose-with-a-circuit-breaker}

Ponawianie prób bez wyłącznika obwodu może zalać żądaniami wadliwie działający backend:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Gdy obwód jest otwarty, ponowienia zawodzą natychmiast (fail fast) — nie wywołują backendu, dzięki czemu nie dochodzi do wykładniczego spiętrzania ruchu.

## Antywzorce {#anti-patterns}

- **Nieograniczona liczba ponowień.** Zawsze nakładaj limit za pomocą `maxRetries`.
- **Ponawianie każdego błędu.** Zawsze przekazuj predykat `shouldRetry` (zalecanym wyborem jest `isOperationalError`, ponieważ domyślna konfiguracja ponawia wszystkie błędy).
- **Brak opóźnienia (backoff).** Natychmiastowe ponawianie wywołuje efekt stada (thundering herd). Użyj jednej z nazwanych strategii.
- **Brak losowego rozrzutu (jitter).** Zsynchronizowane ponowienia z wielu klientów tworzą skokowe obciążenie. Ustaw niezerowy `jitterFactor` (np. `0.3`) lub użyj `BackoffStrategy.ExponentialWithJitter`.
